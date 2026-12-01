-- Reports. Coordinates are stored as lat/lng (range-checked, easy for clients)
-- with a generated PostGIS geography column for spatial indexing and queries.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^[A-Z]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$'),
  reporter_id uuid references public.profiles (id) on delete set null,
  city_id text not null references public.cities (id),
  arrondissement_id text not null,
  neighborhood_id text references public.neighborhoods (id),
  category_id text not null references public.categories (id),
  department_id text references public.departments (id),
  description text not null check (char_length(btrim(description)) between 15 and 1000),
  address text check (char_length(address) <= 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  location extensions.geography(Point, 4326) generated always as (
    extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
  ) stored,
  status public.report_status not null default 'submitted',
  rejection_reason text check (char_length(btrim(rejection_reason)) between 5 and 500),
  -- Staff can hide a report from the public map (e.g. it reveals a private address).
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (arrondissement_id, city_id) references public.arrondissements (id, city_id),
  constraint reports_rejection_reason_iff_rejected check ((status = 'rejected') = (rejection_reason is not null))
);

create index if not exists reports_status_idx on public.reports (status);
create index if not exists reports_category_idx on public.reports (category_id);
create index if not exists reports_department_idx on public.reports (department_id);
create index if not exists reports_arrondissement_idx on public.reports (arrondissement_id);
create index if not exists reports_reporter_idx on public.reports (reporter_id);
create index if not exists reports_created_at_idx on public.reports (created_at desc);
create index if not exists reports_location_idx on public.reports using gist (location);

create or replace function public.generate_report_reference(p_city_id text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  city_code text;
  candidate text;
begin
  select code into city_code from public.cities where id = p_city_id;
  if city_code is null then
    raise exception 'city_invalid' using errcode = '23503';
  end if;
  loop
    select city_code || '-' || string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '')
      into candidate from generate_series(1, 6);
    exit when not exists (select 1 from public.reports where reference = candidate);
  end loop;
  return candidate;
end;
$$;

-- Server-side defaults and integrity checks that clients cannot bypass.
create or replace function public.prepare_report()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  city public.cities;
  recent_count integer;
begin
  select * into city from public.cities where id = new.city_id;
  if city.id is null or not city.enabled then
    raise exception 'city_invalid' using errcode = '23514';
  end if;

  if new.lat not between city.min_lat and city.max_lat or new.lng not between city.min_lng and city.max_lng then
    raise exception 'location_out_of_bounds' using errcode = '23514';
  end if;

  if new.neighborhood_id is not null and not exists (
    select 1 from public.neighborhoods where id = new.neighborhood_id and arrondissement_id = new.arrondissement_id
  ) then
    raise exception 'neighborhood_mismatch' using errcode = '23514';
  end if;

  if auth.uid() is not null then
    new.reporter_id := auth.uid();
    -- Abuse protection: at most 10 reports per account per rolling 24 hours.
    select count(*) into recent_count from public.reports
      where reporter_id = auth.uid() and created_at > now() - interval '24 hours';
    if recent_count >= 10 then
      raise exception 'rate_limited' using errcode = 'P0001';
    end if;
  end if;

  new.status := 'submitted';
  new.rejection_reason := null;
  new.is_public := true;
  new.description := btrim(new.description);
  new.address := nullif(btrim(new.address), '');
  if new.department_id is null then
    select default_department_id into new.department_id from public.categories where id = new.category_id;
  end if;
  new.reference := public.generate_report_reference(new.city_id);
  return new;
end;
$$;

drop trigger if exists reports_prepare on public.reports;
create trigger reports_prepare before insert on public.reports
  for each row execute function public.prepare_report();

-- Status may only change through transition_report(); citizens may only edit
-- a few fields while their report is still submitted.
create or replace function public.guard_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id or new.reference <> old.reference or new.reporter_id is distinct from old.reporter_id
     or new.city_id <> old.city_id or new.created_at <> old.created_at
     or new.lat <> old.lat or new.lng <> old.lng or new.arrondissement_id <> old.arrondissement_id then
    raise exception 'immutable_report_field' using errcode = '42501';
  end if;

  if (new.status is distinct from old.status or new.rejection_reason is distinct from old.rejection_reason)
     and coalesce(current_setting('balagh.transition', true), '') <> 'on' then
    raise exception 'status_change_requires_transition' using errcode = '42501';
  end if;

  if current_user in ('anon', 'authenticated') and not public.is_staff() then
    if old.status <> 'submitted' then
      raise exception 'report_locked' using errcode = '42501';
    end if;
    if new.category_id <> old.category_id or new.department_id is distinct from old.department_id
       or new.is_public <> old.is_public then
      raise exception 'forbidden_report_field' using errcode = '42501';
    end if;
  end if;

  if new.neighborhood_id is not null and not exists (
    select 1 from public.neighborhoods where id = new.neighborhood_id and arrondissement_id = new.arrondissement_id
  ) then
    raise exception 'neighborhood_mismatch' using errcode = '23514';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists reports_guard_update on public.reports;
create trigger reports_guard_update before update on public.reports
  for each row execute function public.guard_report_update();

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;
grant insert (city_id, arrondissement_id, neighborhood_id, category_id, description, address, lat, lng)
  on public.reports to authenticated;
grant update (description, address, neighborhood_id, category_id, department_id, is_public)
  on public.reports to authenticated;

drop policy if exists "reports: citizen insert own" on public.reports;
create policy "reports: citizen insert own" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'submitted');

drop policy if exists "reports: read own" on public.reports;
create policy "reports: read own" on public.reports for select to authenticated
  using (reporter_id = auth.uid());

drop policy if exists "reports: staff read" on public.reports;
create policy "reports: staff read" on public.reports for select to authenticated
  using (public.can_manage_department(department_id));

drop policy if exists "reports: citizen update own while submitted" on public.reports;
create policy "reports: citizen update own while submitted" on public.reports for update to authenticated
  using (reporter_id = auth.uid() and status = 'submitted')
  with check (reporter_id = auth.uid() and status = 'submitted');

drop policy if exists "reports: staff update" on public.reports;
create policy "reports: staff update" on public.reports for update to authenticated
  using (public.can_manage_department(department_id))
  with check (public.can_manage_department(department_id));

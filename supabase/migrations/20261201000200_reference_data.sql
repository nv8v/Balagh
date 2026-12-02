-- Reference data: geography, departments and categories.
-- Adding a city is a data change: insert a city, its divisions and set enabled = true.

create table if not exists public.cities (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  code text not null unique check (code ~ '^[A-Z]{3}$'),
  labels jsonb not null check (public.labels_complete(labels)),
  center_lat double precision not null check (center_lat between -90 and 90),
  center_lng double precision not null check (center_lng between -180 and 180),
  default_zoom smallint not null default 12 check (default_zoom between 3 and 19),
  min_lat double precision not null,
  min_lng double precision not null,
  max_lat double precision not null,
  max_lng double precision not null,
  timezone text not null default 'Africa/Casablanca',
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cities_bounds_valid check (
    min_lat < max_lat and min_lng < max_lng
    and center_lat between min_lat and max_lat
    and center_lng between min_lng and max_lng
  )
);

create table if not exists public.prefectures (
  id text primary key check (id ~ '^[a-z0-9.-]+$'),
  city_id text not null references public.cities (id) on delete cascade,
  labels jsonb not null check (public.labels_complete(labels)),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, city_id)
);

create table if not exists public.arrondissements (
  id text primary key check (id ~ '^[a-z0-9.-]+$'),
  city_id text not null references public.cities (id) on delete cascade,
  prefecture_id text,
  labels jsonb not null check (public.labels_complete(labels)),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, city_id),
  -- A prefecture can only group arrondissements of its own city.
  foreign key (prefecture_id, city_id) references public.prefectures (id, city_id)
);

create table if not exists public.neighborhoods (
  id text primary key check (id ~ '^[a-z0-9.-]+$'),
  arrondissement_id text not null references public.arrondissements (id) on delete cascade,
  labels jsonb not null check (public.labels_complete(labels)),
  -- False until the entry has been checked against an official source.
  verified boolean not null default false,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.departments (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  labels jsonb not null check (public.labels_complete(labels)),
  active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  labels jsonb not null check (public.labels_complete(labels)),
  -- Name of a lucide-react icon, resolved by the frontend.
  icon text not null check (icon ~ '^[a-z0-9-]+$'),
  default_department_id text references public.departments (id),
  active boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists arrondissements_city_idx on public.arrondissements (city_id);
create index if not exists arrondissements_prefecture_idx on public.arrondissements (prefecture_id);
create index if not exists neighborhoods_arrondissement_idx on public.neighborhoods (arrondissement_id);
create index if not exists prefectures_city_idx on public.prefectures (city_id);

do $$
declare
  t text;
begin
  foreach t in array array['cities', 'prefectures', 'arrondissements', 'neighborhoods', 'departments', 'categories'] loop
    execute format('drop trigger if exists %I_set_updated_at on public.%I', t, t);
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    -- Write grants for authenticated (admin-only by policy) are added in the profiles migration;
    -- only revoke what must never be granted so re-running this file keeps them.
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('drop policy if exists "%s: public read" on public.%I', t, t);
    execute format('create policy "%s: public read" on public.%I for select to anon, authenticated using (true)', t, t);
  end loop;
end $$;

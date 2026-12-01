-- Profiles, role helpers and admin write access to reference data.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'citizen',
  department_id text references public.departments (id),
  display_name text check (char_length(display_name) <= 80),
  preferred_locale public.locale_code not null default 'fr',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_agent_has_department check (role <> 'agent' or department_id is not null)
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Role helpers run as the table owner so policies can call them without recursing into profiles' own RLS.
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_department()
returns text
language sql stable security definer
set search_path = ''
as $$
  select department_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = 'admin', false);
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() in ('admin', 'agent'), false);
$$;

-- Admins manage every report; agents only those assigned to their department.
create or replace function public.can_manage_department(p_department_id text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select public.is_admin()
    or (public.current_app_role() = 'agent' and p_department_id is not null and p_department_id = public.current_department());
$$;

revoke all on function public.current_app_role(), public.current_department(), public.is_admin(), public.is_staff(),
  public.can_manage_department(text) from public;
grant execute on function public.current_app_role(), public.current_department(), public.is_admin(), public.is_staff(),
  public.can_manage_department(text) to anon, authenticated;

-- Every new auth user gets a citizen profile. The role is never taken from signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  requested_locale text := new.raw_user_meta_data ->> 'preferred_locale';
begin
  insert into public.profiles (id, display_name, preferred_locale)
  values (
    new.id,
    left(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 80),
    case when requested_locale in ('fr', 'ar', 'ary', 'en') then requested_locale::public.locale_code else 'fr' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users can edit their own profile but never their role or department.
-- API callers (anon/authenticated) need to be admins; the SQL editor and service role are trusted.
create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.department_id is distinct from old.department_id)
     and current_user in ('anon', 'authenticated')
     and not public.is_admin() then
    raise exception 'forbidden_role_change' using errcode = '42501';
  end if;
  if new.id is distinct from old.id then
    raise exception 'immutable_profile_id' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_privileges on public.profiles;
create trigger profiles_guard_privileges before update on public.profiles
  for each row execute function public.guard_profile_privileges();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, preferred_locale, role, department_id) on public.profiles to authenticated;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = auth.uid());

drop policy if exists "profiles: staff read all" on public.profiles;
create policy "profiles: staff read all" on public.profiles for select to authenticated
  using (public.is_staff());

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "profiles: admin update" on public.profiles;
create policy "profiles: admin update" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Reference tables: public read (previous migration), admin write.
do $$
declare
  t text;
begin
  foreach t in array array['cities', 'prefectures', 'arrondissements', 'neighborhoods', 'departments', 'categories'] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "%s: admin write" on public.%I', t, t);
    execute format(
      'create policy "%s: admin write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      t, t
    );
  end loop;
end $$;

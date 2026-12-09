-- Staff administration through audited database functions only:
--   roles       admin_list_users(), admin_set_role() with a last-admin guard
--   reference   admin_save_department(), admin_save_category(); direct writes are revoked
--   reports     staff_export_reports() (no personal data, row-limited, audited), admin_bulk_assign()
-- The browser never writes roles or reference data directly any more.

------------------------------------------------------------------------------
-- Roles
------------------------------------------------------------------------------
-- API callers may no longer change a role or department with a plain UPDATE, admins included:
-- admin_set_role() runs as the table owner and is the only path. Non-admin attempts stay tripwired.
create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.department_id is distinct from old.department_id)
     and current_user in ('anon', 'authenticated') then
    if not public.is_admin() then
      perform private.tripwire('privilege_escalation_attempt', jsonb_build_object(
        'table', 'profiles', 'target_id', old.id,
        'attempted_role', new.role, 'attempted_department', new.department_id
      ));
      raise exception 'forbidden_role_change' using errcode = '42501';
    end if;
    raise exception 'role_change_requires_function' using errcode = '42501';
  end if;
  if new.id is distinct from old.id then
    raise exception 'immutable_profile_id' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null,
  p_role public.app_role default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid,
  email text,
  display_name text,
  role public.app_role,
  department_id text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  mfa_enrolled boolean,
  total_count bigint
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  pattern text := '%' || replace(replace(replace(coalesce(btrim(p_search), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.display_name, p.role, p.department_id, p.created_at, u.last_sign_in_at,
      exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status::text = 'verified'),
      count(*) over ()
    from public.profiles p
    join auth.users u on u.id = p.id
    where (p_role is null or p.role = p_role)
      and (p_search is null or btrim(p_search) = '' or u.email ilike pattern or p.display_name ilike pattern)
    order by (p.role = 'citizen'), p.role, lower(u.email)
    limit least(greatest(coalesce(p_limit, 50), 1), 200)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create or replace function public.admin_set_role(p_user uuid, p_role public.app_role, p_department text default null)
returns public.profiles
language plpgsql security definer
set search_path = ''
as $$
declare
  target public.profiles;
  department text := case when p_role = 'agent' then nullif(btrim(p_department), '') end;
  other_admins integer;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Locks every admin row too, so two admins demoting each other cannot both succeed.
  perform 1 from public.profiles where role = 'admin' for update;
  select * into target from public.profiles where id = p_user for update;
  if target.id is null then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;
  if p_role = 'agent' and department is null then
    raise exception 'department_required' using errcode = '23514';
  end if;
  if department is not null and not exists (select 1 from public.departments where id = department and active) then
    raise exception 'department_invalid' using errcode = '23503';
  end if;
  if target.role = 'admin' and p_role <> 'admin' then
    select count(*) into other_admins from public.profiles where role = 'admin' and id <> p_user;
    if other_admins = 0 then
      raise exception 'last_admin' using errcode = '23514';
    end if;
  end if;
  if target.role = p_role and target.department_id is not distinct from department then
    return target;
  end if;
  -- profiles_audit_change records role_changed with the acting admin.
  update public.profiles set role = p_role, department_id = department where id = p_user returning * into target;
  return target;
end;
$$;

revoke all on function public.admin_list_users(text, public.app_role, integer, integer),
  public.admin_set_role(uuid, public.app_role, text) from public, anon;
grant execute on function public.admin_list_users(text, public.app_role, integer, integer),
  public.admin_set_role(uuid, public.app_role, text) to authenticated;

------------------------------------------------------------------------------
-- Reference data (departments, categories and the geography tables)
------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['cities', 'prefectures', 'arrondissements', 'neighborhoods', 'departments', 'categories'] loop
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
  end loop;
end $$;

-- Every change, from the admin functions or the SQL editor, lands in the audit log.
create or replace function private.audit_reference_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.record_event('reference_data_changed', 'info', jsonb_build_object(
    'table', tg_table_name,
    'id', case when tg_op = 'DELETE' then old.id else new.id end,
    'operation', lower(tg_op)
  ));
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['cities', 'prefectures', 'arrondissements', 'neighborhoods', 'departments', 'categories'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit_change', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_reference_change()',
      t || '_audit_change', t
    );
  end loop;
end $$;

-- labels_complete() requires fr, ar, ary and en; zgh, es and de are optional (the app falls back).
create or replace function private.labels_valid(p_labels jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select public.labels_complete(p_labels)
    and not exists (
      select 1 from jsonb_each_text(p_labels) as entry
      where entry.key not in ('fr', 'ar', 'ary', 'zgh', 'en', 'es', 'de')
         or entry.value <> btrim(entry.value)
         or char_length(entry.value) > 80
    );
$$;

create or replace function public.admin_save_department(
  p_id text,
  p_labels jsonb,
  p_active boolean default true,
  p_sort_order smallint default null
)
returns public.departments
language plpgsql security definer
set search_path = ''
as $$
declare
  saved public.departments;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_id is null or p_id !~ '^[a-z0-9-]{2,40}$' then
    raise exception 'invalid_id' using errcode = '22023';
  end if;
  if not private.labels_valid(p_labels) then
    raise exception 'invalid_labels' using errcode = '22023';
  end if;
  if not coalesce(p_active, true) and (
    exists (select 1 from public.profiles where role = 'agent' and department_id = p_id)
    or exists (select 1 from public.categories where default_department_id = p_id and active)
  ) then
    raise exception 'department_in_use' using errcode = '23514';
  end if;
  insert into public.departments as d (id, labels, active, sort_order)
    values (p_id, p_labels, coalesce(p_active, true),
            coalesce(p_sort_order, (select coalesce(max(sort_order), 0) + 1 from public.departments)))
  on conflict (id) do update
    set labels = excluded.labels, active = excluded.active,
        sort_order = coalesce(p_sort_order, d.sort_order), updated_at = now()
  returning * into saved;
  return saved;
end;
$$;

create or replace function public.admin_save_category(
  p_id text,
  p_labels jsonb,
  p_icon text,
  p_default_department text,
  p_active boolean default true,
  p_sort_order smallint default null
)
returns public.categories
language plpgsql security definer
set search_path = ''
as $$
declare
  saved public.categories;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_id is null or p_id !~ '^[a-z0-9-]{2,40}$' then
    raise exception 'invalid_id' using errcode = '22023';
  end if;
  if not private.labels_valid(p_labels) then
    raise exception 'invalid_labels' using errcode = '22023';
  end if;
  if p_icon is null or p_icon !~ '^[a-z0-9-]{2,40}$' then
    raise exception 'invalid_icon' using errcode = '22023';
  end if;
  if p_default_department is not null and not exists (
    select 1 from public.departments where id = p_default_department and active
  ) then
    raise exception 'department_invalid' using errcode = '23503';
  end if;
  insert into public.categories as c (id, labels, icon, default_department_id, active, sort_order)
    values (p_id, p_labels, p_icon, p_default_department, coalesce(p_active, true),
            coalesce(p_sort_order, (select coalesce(max(sort_order), 0) + 1 from public.categories)))
  on conflict (id) do update
    set labels = excluded.labels, icon = excluded.icon, default_department_id = excluded.default_department_id,
        active = excluded.active, sort_order = coalesce(p_sort_order, c.sort_order), updated_at = now()
  returning * into saved;
  return saved;
end;
$$;

revoke all on function private.labels_valid(jsonb) from public;
revoke all on function public.admin_save_department(text, jsonb, boolean, smallint),
  public.admin_save_category(text, jsonb, text, text, boolean, smallint) from public, anon;
grant execute on function public.admin_save_department(text, jsonb, boolean, smallint),
  public.admin_save_category(text, jsonb, text, text, boolean, smallint) to authenticated;

------------------------------------------------------------------------------
-- Reports: CSV export without personal data, and bulk assignment
------------------------------------------------------------------------------
-- Leaves out the description, address, coordinates, photos, notes and every person.
create or replace function public.staff_export_reports(
  p_status public.report_status default null,
  p_category text default null,
  p_department text default null,
  p_arrondissement text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 5000
)
returns table (
  reference text,
  status public.report_status,
  category_id text,
  department_id text,
  arrondissement_id text,
  neighborhood_id text,
  is_public boolean,
  photo_count integer,
  created_at timestamptz,
  updated_at timestamptz,
  status_changed_at timestamptz
)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  row_limit integer := least(greatest(coalesce(p_limit, 5000), 1), 10000);
  exported integer;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select r.reference, r.status, r.category_id, r.department_id, r.arrondissement_id, r.neighborhood_id, r.is_public,
      (select count(*)::integer from public.report_images i where i.report_id = r.id),
      r.created_at, r.updated_at,
      (select max(h.created_at) from public.status_history h where h.report_id = r.id)
    from public.reports r
    where public.can_manage_department(r.department_id)
      and (p_status is null or r.status = p_status)
      and (p_category is null or r.category_id = p_category)
      and (p_department is null or r.department_id = p_department)
      and (p_arrondissement is null or r.arrondissement_id = p_arrondissement)
      and (p_from is null or r.created_at >= p_from)
      and (p_to is null or r.created_at < p_to)
    order by r.created_at desc
    limit row_limit;
  get diagnostics exported = row_count;
  perform private.record_event('reports_exported', 'low', jsonb_build_object(
    'rows', exported, 'limit', row_limit,
    'filters', jsonb_strip_nulls(jsonb_build_object(
      'status', p_status, 'category', p_category, 'department', p_department,
      'arrondissement', p_arrondissement, 'from', p_from, 'to', p_to
    ))
  ));
end;
$$;

create or replace function public.admin_bulk_assign(p_report_ids uuid[], p_department text)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_report_ids), 0) = 0 or cardinality(p_report_ids) > 100 then
    raise exception 'invalid_selection' using errcode = '22023';
  end if;
  if not exists (select 1 from public.departments where id = p_department and active) then
    raise exception 'department_invalid' using errcode = '23503';
  end if;
  -- reports_audit_change records report_department_changed for every report that moves.
  update public.reports set department_id = p_department
    where id = any (p_report_ids) and department_id is distinct from p_department;
  get diagnostics changed = row_count;
  perform private.record_event('reports_bulk_assigned', 'info', jsonb_build_object(
    'department_id', p_department, 'requested', cardinality(p_report_ids), 'changed', changed
  ));
  return changed;
end;
$$;

revoke all on function public.staff_export_reports(public.report_status, text, text, text, timestamptz, timestamptz, integer),
  public.admin_bulk_assign(uuid[], text) from public, anon;
grant execute on function public.staff_export_reports(public.report_status, text, text, text, timestamptz, timestamptz, integer),
  public.admin_bulk_assign(uuid[], text) to authenticated;

-- Privacy rights under law 09-08: a citizen can download their data and delete their account.
-- Deleting an account keeps the reports (public-interest archive) but removes every link to the person:
-- reports.reporter_id, status_history.changed_by and storage.objects owner become null.
-- Additive only: no table or column is created or removed.

------------------------------------------------------------------------------
-- Allow reporter_id to become null when the reporter's account goes away
------------------------------------------------------------------------------
-- Same rules as the previous definition (20261209000200_security_hardening.sql), plus one exception:
-- reporter_id may be cleared, with no other change, during account deletion. That happens either in
-- account_deletion_detach() (flag set) or through the profiles foreign key's ON DELETE SET NULL
-- once the profile row is gone (e.g. a user deleted from the Supabase dashboard).
create or replace function public.guard_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  detached public.reports;
begin
  if new.reporter_id is null and old.reporter_id is not null then
    detached := old;
    detached.reporter_id := null;
    -- Generated columns are not computed yet in a BEFORE trigger; location is derived from lat/lng, which are compared.
    detached.location := new.location;
    if new is not distinct from detached
       and (coalesce(current_setting('balagh.account_deletion', true), '') = 'on'
            or not exists (select 1 from public.profiles where id = old.reporter_id)) then
      return new;
    end if;
  end if;

  if new.id <> old.id or new.reference <> old.reference or new.reporter_id is distinct from old.reporter_id
     or new.city_id <> old.city_id or new.created_at <> old.created_at
     or new.lat <> old.lat or new.lng <> old.lng or new.arrondissement_id <> old.arrondissement_id then
    if current_user in ('anon', 'authenticated') then
      perform private.tripwire('forbidden_field_change', jsonb_build_object('table', 'reports', 'report_id', old.id));
    end if;
    raise exception 'immutable_report_field' using errcode = '42501';
  end if;

  if (new.status is distinct from old.status or new.rejection_reason is distinct from old.rejection_reason)
     and coalesce(current_setting('balagh.transition', true), '') <> 'on' then
    if current_user in ('anon', 'authenticated') then
      perform private.tripwire('privilege_escalation_attempt', jsonb_build_object(
        'table', 'reports', 'report_id', old.id, 'attempted_status', new.status
      ));
    end if;
    raise exception 'status_change_requires_transition' using errcode = '42501';
  end if;

  if current_user in ('anon', 'authenticated') and not public.is_staff() then
    if old.status <> 'submitted' then
      raise exception 'report_locked' using errcode = '42501';
    end if;
    if new.category_id <> old.category_id or new.department_id is distinct from old.department_id
       or new.is_public <> old.is_public then
      perform private.tripwire('privilege_escalation_attempt', jsonb_build_object(
        'table', 'reports', 'report_id', old.id,
        'changed', jsonb_strip_nulls(jsonb_build_object(
          'category_id', case when new.category_id <> old.category_id then new.category_id end,
          'department_id', case when new.department_id is distinct from old.department_id then new.department_id end,
          'is_public', case when new.is_public <> old.is_public then new.is_public end
        ))
      ));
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

------------------------------------------------------------------------------
-- Data export (right of access)
------------------------------------------------------------------------------
-- Everything Balagh holds about the caller, as JSON. Internal staff notes and the identity of the
-- staff who handled a report are not the caller's personal data and are left out.
create or replace function public.export_my_data()
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  result jsonb;
begin
  if me is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'format', 'balagh-export/1',
    'exported_at', now(),
    'account', jsonb_build_object(
      'id', u.id,
      'email', u.email,
      'created_at', u.created_at
    ),
    'profile', jsonb_build_object(
      'display_name', p.display_name,
      'preferred_locale', p.preferred_locale,
      'role', p.role,
      'department_id', p.department_id,
      'created_at', p.created_at,
      'updated_at', p.updated_at
    ),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'reference', r.reference,
        'status', r.status,
        'category_id', r.category_id,
        'city_id', r.city_id,
        'arrondissement_id', r.arrondissement_id,
        'neighborhood_id', r.neighborhood_id,
        'description', r.description,
        'address', r.address,
        'lat', r.lat,
        'lng', r.lng,
        'is_public', r.is_public,
        'rejection_reason', r.rejection_reason,
        'created_at', r.created_at,
        'updated_at', r.updated_at,
        'photos', coalesce((
          select jsonb_agg(jsonb_build_object('path', i.storage_path, 'type', i.mime_type, 'created_at', i.created_at) order by i.position)
          from public.report_images i where i.report_id = r.id
        ), '[]'::jsonb),
        'history', coalesce((
          select jsonb_agg(jsonb_build_object('from', h.from_status, 'to', h.to_status, 'note', h.note, 'at', h.created_at) order by h.created_at, h.id)
          from public.status_history h where h.report_id = r.id and not h.is_internal
        ), '[]'::jsonb)
      ) order by r.created_at)
      from public.reports r where r.reporter_id = me
    ), '[]'::jsonb)
  )
  into result
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.id = me;

  perform private.record_event('data_exported', 'info', jsonb_build_object('reports', jsonb_array_length(coalesce(result -> 'reports', '[]'::jsonb))));
  return result;
end;
$$;

revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

------------------------------------------------------------------------------
-- Account deletion (right to erasure), step 1 of 2
------------------------------------------------------------------------------
-- Called only by the delete-account Edge Function (service role) after it has verified the caller's
-- session. Unlinks the person from everything that is kept, then the function deletes the auth user,
-- which cascades to the profile. Staff accounts must first be returned to citizen by an admin, so a
-- deletion can never remove the last admin or empty a department silently.
create or replace function public.account_deletion_detach(p_user uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  user_role public.app_role;
  reports_detached integer;
  history_detached integer;
  objects_detached integer := 0;
  owner_id_exists boolean;
begin
  select role into user_role from public.profiles where id = p_user;
  if user_role is null then
    raise exception 'account_not_found' using errcode = 'P0002';
  end if;
  if user_role <> 'citizen' then
    raise exception 'staff_account' using errcode = '42501';
  end if;

  perform set_config('balagh.account_deletion', 'on', true);
  update public.reports set reporter_id = null where reporter_id = p_user;
  get diagnostics reports_detached = row_count;
  update public.status_history set changed_by = null where changed_by = p_user;
  get diagnostics history_detached = row_count;

  -- Supabase Storage keeps the uploader in "owner" (uuid) and, in newer versions, "owner_id" (text).
  update storage.objects set owner = null where owner = p_user;
  get diagnostics objects_detached = row_count;
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id'
  ) into owner_id_exists;
  if owner_id_exists then
    execute 'update storage.objects set owner_id = null where owner_id = $1' using p_user::text;
  end if;
  perform set_config('balagh.account_deletion', 'off', true);

  perform private.record_event('account_deleted', 'medium', jsonb_build_object(
    'reports_detached', reports_detached,
    'history_detached', history_detached,
    'objects_detached', objects_detached
  ), p_user);

  return jsonb_build_object('reports_detached', reports_detached);
end;
$$;

revoke all on function public.account_deletion_detach(uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_detach(uuid) to service_role;

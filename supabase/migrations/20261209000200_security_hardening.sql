-- Security hardening: private audit log, abuse scoring, storage quota, race-free rate limits,
-- scoped staff profile reads, public coordinate jitter, CSPRNG references, staff MFA (AAL2),
-- privilege-escalation tripwires and database honeytokens.
--
-- Additive and idempotent. No existing rows are modified or deleted.
-- Optional integrations are detected at run time and skipped when absent:
--   pg_net  -> alerts to the security-responder Edge Function (sent only after commit)
--   dblink + Vault secret "balagh_audit_dsn" -> audit rows that survive a rolled-back transaction
--   Vault secret "security_webhook_secret"   -> shared secret sent to the responder

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
-- Usage lets invoker triggers resolve private.tripwire(); no table or other function is granted.
grant usage on schema private to anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;

------------------------------------------------------------------------------
-- Settings (single row, owner-only)
------------------------------------------------------------------------------
create table if not exists private.security_settings (
  id boolean primary key default true check (id),
  -- Require an aal2 (TOTP) session for every agent/admin. Enable once all staff have enrolled.
  staff_mfa_required boolean not null default false,
  -- Allow citizens to upload photos straight to Storage. Turn off once report-photo-upload is deployed.
  direct_client_uploads boolean not null default true,
  -- Secret key for the public-map coordinate jitter; never leaves the database.
  coordinate_salt bytea not null default extensions.gen_random_bytes(32),
  -- Header that carries the real client IP and cannot be forged by the client.
  trusted_ip_header text not null default 'cf-connecting-ip',
  -- URL of the security-responder Edge Function; alerts are disabled while null.
  alert_webhook_url text,
  updated_at timestamptz not null default now()
);
insert into private.security_settings (id) values (true) on conflict (id) do nothing;
alter table private.security_settings enable row level security;
revoke all on private.security_settings from public, anon, authenticated;

------------------------------------------------------------------------------
-- Append-only audit log and abuse scores
------------------------------------------------------------------------------
create table if not exists private.security_audit_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event_type text not null check (event_type ~ '^[a-z][a-z0-9_]{2,63}$'),
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  actor_id uuid,
  ip inet,
  user_agent text check (char_length(user_agent) <= 512),
  metadata jsonb not null default '{}'::jsonb check (pg_column_size(metadata) <= 16384)
);
create index if not exists security_audit_logs_created_idx on private.security_audit_logs (created_at desc);
create index if not exists security_audit_logs_actor_idx on private.security_audit_logs (actor_id, created_at desc) where actor_id is not null;
create index if not exists security_audit_logs_ip_idx on private.security_audit_logs (ip, created_at desc) where ip is not null;
create index if not exists security_audit_logs_type_idx on private.security_audit_logs (event_type, created_at desc);
alter table private.security_audit_logs enable row level security;
revoke all on private.security_audit_logs from public, anon, authenticated;

create table if not exists private.abuse_scores (
  subject text primary key check (subject ~ '^(ip|user):.+'),
  score integer not null default 0,
  events integer not null default 0,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
alter table private.abuse_scores enable row level security;
revoke all on private.abuse_scores from public, anon, authenticated;

create or replace function private.audit_logs_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('balagh.audit_purge', true), '') = 'on' then
    return old;
  end if;
  raise exception 'security_audit_logs is append-only' using errcode = '42501';
end;
$$;

drop trigger if exists security_audit_logs_append_only on private.security_audit_logs;
create trigger security_audit_logs_append_only before update or delete on private.security_audit_logs
  for each row execute function private.audit_logs_append_only();
drop trigger if exists security_audit_logs_no_truncate on private.security_audit_logs;
create trigger security_audit_logs_no_truncate before truncate on private.security_audit_logs
  for each statement execute function private.audit_logs_append_only();

-- Retention: the only way rows ever leave the log (minimum 90 days kept).
create or replace function private.purge_security_audit_logs(p_older_than interval default interval '400 days')
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  perform set_config('balagh.audit_purge', 'on', true);
  delete from private.security_audit_logs where created_at < now() - greatest(p_older_than, interval '90 days');
  get diagnostics removed = row_count;
  perform set_config('balagh.audit_purge', 'off', true);
  return removed;
end;
$$;

------------------------------------------------------------------------------
-- Request context (never stores credentials)
------------------------------------------------------------------------------
create or replace function private.try_inet(p_value text)
returns inet
language plpgsql immutable
set search_path = ''
as $$
begin
  return nullif(btrim(p_value), '')::inet;
exception when others then
  return null;
end;
$$;

create or replace function private.request_context()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  headers jsonb;
  claims jsonb;
  trusted_header text;
  trusted_ip text;
  forwarded_ip text;
begin
  begin
    headers := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    headers := null;
  end;
  begin
    claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  exception when others then
    claims := null;
  end;
  headers := coalesce(headers, '{}'::jsonb);
  select s.trusted_ip_header into trusted_header from private.security_settings s;
  trusted_ip := private.try_inet(headers ->> lower(coalesce(trusted_header, '')))::text;
  forwarded_ip := private.try_inet(split_part(headers ->> 'x-forwarded-for', ',', 1))::text;

  return jsonb_strip_nulls(jsonb_build_object(
    'ip', coalesce(trusted_ip, forwarded_ip),
    -- Only a header the client cannot set may drive automatic IP blocking.
    'ip_trusted', trusted_ip is not null,
    'user_agent', left(headers ->> 'user-agent', 512),
    'headers', (
      select jsonb_object_agg(key, left(value #>> '{}', 256))
      from jsonb_each(headers)
      where lower(key) !~ '(authorization|apikey|cookie|token|secret|session|password|key)'
    ),
    'claims', case when claims is null then null else jsonb_strip_nulls(jsonb_build_object(
      'sub', claims ->> 'sub',
      'role', claims ->> 'role',
      'aal', claims ->> 'aal',
      'session_id', claims ->> 'session_id',
      'is_anonymous', claims -> 'is_anonymous',
      'iat', claims -> 'iat',
      'exp', claims -> 'exp',
      'amr', claims -> 'amr'
    )) end
  ));
end;
$$;

------------------------------------------------------------------------------
-- Event recording
------------------------------------------------------------------------------
create or replace function private.severity_weight(p_severity text)
returns integer
language sql immutable
set search_path = ''
as $$
  select case p_severity when 'low' then 1 when 'medium' then 3 when 'high' then 10 when 'critical' then 50 else 0 end;
$$;

-- Adds weight to a subject's score; scores reset after 24 hours without events.
create or replace function private.bump_abuse_score(p_subject text, p_weight integer)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  result integer;
begin
  if p_subject is null or p_weight <= 0 then
    return null;
  end if;
  insert into private.abuse_scores as s (subject, score, events)
  values (p_subject, p_weight, 1)
  on conflict (subject) do update set
    score = case when s.last_seen < now() - interval '24 hours' then excluded.score else s.score + excluded.score end,
    events = s.events + 1,
    last_seen = now()
  returning score into result;
  return result;
end;
$$;

-- Inserts an audit row inside the current transaction (kept only if the transaction commits).
create or replace function private.append_audit_event(p_event jsonb)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
declare
  ctx jsonb := coalesce(p_event -> 'context', '{}'::jsonb);
  detail jsonb := coalesce(p_event -> 'detail', '{}'::jsonb);
  actor uuid := nullif(p_event ->> 'actor_id', '')::uuid;
  severity text := coalesce(p_event ->> 'severity', 'info');
  weight integer := private.severity_weight(coalesce(p_event ->> 'severity', 'info'));
  ip inet := private.try_inet(ctx ->> 'ip');
  actor_score integer;
  ip_score integer;
  new_id bigint;
begin
  if pg_column_size(detail) > 8192 then
    detail := jsonb_build_object('truncated', true);
  end if;
  if actor is not null then
    actor_score := private.bump_abuse_score('user:' || actor::text, weight);
  end if;
  if ip is not null then
    ip_score := private.bump_abuse_score('ip:' || host(ip), weight);
  end if;
  insert into private.security_audit_logs (event_type, severity, actor_id, ip, user_agent, metadata)
  values (
    p_event ->> 'event_type',
    severity,
    actor,
    ip,
    left(ctx ->> 'user_agent', 512),
    jsonb_strip_nulls(jsonb_build_object(
      'detail', detail,
      'origin', coalesce(p_event ->> 'origin', 'database'),
      'ip_trusted', coalesce((ctx ->> 'ip_trusted')::boolean, false),
      'headers', ctx -> 'headers',
      'claims', ctx -> 'claims',
      'scores', jsonb_strip_nulls(jsonb_build_object('actor', actor_score, 'ip', ip_score))
    ))
  )
  returning id into new_id;
  return new_id;
end;
$$;

create or replace function private.record_event(
  p_event_type text,
  p_severity text,
  p_detail jsonb default '{}'::jsonb,
  p_actor uuid default null
)
returns bigint
language plpgsql security definer
set search_path = ''
as $$
begin
  return private.append_audit_event(jsonb_build_object(
    'event_type', p_event_type,
    'severity', p_severity,
    'actor_id', coalesce(p_actor, auth.uid()),
    'detail', coalesce(p_detail, '{}'::jsonb),
    'context', private.request_context()
  ));
end;
$$;

/*
 * Records an event that must survive a rollback, e.g. right before raising 42501.
 * PostgreSQL has no autonomous transactions and pg_net requests are only sent after commit,
 * so a plain INSERT (or pg_net call) made before RAISE is erased with the transaction.
 * 1. RAISE LOG always writes the event to the Postgres log (not transactional; visible in
 *    Logs Explorer and log drains).
 * 2. When dblink and the Vault secret "balagh_audit_dsn" exist, the event is also inserted
 *    through a separate connection that commits on its own. Throttled so repeated attempts
 *    cannot exhaust database connections.
 */
create or replace function private.record_event_autonomous(
  p_event_type text,
  p_severity text,
  p_detail jsonb default '{}'::jsonb,
  p_actor uuid default null
)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  payload jsonb := jsonb_build_object(
    'event_type', p_event_type,
    'severity', p_severity,
    'actor_id', coalesce(p_actor, auth.uid()),
    'detail', coalesce(p_detail, '{}'::jsonb),
    'origin', 'database_autonomous',
    'context', private.request_context()
  );
  dsn text;
  recent_actor integer;
  recent_total integer;
begin
  raise log 'BALAGH_SECURITY_EVENT %', payload::text;

  if to_regproc('extensions.dblink_exec') is null or to_regclass('vault.decrypted_secrets') is null then
    return;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into dsn using 'balagh_audit_dsn';
  if dsn is null then
    return;
  end if;

  select count(*) filter (where actor_id is not distinct from nullif(payload ->> 'actor_id', '')::uuid), count(*)
    into recent_actor, recent_total
    from private.security_audit_logs
    where created_at > now() - interval '1 minute' and metadata ->> 'origin' = 'database_autonomous';
  if recent_actor >= 20 or recent_total >= 300 then
    return;
  end if;

  execute 'select extensions.dblink_exec($1, $2)'
    using dsn, format('select private.append_audit_event(%L::jsonb)', payload::text);
exception when others then
  raise log 'BALAGH_SECURITY_EVENT_DELIVERY_FAILED % %', sqlstate, sqlerrm;
end;
$$;

-- The only private function callable by API roles: used by invoker triggers before they raise.
create or replace function private.tripwire(p_event_type text, p_detail jsonb)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_event_type not in ('privilege_escalation_attempt', 'forbidden_field_change') then
    return;
  end if;
  perform private.record_event_autonomous(
    p_event_type,
    case p_event_type when 'privilege_escalation_attempt' then 'high' else 'medium' end,
    p_detail
  );
end;
$$;

-- Loopback role for the autonomous connection. Set a password and store the DSN in Vault to enable.
do $$ begin
  create role balagh_audit_writer nologin noinherit;
exception when duplicate_object then null; end $$;
grant usage on schema private to balagh_audit_writer;

------------------------------------------------------------------------------
-- Alerts to the security-responder Edge Function (pg_net, sent after commit)
------------------------------------------------------------------------------
create or replace function private.dispatch_security_alert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
  recent integer;
begin
  if new.severity not in ('high', 'critical') or new.metadata ->> 'origin' = 'edge' then
    return null;
  end if;
  if to_regproc('net.http_post') is null then
    return null;
  end if;
  select alert_webhook_url into url from private.security_settings;
  if url is null then
    return null;
  end if;
  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into secret using 'security_webhook_secret';
  end if;
  if secret is null then
    return null;
  end if;
  select count(*) into recent from private.security_audit_logs
    where created_at > now() - interval '1 minute' and severity in ('high', 'critical');
  if recent > 60 then
    return null;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
    using url,
      jsonb_build_object('type', 'security_event', 'event', to_jsonb(new)),
      jsonb_build_object('Content-Type', 'application/json', 'x-balagh-webhook-secret', secret);
  return null;
exception when others then
  raise log 'BALAGH_SECURITY_ALERT_FAILED % %', sqlstate, sqlerrm;
  return null;
end;
$$;

drop trigger if exists security_audit_logs_alert on private.security_audit_logs;
create trigger security_audit_logs_alert after insert on private.security_audit_logs
  for each row execute function private.dispatch_security_alert();

------------------------------------------------------------------------------
-- Staff MFA: staff privileges require an aal2 session when MFA is mandatory or enrolled
------------------------------------------------------------------------------
create or replace function private.staff_assurance_ok()
returns boolean
language plpgsql stable security definer
set search_path = ''
as $$
declare
  aal text;
  required boolean;
  enrolled boolean := false;
begin
  begin
    aal := coalesce(auth.jwt() ->> 'aal', 'aal1');
  exception when others then
    aal := 'aal1';
  end;
  if aal = 'aal2' then
    return true;
  end if;
  select staff_mfa_required into required from private.security_settings;
  if coalesce(required, false) then
    return false;
  end if;
  if to_regclass('auth.mfa_factors') is not null then
    execute 'select exists (select 1 from auth.mfa_factors where user_id = $1 and status::text = ''verified'')'
      into enrolled using auth.uid();
  end if;
  return not enrolled;
end;
$$;

-- Staff without the required assurance level are treated as citizens by every policy and function.
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$
  select case
    when p.role in ('agent', 'admin') and not private.staff_assurance_ok() then 'citizen'::public.app_role
    else p.role
  end
  from public.profiles p where p.id = auth.uid();
$$;

-- Tells the staff UI whether to ask for a TOTP challenge before showing staff pages.
create or replace function public.security_policy()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object('staff_mfa_required', s.staff_mfa_required) from private.security_settings s;
$$;
revoke all on function public.security_policy() from public;
grant execute on function public.security_policy() to authenticated;

------------------------------------------------------------------------------
-- Least-privilege profile reads: agents see only people involved in their department's reports
------------------------------------------------------------------------------
create index if not exists status_history_changed_by_idx on public.status_history (changed_by);

create or replace function public.can_read_profile(p_profile_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_profile_id = auth.uid()
    or public.is_admin()
    or (
      public.current_app_role() = 'agent'
      and (
        exists (
          select 1 from public.reports r
          where r.reporter_id = p_profile_id and r.department_id = public.current_department()
        )
        or exists (
          select 1 from public.status_history h
          join public.reports r on r.id = h.report_id
          where h.changed_by = p_profile_id and r.department_id = public.current_department()
        )
      )
    );
$$;
revoke all on function public.can_read_profile(uuid) from public;
grant execute on function public.can_read_profile(uuid) to authenticated;

drop policy if exists "profiles: staff read all" on public.profiles;
drop policy if exists "profiles: staff read scoped" on public.profiles;
create policy "profiles: staff read scoped" on public.profiles for select to authenticated
  using (public.can_read_profile(id));

------------------------------------------------------------------------------
-- Privilege-escalation tripwires (logged before the 42501 is raised)
------------------------------------------------------------------------------
create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role or new.department_id is distinct from old.department_id)
     and current_user in ('anon', 'authenticated')
     and not public.is_admin() then
    perform private.tripwire('privilege_escalation_attempt', jsonb_build_object(
      'table', 'profiles', 'target_id', old.id,
      'attempted_role', new.role, 'attempted_department', new.department_id
    ));
    raise exception 'forbidden_role_change' using errcode = '42501';
  end if;
  if new.id is distinct from old.id then
    raise exception 'immutable_profile_id' using errcode = '42501';
  end if;
  return new;
end;
$$;

create or replace function public.guard_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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
-- Audit of successful sensitive changes (committed together with the change)
------------------------------------------------------------------------------
create or replace function private.audit_profile_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role or new.department_id is distinct from old.department_id then
    perform private.record_event('role_changed', 'medium', jsonb_build_object(
      'profile_id', new.id,
      'from', jsonb_build_object('role', old.role, 'department_id', old.department_id),
      'to', jsonb_build_object('role', new.role, 'department_id', new.department_id)
    ));
  end if;
  return null;
end;
$$;

drop trigger if exists profiles_audit_change on public.profiles;
create trigger profiles_audit_change after update on public.profiles
  for each row execute function private.audit_profile_change();

create or replace function private.audit_report_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform private.record_event('report_status_transition', 'info', jsonb_build_object(
      'report_id', new.id, 'from', old.status, 'to', new.status
    ));
  end if;
  if new.is_public is distinct from old.is_public then
    perform private.record_event('report_visibility_changed', 'medium', jsonb_build_object(
      'report_id', new.id, 'is_public', new.is_public
    ));
  end if;
  if new.department_id is distinct from old.department_id then
    perform private.record_event('report_department_changed', 'info', jsonb_build_object(
      'report_id', new.id, 'from', old.department_id, 'to', new.department_id
    ));
  end if;
  return null;
end;
$$;

drop trigger if exists reports_audit_change on public.reports;
create trigger reports_audit_change after update on public.reports
  for each row execute function private.audit_report_change();

------------------------------------------------------------------------------
-- Cryptographically random report references
------------------------------------------------------------------------------
create or replace function public.generate_report_reference(p_city_id text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  city_code text;
  candidate text;
  bytes bytea;
begin
  select code into city_code from public.cities where id = p_city_id;
  if city_code is null then
    raise exception 'city_invalid' using errcode = '23503';
  end if;
  loop
    -- 256 is a multiple of the 32-letter alphabet, so byte % 32 has no modulo bias.
    bytes := extensions.gen_random_bytes(6);
    candidate := city_code || '-';
    for i in 0..5 loop
      candidate := candidate || substr(alphabet, 1 + (get_byte(bytes, i) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.reports where reference = candidate);
  end loop;
  return candidate;
end;
$$;

------------------------------------------------------------------------------
-- Race-free rate limits: 10 reports per 24 hours and 3 per 10 minutes per account
------------------------------------------------------------------------------
create or replace function public.prepare_report()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  city public.cities;
  recent_count integer;
  burst_count integer;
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
    -- Serialises concurrent inserts by the same account; the counts below then see every committed report.
    perform pg_advisory_xact_lock(hashtext('balagh.report_rate'), hashtext(auth.uid()::text));
    select count(*), count(*) filter (where created_at > now() - interval '10 minutes')
      into recent_count, burst_count
      from public.reports
      where reporter_id = auth.uid() and created_at > now() - interval '24 hours';
    if recent_count >= 10 or burst_count >= 3 then
      perform private.record_event_autonomous('rate_limit_hit', 'low', jsonb_build_object(
        'limit', case when recent_count >= 10 then '10_per_24h' else '3_per_10min' end,
        'recent_24h', recent_count, 'recent_10min', burst_count
      ));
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

------------------------------------------------------------------------------
-- Storage quota: at most 5 objects per report folder, counted under a per-report lock
------------------------------------------------------------------------------
create or replace function public.can_upload_report_object(p_report_id uuid)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  existing integer;
begin
  if p_report_id is null or not public.can_attach_report_image(p_report_id) then
    return false;
  end if;
  if not coalesce((select direct_client_uploads from private.security_settings), true) then
    return false;
  end if;
  -- Volatile: the count runs with a fresh snapshot after the lock, so parallel uploads cannot overshoot.
  perform pg_advisory_xact_lock(hashtext('balagh.report_upload'), hashtext(p_report_id::text));
  select count(*) into existing from storage.objects
    where bucket_id = 'report-images' and name collate "C" like 'reports/' || p_report_id::text || '/%';
  if existing >= 5 then
    perform private.record_event_autonomous('storage_quota_exceeded', 'medium', jsonb_build_object(
      'report_id', p_report_id, 'existing_objects', existing
    ));
    return false;
  end if;
  return true;
end;
$$;
revoke all on function public.can_upload_report_object(uuid) from public;
grant execute on function public.can_upload_report_object(uuid) to authenticated;

drop policy if exists "report-images: owner upload" on storage.objects;
create policy "report-images: owner upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'report-images'
    and public.can_upload_report_object(public.report_id_from_path(name))
  );

------------------------------------------------------------------------------
-- Public map privacy: deterministic, secret-keyed 15-35 m offset; staff and owners keep exact values
------------------------------------------------------------------------------
create or replace function private.public_coordinates(p_id uuid, p_lat double precision, p_lng double precision)
returns double precision[]
language plpgsql stable security definer
set search_path = ''
as $$
declare
  digest bytea;
  distance double precision;
  bearing double precision;
begin
  select extensions.hmac(convert_to(p_id::text, 'UTF8'), s.coordinate_salt, 'sha256') into digest
    from private.security_settings s;
  distance := 15 + 20 * ((get_byte(digest, 0) * 256 + get_byte(digest, 1)) / 65535.0);
  bearing := 2 * pi() * ((get_byte(digest, 2) * 256 + get_byte(digest, 3)) / 65536.0);
  return array[
    round((p_lat + distance * cos(bearing) / 111320.0)::numeric, 5)::double precision,
    round((p_lng + distance * sin(bearing) / (111320.0 * cos(radians(p_lat))))::numeric, 5)::double precision
  ];
end;
$$;

create or replace function public.public_reports(
  p_city_id text default null,
  p_category_id text default null,
  p_status public.report_status default null,
  p_limit integer default 1000
)
returns table (
  id uuid,
  reference text,
  category_id text,
  status public.report_status,
  arrondissement_id text,
  lat double precision,
  lng double precision,
  created_at timestamptz,
  thumbnail_path text
)
language sql stable security definer
set search_path = ''
as $$
  select r.id, r.reference, r.category_id, r.status, r.arrondissement_id, c.point[1], c.point[2], r.created_at,
    (select i.storage_path from public.report_images i where i.report_id = r.id order by i.position, i.created_at limit 1)
  from public.reports r
  cross join lateral (select private.public_coordinates(r.id, r.lat, r.lng) as point) c
  where r.status <> 'rejected'
    and r.is_public
    and (p_city_id is null or r.city_id = p_city_id)
    and (p_category_id is null or r.category_id = p_category_id)
    and (p_status is null or r.status = p_status)
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 1000), 1), 2000);
$$;

revoke all on function public.public_reports(text, text, public.report_status, integer) from public;
grant execute on function public.public_reports(text, text, public.report_status, integer) to anon, authenticated;

------------------------------------------------------------------------------
-- Database honeytokens. No application code calls these; any call is hostile.
------------------------------------------------------------------------------
-- No pg_sleep tarpit here: holding pooled connections would let an attacker exhaust the pool.
create or replace function private.honeytoken_hit(p_name text, p_canary text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  detail jsonb := jsonb_build_object('honeytoken', p_name, 'canary', p_canary);
begin
  begin
    perform private.record_event('honeytoken_triggered', 'critical', detail);
  exception when read_only_sql_transaction then
    -- GET requests run read-only; fall back to the out-of-transaction path.
    perform private.record_event_autonomous('honeytoken_triggered', 'critical', detail);
  end;
end;
$$;

create or replace function public.export_staff_credentials()
returns table (email text, role text, password_hash text, api_token text, last_sign_in_at timestamptz)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  canary text := encode(extensions.gen_random_bytes(12), 'hex');
begin
  perform private.honeytoken_hit('export_staff_credentials', canary);
  return query
    select format('%s.%s@ops.balagh.internal', d.name, substr(canary, 1 + d.n * 4, 4)),
           d.role,
           '$2a$10$' || substr(encode(extensions.digest(canary || d.name, 'sha512'), 'base64'), 1, 53),
           'bk_live_' || substr(canary, 1, 8) || encode(extensions.gen_random_bytes(12), 'hex'),
           now() - make_interval(hours => 3 + d.n * 7)
    from (values (0, 'admin', 'n.alaoui'), (1, 'agent', 'y.bennani'), (2, 'agent', 's.idrissi')) as d(n, role, name);
end;
$$;

create or replace function public.admin_backup_dump()
returns jsonb
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  canary text := encode(extensions.gen_random_bytes(12), 'hex');
begin
  perform private.honeytoken_hit('admin_backup_dump', canary);
  return jsonb_build_object(
    'format', 'pg_dump/custom',
    'status', 'queued',
    'job_id', 'bkp_' || canary,
    'download_url', format('https://backups.balagh.internal/%s.dump?sig=%s', canary, encode(extensions.gen_random_bytes(16), 'hex')),
    'expires_in', 900
  );
end;
$$;

-- Decoy "table" for scanners enumerating the REST API; reading it calls the honeytoken.
create or replace view public.staff_credentials with (security_invoker = true) as
  select * from public.export_staff_credentials();

revoke all on function public.export_staff_credentials(), public.admin_backup_dump() from public;
grant execute on function public.export_staff_credentials(), public.admin_backup_dump() to anon, authenticated;
revoke all on public.staff_credentials from public;
grant select on public.staff_credentials to anon, authenticated;

------------------------------------------------------------------------------
-- Client signals (form honeypots). Rate-limited so the log cannot be flooded.
------------------------------------------------------------------------------
create or replace function public.client_telemetry(p_kind text, p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  ctx jsonb := private.request_context();
  recent integer;
  total integer;
begin
  if p_kind not in ('hp', 'tf') then
    return;
  end if;
  select count(*) filter (where ip is not distinct from private.try_inet(ctx ->> 'ip')), count(*)
    into recent, total
    from private.security_audit_logs
    where event_type = 'honeypot_form_triggered' and created_at > now() - interval '1 minute';
  if recent >= 5 or total >= 200 then
    return;
  end if;
  perform private.append_audit_event(jsonb_build_object(
    'event_type', 'honeypot_form_triggered',
    'severity', 'low',
    'actor_id', auth.uid(),
    'detail', jsonb_build_object(
      'signal', case p_kind when 'hp' then 'hidden_field_filled' else 'submitted_too_fast' end,
      'form', left(coalesce(p_detail ->> 'form', ''), 32),
      'elapsed_ms', case when jsonb_typeof(p_detail -> 'elapsed_ms') = 'number' then p_detail -> 'elapsed_ms' end
    ),
    'context', ctx
  ));
end;
$$;
revoke all on function public.client_telemetry(text, jsonb) from public;
grant execute on function public.client_telemetry(text, jsonb) to anon, authenticated;

------------------------------------------------------------------------------
-- Service-role API for the security-responder Edge Function
------------------------------------------------------------------------------
create or replace function public.security_ingest_event(
  p_event_type text,
  p_severity text,
  p_actor uuid default null,
  p_ip text default null,
  p_ip_trusted boolean default false,
  p_user_agent text default null,
  p_detail jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  new_id bigint;
  row_metadata jsonb;
  source_ip inet := private.try_inet(p_ip);
begin
  -- A flood from one address keeps raising its score but stops adding rows after 30 a minute.
  if source_ip is not null and p_event_type <> 'responder_action' and (
    select count(*) from private.security_audit_logs l where l.ip = source_ip and l.created_at > now() - interval '1 minute'
  ) >= 30 then
    return jsonb_build_object('id', null, 'throttled', true, 'scores', jsonb_build_object(
      'ip', private.bump_abuse_score('ip:' || host(source_ip), private.severity_weight(p_severity))
    ));
  end if;
  new_id := private.append_audit_event(jsonb_build_object(
    'event_type', p_event_type,
    'severity', p_severity,
    'actor_id', p_actor,
    'detail', coalesce(p_detail, '{}'::jsonb),
    'origin', 'edge',
    'context', jsonb_build_object('ip', p_ip, 'ip_trusted', p_ip_trusted, 'user_agent', p_user_agent)
  ));
  select metadata into row_metadata from private.security_audit_logs where id = new_id;
  return jsonb_build_object('id', new_id, 'scores', coalesce(row_metadata -> 'scores', '{}'::jsonb));
end;
$$;

-- Deletes every session (and, by cascade, refresh token) of a user so a ban takes effect at once.
create or replace function public.security_revoke_sessions(p_user_id uuid)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  removed integer := 0;
begin
  if to_regclass('auth.sessions') is not null then
    execute 'delete from auth.sessions where user_id = $1' using p_user_id;
    get diagnostics removed = row_count;
  end if;
  return removed;
end;
$$;

-- Uploaded objects never attached to a report (abandoned or failed submissions). The sweep in the
-- security-responder removes them through the Storage API, which also deletes the stored file.
create or replace function public.list_orphan_report_objects(
  p_older_than interval default interval '6 hours',
  p_limit integer default 500
)
returns table (name text, created_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select o.name, o.created_at
  from storage.objects o
  where o.bucket_id = 'report-images'
    and o.created_at < now() - greatest(p_older_than, interval '1 hour')
    and not exists (select 1 from public.report_images i where i.storage_path = o.name)
  order by o.created_at
  limit least(greatest(coalesce(p_limit, 500), 1), 1000);
$$;

revoke all on function public.security_ingest_event(text, text, uuid, text, boolean, text, jsonb),
  public.security_revoke_sessions(uuid), public.list_orphan_report_objects(interval, integer)
  from public, anon, authenticated;
grant execute on function public.security_ingest_event(text, text, uuid, text, boolean, text, jsonb),
  public.security_revoke_sessions(uuid), public.list_orphan_report_objects(interval, integer) to service_role;

------------------------------------------------------------------------------
-- Lock down every private function, then re-grant the single trigger entry point
------------------------------------------------------------------------------
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.tripwire(text, jsonb) to anon, authenticated;
grant execute on function private.append_audit_event(jsonb) to balagh_audit_writer;

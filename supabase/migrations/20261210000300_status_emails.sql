-- Status emails: a per-account preference, a private outbox with a per-report cap, and dispatch to the
-- notify-status Edge Function through pg_net (sent only after commit). The request carries the outbox id
-- only; the function reads what it may show through public.claim_status_email(), which never returns
-- coordinates, the address, the description or internal notes.
--
-- Sending stays off until the owner sets private.notification_settings.webhook_url and stores the
-- `notification_webhook_secret` in Vault (see docs/owner-checklist.md).

------------------------------------------------------------------------------
-- Preference (citizens change their own; the unsubscribe link changes it without signing in)
------------------------------------------------------------------------------
alter table public.profiles add column if not exists email_notifications boolean not null default true;
comment on column public.profiles.email_notifications is 'Email the account when the status of one of its reports changes.';
grant update (email_notifications) on public.profiles to authenticated;

------------------------------------------------------------------------------
-- Settings (single row, owner-only)
------------------------------------------------------------------------------
create table if not exists private.notification_settings (
  id boolean primary key default true check (id),
  -- URL of the notify-status Edge Function. Emails are queued but not sent while null.
  webhook_url text check (webhook_url is null or webhook_url ~ '^https://'),
  -- Status emails per report per 24 hours. The whole lifecycle needs at most 4.
  per_report_daily_limit smallint not null default 5 check (per_report_daily_limit between 1 and 20),
  updated_at timestamptz not null default now()
);
insert into private.notification_settings (id) values (true) on conflict (id) do nothing;
alter table private.notification_settings enable row level security;
revoke all on private.notification_settings from public, anon, authenticated;

------------------------------------------------------------------------------
-- Outbox: one row per status change worth an email, kept 90 days
------------------------------------------------------------------------------
create table if not exists private.notification_outbox (
  id bigint generated always as identity primary key,
  history_id bigint not null unique references public.status_history (id) on delete cascade,
  report_id uuid not null references public.reports (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  state text not null default 'pending'
    check (state in ('pending', 'sending', 'sent', 'failed', 'skipped', 'suppressed')),
  attempts smallint not null default 0,
  -- A short error code from the Edge Function; never a message, an address or content.
  last_error text check (last_error ~ '^[a-z_]{1,40}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notification_outbox_report_idx on private.notification_outbox (report_id, created_at);
create index if not exists notification_outbox_recipient_idx on private.notification_outbox (recipient_id);
create index if not exists notification_outbox_retry_idx on private.notification_outbox (updated_at)
  where state in ('pending', 'sending', 'failed');
create index if not exists notification_outbox_created_idx on private.notification_outbox (created_at);
alter table private.notification_outbox enable row level security;
revoke all on private.notification_outbox from public, anon, authenticated;

-- Calls notify-status for one outbox row. False when pg_net, the URL or the secret is missing.
create or replace function private.dispatch_status_email(p_outbox_id bigint)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  url text;
  secret text;
begin
  if to_regproc('net.http_post') is null then
    return false;
  end if;
  select webhook_url into url from private.notification_settings;
  if url is null then
    return false;
  end if;
  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into secret using 'notification_webhook_secret';
  end if;
  if secret is null then
    return false;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
    using url,
      jsonb_build_object('outbox_id', p_outbox_id),
      jsonb_build_object('Content-Type', 'application/json', 'x-balagh-webhook-secret', secret);
  return true;
exception when others then
  raise log 'BALAGH_STATUS_EMAIL_DISPATCH_FAILED %', sqlstate;
  return false;
end;
$$;

-- Queues an email for every status change after creation (the reporter already saw the confirmation).
-- transition_report() holds the report row lock, so the per-report count cannot race.
create or replace function private.enqueue_status_email()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  recipient uuid;
  wants boolean;
  sent_today integer;
  daily_limit smallint;
  queued_id bigint;
  next_state text := 'pending';
begin
  if new.from_status is null then
    return null;
  end if;
  select r.reporter_id into recipient from public.reports r where r.id = new.report_id;
  if recipient is null then
    return null;
  end if;
  select p.email_notifications into wants from public.profiles p where p.id = recipient;
  if not coalesce(wants, false) then
    return null;
  end if;

  select per_report_daily_limit into daily_limit from private.notification_settings;
  select count(*) into sent_today from private.notification_outbox
    where report_id = new.report_id and created_at > now() - interval '24 hours' and state <> 'suppressed';
  if sent_today >= coalesce(daily_limit, 5) then
    next_state := 'suppressed';
  end if;

  delete from private.notification_outbox where created_at < now() - interval '90 days';
  insert into private.notification_outbox (history_id, report_id, recipient_id, state)
    values (new.id, new.report_id, recipient, next_state)
    returning id into queued_id;
  if next_state = 'pending' then
    perform private.dispatch_status_email(queued_id);
  end if;
  return null;
end;
$$;

drop trigger if exists status_history_enqueue_email on public.status_history;
create trigger status_history_enqueue_email after insert on public.status_history
  for each row execute function private.enqueue_status_email();

------------------------------------------------------------------------------
-- Edge Function API (service role only)
------------------------------------------------------------------------------
-- Marks a queued email as being sent and returns the only fields the email may contain.
-- Null when the row is unknown, already handled, out of attempts, or the reporter opted out since.
create or replace function public.claim_status_email(p_outbox_id bigint)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  queued private.notification_outbox;
  report public.reports;
  history public.status_history;
  profile public.profiles;
begin
  select * into queued from private.notification_outbox where id = p_outbox_id for update skip locked;
  if queued.id is null or queued.state not in ('pending', 'sending', 'failed') or queued.attempts >= 5 then
    return null;
  end if;
  if queued.state = 'sending' and queued.updated_at > now() - interval '10 minutes' then
    return null;
  end if;
  select * into profile from public.profiles where id = queued.recipient_id;
  select * into report from public.reports where id = queued.report_id;
  if profile.id is null or not profile.email_notifications or report.reporter_id is distinct from queued.recipient_id then
    update private.notification_outbox set state = 'skipped', last_error = 'opted_out', updated_at = now() where id = queued.id;
    return null;
  end if;
  select * into history from public.status_history where id = queued.history_id;

  update private.notification_outbox set state = 'sending', attempts = attempts + 1, updated_at = now() where id = queued.id;
  return jsonb_build_object(
    'outbox_id', queued.id,
    'recipient_id', queued.recipient_id,
    'locale', profile.preferred_locale,
    'report_id', report.id,
    'reference', report.reference,
    'category_labels', (select c.labels from public.categories c where c.id = report.category_id),
    'from_status', history.from_status,
    'to_status', history.to_status,
    'note', case when history.is_internal then null else history.note end,
    'changed_at', history.created_at
  );
end;
$$;

create or replace function public.complete_status_email(p_outbox_id bigint, p_state text, p_error text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if p_state not in ('sent', 'failed', 'skipped') then
    raise exception 'invalid_state' using errcode = '22023';
  end if;
  if p_error is not null and p_error !~ '^[a-z_]{1,40}$' then
    raise exception 'invalid_error_code' using errcode = '22023';
  end if;
  update private.notification_outbox
    set state = p_state, last_error = p_error, updated_at = now()
    where id = p_outbox_id and state = 'sending';
end;
$$;

-- Re-sends what pg_net or the function could not deliver. Schedule with pg_cron every 10 minutes.
create or replace function public.retry_status_emails(p_limit integer default 50)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  queued record;
  dispatched integer := 0;
begin
  for queued in
    select id from private.notification_outbox
    where state in ('pending', 'sending', 'failed') and attempts < 5
      and updated_at < now() - interval '10 minutes' and created_at > now() - interval '2 days'
    order by updated_at
    limit least(greatest(coalesce(p_limit, 50), 1), 500)
  loop
    if private.dispatch_status_email(queued.id) then
      dispatched := dispatched + 1;
    end if;
  end loop;
  return dispatched;
end;
$$;

-- One-click unsubscribe (the Edge Function verifies the signed link first).
create or replace function public.unsubscribe_status_emails(p_user uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  update public.profiles set email_notifications = false where id = p_user and email_notifications;
  get diagnostics changed = row_count;
  update private.notification_outbox set state = 'skipped', last_error = 'opted_out', updated_at = now()
    where recipient_id = p_user and state in ('pending', 'failed');
  if changed > 0 then
    perform private.record_event('status_emails_unsubscribed', 'info', '{}'::jsonb, p_user);
  end if;
  return exists (select 1 from public.profiles where id = p_user);
end;
$$;

revoke all on function private.dispatch_status_email(bigint), private.enqueue_status_email() from public;
revoke all on function public.claim_status_email(bigint), public.complete_status_email(bigint, text, text),
  public.retry_status_emails(integer), public.unsubscribe_status_emails(uuid) from public, anon, authenticated;
grant execute on function public.claim_status_email(bigint), public.complete_status_email(bigint, text, text),
  public.retry_status_emails(integer), public.unsubscribe_status_emails(uuid) to service_role;

------------------------------------------------------------------------------
-- Data export: adds the preference and the status emails queued for the account
------------------------------------------------------------------------------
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
      'email_notifications', p.email_notifications,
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
    ), '[]'::jsonb),
    'status_emails', coalesce((
      select jsonb_agg(jsonb_build_object(
        'report_reference', r.reference, 'status', h.to_status, 'state', o.state, 'queued_at', o.created_at
      ) order by o.created_at, o.id)
      from private.notification_outbox o
      join public.reports r on r.id = o.report_id
      join public.status_history h on h.id = o.history_id
      where o.recipient_id = me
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

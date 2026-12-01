-- Report lifecycle: allowed transitions, history and the only function that changes status.
--   submitted -> under_review -> accepted -> in_progress -> resolved
--   rejected is terminal, reachable from submitted and under_review, and requires a reason.

create table if not exists public.report_status_transitions (
  from_status public.report_status not null,
  to_status public.report_status not null,
  primary key (from_status, to_status),
  check (from_status <> to_status)
);

insert into public.report_status_transitions (from_status, to_status) values
  ('submitted', 'under_review'),
  ('submitted', 'rejected'),
  ('under_review', 'accepted'),
  ('under_review', 'rejected'),
  ('accepted', 'in_progress'),
  ('in_progress', 'resolved')
on conflict do nothing;

alter table public.report_status_transitions enable row level security;
revoke all on public.report_status_transitions from anon, authenticated;
grant select on public.report_status_transitions to anon, authenticated;
drop policy if exists "report_status_transitions: public read" on public.report_status_transitions;
create policy "report_status_transitions: public read" on public.report_status_transitions
  for select to anon, authenticated using (true);

create table if not exists public.status_history (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.reports (id) on delete cascade,
  from_status public.report_status,
  to_status public.report_status not null,
  changed_by uuid references public.profiles (id) on delete set null,
  note text check (char_length(btrim(note)) between 1 and 1000),
  -- Internal notes are visible to staff only.
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists status_history_report_idx on public.status_history (report_id, created_at);

alter table public.status_history enable row level security;
revoke all on public.status_history from anon, authenticated;
grant select on public.status_history to authenticated;

drop policy if exists "status_history: owner reads public entries" on public.status_history;
create policy "status_history: owner reads public entries" on public.status_history for select to authenticated
  using (
    not is_internal
    and exists (select 1 from public.reports r where r.id = report_id and r.reporter_id = auth.uid())
  );

drop policy if exists "status_history: staff read" on public.status_history;
create policy "status_history: staff read" on public.status_history for select to authenticated
  using (exists (select 1 from public.reports r where r.id = report_id and public.can_manage_department(r.department_id)));

-- First history entry, written when a report is created.
create or replace function public.record_report_created()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.status_history (report_id, from_status, to_status, changed_by)
  values (new.id, null, new.status, new.reporter_id);
  return new;
end;
$$;

drop trigger if exists reports_record_created on public.reports;
create trigger reports_record_created after insert on public.reports
  for each row execute function public.record_report_created();

create or replace function public.transition_report(
  p_report_id uuid,
  p_to public.report_status,
  p_note text default null,
  p_rejection_reason text default null,
  p_internal boolean default false
)
returns public.reports
language plpgsql security definer
set search_path = ''
as $$
declare
  report public.reports;
  previous public.report_status;
  reason text := nullif(btrim(p_rejection_reason), '');
  note text := nullif(btrim(p_note), '');
begin
  select * into report from public.reports where id = p_report_id for update;
  if report.id is null then
    raise exception 'report_not_found' using errcode = 'P0002';
  end if;
  if not public.can_manage_department(report.department_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.report_status_transitions where from_status = report.status and to_status = p_to
  ) then
    raise exception 'invalid_transition' using errcode = '23514';
  end if;
  if p_to = 'rejected' and (reason is null or char_length(reason) < 5) then
    raise exception 'rejection_reason_required' using errcode = '23514';
  end if;

  previous := report.status;

  perform set_config('balagh.transition', 'on', true);
  update public.reports
    set status = p_to,
        rejection_reason = case when p_to = 'rejected' then reason else null end
    where id = p_report_id
    returning * into report;
  perform set_config('balagh.transition', 'off', true);

  -- Rejections are always visible to the citizen, with the reason as the note.
  insert into public.status_history (report_id, from_status, to_status, changed_by, note, is_internal)
  values (
    p_report_id,
    previous,
    p_to,
    auth.uid(),
    case when p_to = 'rejected' then coalesce(note, reason) else note end,
    case when p_to = 'rejected' then false else coalesce(p_internal, false) end
  );

  return report;
end;
$$;

revoke all on function public.transition_report(uuid, public.report_status, text, text, boolean) from public;
grant execute on function public.transition_report(uuid, public.report_status, text, text, boolean) to authenticated;

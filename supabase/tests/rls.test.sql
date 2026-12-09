-- Row Level Security tests for Balagh.
-- Run against a Supabase database (as the postgres user):
--   psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
-- Everything runs inside one transaction that is rolled back, so no data is left behind.
-- Any failed expectation raises an exception and aborts the run.

begin;

create schema rls_test;
grant usage on schema rls_test to anon, authenticated, service_role;

create table rls_test.ctx (key text primary key, id uuid not null);
grant select, insert on rls_test.ctx to anon, authenticated, service_role;

create function rls_test.check(condition boolean, message text) returns void
language plpgsql as $$
begin
  if condition is not true then
    raise exception 'RLS TEST FAILED: %', message;
  end if;
end $$;

-- Runs a statement that must fail; the error message must contain `expected`.
create function rls_test.expect_error(statement text, expected text, message text) returns void
language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if position(expected in sqlerrm) = 0 then
      raise exception 'RLS TEST FAILED: % (expected "%", got "%")', message, expected, sqlerrm;
    end if;
    return;
  end;
  raise exception 'RLS TEST FAILED: % (statement succeeded)', message;
end $$;

-- Number of rows a statement changed (RLS silently filters rows the caller cannot see).
create function rls_test.affected(statement text) returns integer
language plpgsql as $$
declare
  n integer;
begin
  execute statement;
  get diagnostics n = row_count;
  return n;
end $$;

create function rls_test.ctx_id(p_key text) returns uuid language sql stable as $$
  select id from rls_test.ctx where key = p_key;
$$;

grant execute on all functions in schema rls_test to anon, authenticated, service_role;

-- Users: two citizens, one roads agent, one admin. Profiles are created by trigger.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'citizen.a@example.test', '{"display_name":"Citizen A","role":"admin"}'),
  ('00000000-0000-4000-8000-00000000000b', 'citizen.b@example.test', '{"preferred_locale":"ary"}'),
  ('00000000-0000-4000-8000-00000000000c', 'agent.roads@example.test', '{}'),
  ('00000000-0000-4000-8000-00000000000d', 'admin@example.test', '{}');

select rls_test.check(
  (select role from public.profiles where id = '00000000-0000-4000-8000-00000000000a') = 'citizen',
  'signup metadata cannot grant a role'
);
select rls_test.check(
  (select preferred_locale from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = 'ary',
  'signup metadata sets the preferred language'
);

-- Admin bootstrap from the SQL editor (postgres) is allowed.
update public.profiles set role = 'agent', department_id = 'roads' where id = '00000000-0000-4000-8000-00000000000c';
update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-00000000000d';

------------------------------------------------------------------------------
-- Anonymous visitor
------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);

select rls_test.check((select count(*) from public.categories) = 11, 'anon reads categories');
select rls_test.check((select count(*) from public.arrondissements) = 16, 'anon reads arrondissements');
select rls_test.expect_error('select * from public.reports', 'permission denied', 'anon cannot read reports');
select rls_test.expect_error('select * from public.profiles', 'permission denied', 'anon cannot read profiles');
select rls_test.expect_error('select * from public.status_history', 'permission denied', 'anon cannot read history');
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.maarif', 'roads', 'Anonymous attempt to create a report', 33.58, -7.62)$$,
  'permission denied', 'anon cannot create reports'
);
select rls_test.expect_error(
  $$insert into public.categories (id, labels, icon) values ('x', '{"fr":"x","ar":"x","ary":"x","en":"x"}', 'x')$$,
  'permission denied', 'anon cannot write reference data'
);
reset role;

------------------------------------------------------------------------------
-- Citizen A
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

with created as (
  insert into public.reports (city_id, arrondissement_id, neighborhood_id, category_id, description, address, lat, lng)
  values ('casablanca', 'casablanca.maarif', 'casablanca.maarif.palmier', 'roads',
          'Large pothole in front of the school entrance', 'Rue 12', 33.58, -7.62)
  returning id
)
insert into rls_test.ctx select 'report_a', id from created;

select rls_test.check(
  (select status = 'submitted' and department_id = 'roads' and reporter_id = auth.uid() and reference like 'CAS-%'
   from public.reports where id = rls_test.ctx_id('report_a')),
  'report gets server-side status, department, owner and reference'
);
select rls_test.check(
  (select count(*) from public.status_history where report_id = rls_test.ctx_id('report_a')) = 1,
  'creation is recorded in status_history and visible to the owner'
);
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng, status)
    values ('casablanca', 'casablanca.maarif', 'roads', 'Trying to create an already resolved report', 33.58, -7.62, 'resolved')$$,
  'permission denied', 'citizen cannot choose the status'
);
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.maarif', 'roads', 'This location is in Rabat, not Casablanca', 34.02, -6.84)$$,
  'location_out_of_bounds', 'location must be inside the city bounds'
);
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, neighborhood_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.anfa', 'casablanca.maarif.palmier', 'roads', 'Neighbourhood from another arrondissement', 33.58, -7.62)$$,
  'neighborhood_mismatch', 'neighbourhood must belong to the arrondissement'
);
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.maarif', 'roads', 'short', 33.58, -7.62)$$,
  'reports_description_check', 'description length is enforced by the database'
);

update public.reports set description = 'Large pothole in front of the school, getting deeper'
  where id = rls_test.ctx_id('report_a');
select rls_test.check(
  (select description like '%getting deeper' from public.reports where id = rls_test.ctx_id('report_a')),
  'owner can edit the description while submitted'
);
select rls_test.expect_error(
  format($$update public.reports set category_id = 'waste' where id = %L$$, rls_test.ctx_id('report_a')),
  'forbidden_report_field', 'citizen cannot recategorise'
);
select rls_test.expect_error(
  format($$update public.reports set status = 'resolved' where id = %L$$, rls_test.ctx_id('report_a')),
  'permission denied', 'citizen cannot update status directly'
);
select rls_test.expect_error(
  format($$select public.transition_report(%L, 'under_review')$$, rls_test.ctx_id('report_a')),
  'forbidden', 'citizen cannot transition reports'
);
select rls_test.expect_error(
  $$update public.profiles set role = 'admin' where id = auth.uid()$$,
  'forbidden_role_change', 'citizen cannot escalate their role'
);
update public.profiles set preferred_locale = 'ar' where id = auth.uid();
select rls_test.check((select preferred_locale from public.profiles where id = auth.uid()) = 'ar', 'citizen updates own language');
select rls_test.check((select count(*) from public.profiles) = 1, 'citizen sees only their own profile');
select rls_test.expect_error('select public.report_stats()', 'forbidden', 'citizens cannot read statistics');

insert into public.report_images (report_id, storage_path, mime_type, size_bytes, width, height)
values (rls_test.ctx_id('report_a'), 'reports/' || rls_test.ctx_id('report_a') || '/11111111-1111-4111-8111-111111111111.webp',
        'image/webp', 120000, 1280, 960);
insert into storage.objects (bucket_id, name, owner)
values ('report-images', 'reports/' || rls_test.ctx_id('report_a') || '/11111111-1111-4111-8111-111111111111.webp', auth.uid());
select rls_test.expect_error(
  format($$insert into public.report_images (report_id, storage_path, mime_type, size_bytes)
           values (%L, 'reports/elsewhere/x.webp', 'image/webp', 100)$$, rls_test.ctx_id('report_a')),
  'report_images_path_matches_report', 'image path must follow reports/{report_id}/{uuid}'
);
select rls_test.expect_error(
  $$insert into storage.objects (bucket_id, name) values ('report-images', 'avatars/me.png')$$,
  'row-level security', 'uploads outside the report folder convention are refused'
);
-- Uploads whose report_images row failed are cleaned up by the reporter; attached photos are kept.
insert into storage.objects (bucket_id, name, owner) values
  ('report-images', 'reports/' || rls_test.ctx_id('report_a') || '/44444444-4444-4444-8444-444444444444.webp', auth.uid()),
  ('report-images', 'reports/' || rls_test.ctx_id('report_a') || '/55555555-5555-4555-8555-555555555555.webp', auth.uid());
select rls_test.check(
  rls_test.affected(format($$delete from storage.objects where bucket_id = 'report-images' and name = 'reports/%s/44444444-4444-4444-8444-444444444444.webp'$$,
                           rls_test.ctx_id('report_a'))) = 1,
  'reporter can delete an orphaned upload of their submitted report'
);
select rls_test.check(
  rls_test.affected(format($$delete from storage.objects where bucket_id = 'report-images' and name = 'reports/%s/11111111-1111-4111-8111-111111111111.webp'$$,
                           rls_test.ctx_id('report_a'))) = 0,
  'reporter cannot delete a photo attached to the report'
);
-- Storage quota: 5 objects per report folder (111 and 555 are already there).
insert into storage.objects (bucket_id, name, owner)
select 'report-images', format('reports/%s/c0000000-0000-4000-8000-00000000000%s.webp', rls_test.ctx_id('report_a'), n), auth.uid()
from generate_series(1, 3) as n;
select rls_test.expect_error(
  format($$insert into storage.objects (bucket_id, name) values ('report-images', 'reports/%s/c0000000-0000-4000-8000-000000000009.webp')$$,
         rls_test.ctx_id('report_a')),
  'row-level security', 'a sixth object in one report folder is refused'
);
select rls_test.check(
  rls_test.affected(format($$delete from storage.objects where bucket_id = 'report-images' and name like 'reports/%s/c0000000-%%'$$,
                           rls_test.ctx_id('report_a'))) = 3,
  'reporter removes the extra orphaned uploads'
);
select rls_test.expect_error('select * from private.security_audit_logs', 'permission denied', 'citizens cannot read the audit log');
select rls_test.expect_error(
  $$select private.record_event('forged_event', 'critical')$$, 'permission denied', 'citizens cannot write audit events directly'
);
select rls_test.expect_error(
  format($$select public.security_revoke_sessions(%L)$$, auth.uid()), 'permission denied', 'citizens cannot call responder functions'
);
reset role;

-- Direct uploads can be switched off once the sanitising upload function is deployed.
update private.security_settings set direct_client_uploads = false;
set local role authenticated;
select rls_test.expect_error(
  format($$insert into storage.objects (bucket_id, name) values ('report-images', 'reports/%s/c0000000-0000-4000-8000-000000000008.webp')$$,
         rls_test.ctx_id('report_a')),
  'row-level security', 'direct uploads are refused when switched off'
);
reset role;
update private.security_settings set direct_client_uploads = true;

------------------------------------------------------------------------------
-- Citizen B
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

select rls_test.check((select count(*) from public.reports) = 0, 'citizen B cannot read citizen A''s report');
select rls_test.check(
  rls_test.affected(format($$update public.reports set description = 'Hijacked description text here' where id = %L$$,
                           rls_test.ctx_id('report_a'))) = 0,
  'citizen B cannot edit citizen A''s report'
);
select rls_test.expect_error(
  format($$insert into public.report_images (report_id, storage_path, mime_type, size_bytes)
           values (%L, 'reports/%s/22222222-2222-4222-8222-222222222222.webp', 'image/webp', 100)$$,
         rls_test.ctx_id('report_a'), rls_test.ctx_id('report_a')),
  'row-level security', 'citizen B cannot attach photos to citizen A''s report'
);
select rls_test.expect_error(
  format($$insert into storage.objects (bucket_id, name) values ('report-images', 'reports/%s/33333333-3333-4333-8333-333333333333.webp')$$,
         rls_test.ctx_id('report_a')),
  'row-level security', 'citizen B cannot upload into citizen A''s report folder'
);
select rls_test.check(
  rls_test.affected(format($$delete from storage.objects where bucket_id = 'report-images' and name = 'reports/%s/55555555-5555-4555-8555-555555555555.webp'$$,
                           rls_test.ctx_id('report_a'))) = 0,
  'citizen B cannot delete citizen A''s orphaned upload'
);
select rls_test.check(
  (select count(*) from public.public_reports() where id = rls_test.ctx_id('report_a')) = 1,
  'public feed lists citizen A''s submitted report'
);

with created as (
  insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
  values ('casablanca', 'casablanca.sidi-moumen', 'waste', 'Overflowing bins next to the market for days', 33.57, -7.50)
  returning id
)
insert into rls_test.ctx select 'report_b', id from created;
reset role;
delete from storage.objects where name = 'reports/' || rls_test.ctx_id('report_a') || '/55555555-5555-4555-8555-555555555555.webp';

------------------------------------------------------------------------------
-- Roads agent
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);

select rls_test.check((select count(*) from public.reports) = 1, 'agent sees only reports of their department');
select rls_test.check(
  (select count(*) from public.profiles) = 2
  and exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-00000000000a')
  and not exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-00000000000b'),
  'agent reads only their own profile and reporters of their department'
);
select rls_test.check(
  (select status from public.transition_report(rls_test.ctx_id('report_a'), 'under_review', 'Checking on site', null, false)) = 'under_review',
  'agent moves a department report to under review'
);
select rls_test.expect_error(
  format($$select public.transition_report(%L, 'resolved')$$, rls_test.ctx_id('report_a')),
  'invalid_transition', 'skipping lifecycle steps is refused by the database'
);
select rls_test.expect_error(
  format($$select public.transition_report(%L, 'rejected')$$, rls_test.ctx_id('report_a')),
  'rejection_reason_required', 'rejection requires a reason'
);
select rls_test.expect_error(
  format($$select public.transition_report(%L, 'under_review')$$, rls_test.ctx_id('report_b')),
  'forbidden', 'agent cannot transition another department''s report'
);
select rls_test.expect_error(
  $$insert into public.status_history (report_id, to_status) values (gen_random_uuid(), 'resolved')$$,
  'permission denied', 'history cannot be written directly'
);
select rls_test.check(((public.report_stats()) ->> 'total')::int = 1, 'agent statistics are scoped to their department');
reset role;

------------------------------------------------------------------------------
-- Admin (enrolled in TOTP: staff access requires an aal2 session)
------------------------------------------------------------------------------
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-4000-8000-00000000000d', 'verified');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated","aal":"aal1"}', true);
select rls_test.check((select count(*) from public.reports) = 0, 'enrolled admin without aal2 has no staff access');
select rls_test.check(not public.is_admin(), 'enrolled admin without aal2 is not treated as admin');
select rls_test.check((public.security_policy() ->> 'staff_mfa_required')::boolean = false, 'staff MFA policy is readable');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated","aal":"aal2"}', true);

select rls_test.check((select count(*) from public.reports) = 2, 'admin sees every report');
select rls_test.check(
  (select count(*) from public.profiles) = 4,
  'admin reads every profile'
);
select rls_test.check(
  (select lat = 33.58 and lng = -7.62 from public.reports where id = rls_test.ctx_id('report_a')),
  'staff read exact coordinates'
);
select public.transition_report(rls_test.ctx_id('report_a'), 'accepted', 'Crew booked for Thursday', null, true);
select public.transition_report(rls_test.ctx_id('report_b'), 'rejected', null, 'Duplicate of an existing report', false);
select rls_test.check(
  (select rejection_reason = 'Duplicate of an existing report' from public.reports where id = rls_test.ctx_id('report_b')),
  'rejection reason is stored on the report'
);
select rls_test.check(
  (select count(*) from public.status_history where report_id = rls_test.ctx_id('report_a')) = 3,
  'every transition is recorded'
);
select rls_test.check(
  (select from_status = 'under_review' and changed_by = auth.uid() from public.status_history
   where report_id = rls_test.ctx_id('report_a') order by id desc limit 1),
  'history records who changed what from which status'
);
select rls_test.check(((public.report_stats()) ->> 'total')::int = 2, 'admin statistics cover every report');
update public.reports set department_id = 'green-spaces' where id = rls_test.ctx_id('report_a');
update public.reports set department_id = 'roads' where id = rls_test.ctx_id('report_a');
select public.admin_save_category('graffiti', '{"fr":"Graffiti","ar":"كتابات حائطية","ary":"الكتيبة على الحيوط","en":"Graffiti"}', 'spray-can', null);
select rls_test.expect_error(
  $$select public.admin_save_category('bad', '{"fr":"Incomplet"}', 'x', null)$$,
  'invalid_labels', 'labels must exist in all four languages'
);
select rls_test.expect_error(
  $$insert into public.categories (id, labels, icon) values ('direct', '{"fr":"x","ar":"x","ary":"x","en":"x"}', 'x')$$,
  'permission denied', 'reference data is only written through the admin functions'
);
select public.admin_set_role('00000000-0000-4000-8000-00000000000b', 'agent', 'cleanliness');
select public.admin_set_role('00000000-0000-4000-8000-00000000000b', 'citizen');
select rls_test.expect_error(
  $$update public.profiles set role = 'agent', department_id = 'roads' where id = '00000000-0000-4000-8000-00000000000b'$$,
  'role_change_requires_function', 'admins change roles through admin_set_role only'
);
reset role;

-- Mandatory staff MFA: agents on an aal1 session lose staff access.
update private.security_settings set staff_mfa_required = true;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated","aal":"aal1"}', true);
select rls_test.check((select count(*) from public.reports) = 0, 'agent without aal2 has no access when MFA is mandatory');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated","aal":"aal2"}', true);
select rls_test.check((select count(*) from public.reports) = 1, 'agent with aal2 keeps access when MFA is mandatory');
reset role;
update private.security_settings set staff_mfa_required = false;

------------------------------------------------------------------------------
-- Visibility after review
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select rls_test.check(
  (select count(*) from public.status_history where report_id = rls_test.ctx_id('report_a')) = 2,
  'citizen does not see internal notes'
);
select rls_test.check(
  rls_test.affected(format($$update public.reports set description = 'Editing after the report was accepted' where id = %L$$,
                           rls_test.ctx_id('report_a'))) = 0,
  'citizen can no longer edit once the report left submitted'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select rls_test.check(
  (select status = 'rejected' and rejection_reason is not null from public.reports where id = rls_test.ctx_id('report_b')),
  'owner sees the rejection reason'
);
reset role;

set local role anon;
select set_config('request.jwt.claims', '', true);
select rls_test.check(
  (select count(*) from public.public_reports() where id = rls_test.ctx_id('report_b')) = 0,
  'rejected reports are not in the public feed'
);
select rls_test.check(
  (select count(*) from public.public_reports() where id = rls_test.ctx_id('report_a')) = 1,
  'accepted reports stay in the public feed'
);
select rls_test.check(
  (select count(*) from storage.objects where bucket_id = 'report-images') = 1,
  'anon can read photos of public reports'
);

-- Honeytokens answer with synthetic data only.
select rls_test.check(
  (select count(*) = 3 and bool_and(email like '%@ops.balagh.internal' and password_hash like '$2a$10$%')
   from public.export_staff_credentials()),
  'credential honeytoken returns synthetic rows'
);
select rls_test.check((select count(*) from public.staff_credentials) = 3, 'decoy view answers like a table');
select rls_test.check((public.admin_backup_dump() ->> 'status') = 'queued', 'backup honeytoken returns a decoy job');
select public.client_telemetry('hp', '{"form":"signUp","elapsed_ms":420}');
select public.client_telemetry('unknown', '{}');
select rls_test.expect_error('select * from private.abuse_scores', 'permission denied', 'anon cannot read abuse scores');
reset role;

-- Audit trail (checked as the database owner).
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'honeytoken_triggered' and severity = 'critical') = 3,
  'every honeytoken call is logged as critical'
);
select rls_test.check(
  not exists (
    select 1 from public.export_staff_credentials() e
    where e.email in (select email from auth.users) or e.api_token in (select id::text from auth.users)
  ),
  'honeytoken output contains no real account data'
);
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'honeypot_form_triggered') = 1,
  'form honeypot signals are logged and unknown kinds ignored'
);
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'role_changed') = 4,
  'role and department changes are audited'
);
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'report_status_transition') = 3
  and (select count(*) from private.security_audit_logs where event_type = 'report_department_changed') = 2,
  'status transitions and reassignments are audited'
);
select rls_test.expect_error(
  'update private.security_audit_logs set severity = ''info''', 'append-only', 'audit rows cannot be modified'
);
select rls_test.expect_error('delete from private.security_audit_logs', 'append-only', 'audit rows cannot be deleted');

-- Public map: deterministic 15-35 m offset; the stored location is untouched.
select rls_test.check(
  (select extensions.st_distance(
            extensions.st_setsrid(extensions.st_makepoint(p.lng, p.lat), 4326)::extensions.geography, r.location)
          between 10 and 40
   from public.public_reports() p join public.reports r on r.id = p.id
   where p.id = rls_test.ctx_id('report_a')),
  'public map coordinates are offset by about 35 m'
);
select rls_test.check(
  (select count(distinct (lat, lng)) from (
     select lat, lng from public.public_reports() where id = rls_test.ctx_id('report_a')
     union all
     select lat, lng from public.public_reports() where id = rls_test.ctx_id('report_a')
   ) s) = 1,
  'public map offset is stable between requests'
);

------------------------------------------------------------------------------
-- Abuse protection: 3 reports per 10 minutes and 10 per 24 hours per account
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
select 'casablanca', 'casablanca.anfa', 'other', 'Burst limit probe number ' || n, 33.59, -7.66 from generate_series(1, 2) as n;
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.anfa', 'other', 'Fourth report within ten minutes', 33.59, -7.66)$$,
  'rate_limited', 'fourth report within 10 minutes is refused'
);
reset role;

-- Citizen B already filed report_b; eight more earlier today put them at nine.
select set_config('request.jwt.claims', '', true);
insert into public.reports (reporter_id, city_id, arrondissement_id, category_id, description, lat, lng, created_at)
select '00000000-0000-4000-8000-00000000000b', 'casablanca', 'casablanca.anfa', 'other',
       'Earlier report number ' || n, 33.59, -7.66, now() - make_interval(hours => n)
from generate_series(1, 8) as n;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
values ('casablanca', 'casablanca.anfa', 'other', 'Tenth report within the day', 33.59, -7.66);
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.anfa', 'other', 'One report too many today', 33.59, -7.66)$$,
  'rate_limited', 'eleventh report within 24 hours is refused'
);
reset role;

------------------------------------------------------------------------------
-- Privacy rights: data export and account deletion
------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);
select rls_test.expect_error('select public.export_my_data()', 'permission denied', 'anon cannot export data');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
create temporary table export_a on commit drop as select public.export_my_data() as data;
select rls_test.check(
  (select data -> 'account' ->> 'email' = 'citizen.a@example.test' and jsonb_array_length(data -> 'reports') = 3 from export_a),
  'export contains the caller''s account and all their reports'
);
select rls_test.check(
  (select jsonb_array_length(r -> 'history') = 2 and jsonb_array_length(r -> 'photos') = 1
   from export_a, jsonb_array_elements(data -> 'reports') r where r ->> 'id' = rls_test.ctx_id('report_a')::text),
  'export lists the photos and the non-internal history of a report'
);
select rls_test.check(
  (select position('Crew booked' in data::text) = 0 and position('citizen.b@' in data::text) = 0
   and position('00000000-0000-4000-8000-00000000000d' in data::text) = 0 from export_a),
  'export leaves out internal notes, other citizens and the staff who handled the report'
);
select rls_test.expect_error(
  'select public.account_deletion_detach(auth.uid())', 'permission denied', 'citizens cannot call the deletion function directly'
);
select rls_test.expect_error(
  format($$update public.reports set reporter_id = null where id = %L$$, rls_test.ctx_id('report_a')),
  'permission denied', 'citizens cannot unlink a report from its reporter themselves'
);
reset role;

set local role service_role;
select rls_test.expect_error(
  $$select public.account_deletion_detach('00000000-0000-4000-8000-00000000000c')$$, 'staff_account', 'staff accounts cannot be deleted'
);
select rls_test.check(
  (public.account_deletion_detach('00000000-0000-4000-8000-00000000000b') ->> 'reports_detached')::int = 10,
  'deletion unlinks every report of the account'
);
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000b';
select rls_test.check(
  not exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-00000000000b')
  and (select reporter_id is null and status = 'rejected' from public.reports where id = rls_test.ctx_id('report_b')),
  'deleted account leaves its reports in place without the link'
);
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'account_deleted') = 1
  and not exists (select 1 from private.security_audit_logs where metadata::text like '%citizen.b@%'),
  'account deletion is audited without the email address'
);

-- A user removed straight from the Supabase dashboard keeps the same guarantees.
delete from auth.users where id = '00000000-0000-4000-8000-00000000000a';
select rls_test.check(
  (select reporter_id is null from public.reports where id = rls_test.ctx_id('report_a'))
  and (select count(*) from public.report_images where report_id = rls_test.ctx_id('report_a')) = 1,
  'dashboard deletion also keeps the report and its photo without the reporter'
);
set local role anon;
select set_config('request.jwt.claims', '', true);
select rls_test.check(
  (select count(*) from public.public_reports() where id = rls_test.ctx_id('report_a')) = 1,
  'a public report stays on the map after its reporter deletes their account'
);
reset role;

------------------------------------------------------------------------------
-- Contact form rate limit (called by the contact Edge Function with the service role)
------------------------------------------------------------------------------
set local role anon;
select rls_test.expect_error(
  $$select public.contact_rate_limit_hit(repeat('a', 64))$$, 'permission denied', 'visitors cannot call the contact rate limit'
);
select rls_test.expect_error('select * from private.contact_rate_limits', 'permission denied', 'visitors cannot read contact rate limits');
reset role;

set local role service_role;
select rls_test.check(
  public.contact_rate_limit_hit(repeat('a', 64)) and public.contact_rate_limit_hit(repeat('a', 64))
  and public.contact_rate_limit_hit(repeat('a', 64)),
  'three contact messages per hour are accepted'
);
select rls_test.check(not public.contact_rate_limit_hit(repeat('a', 64)), 'the fourth contact message within an hour is refused');
select rls_test.check(public.contact_rate_limit_hit(repeat('b', 64)), 'another sender is not affected');
select rls_test.expect_error(
  $$select public.contact_rate_limit_hit('203.0.113.7')$$, 'invalid_ip_hash', 'a plain IP address is never accepted'
);
reset role;
select rls_test.check(
  not exists (select 1 from private.contact_rate_limits where bucket <> 'all' and bucket !~ '^ip:[0-9a-f]{64}$'),
  'only hashed senders are stored'
);

------------------------------------------------------------------------------
-- Status emails (queued by trigger, read by notify-status with the service role)
------------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000e', 'citizen.e@example.test', '{"preferred_locale":"de"}');
select rls_test.check(
  (select email_notifications from public.profiles where id = '00000000-0000-4000-8000-00000000000e'),
  'status emails are on for new accounts'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000e","role":"authenticated"}', true);
with created as (
  insert into public.reports (city_id, arrondissement_id, category_id, description, address, lat, lng)
  values ('casablanca', 'casablanca.maarif', 'roads', 'Broken street light near the bus stop', 'Rue 7', 33.5812, -7.6234)
  returning id
)
insert into rls_test.ctx select 'report_e', id from created;
select rls_test.expect_error('select * from private.notification_outbox', 'permission denied', 'citizens cannot read the email outbox');
select rls_test.expect_error('select * from private.notification_settings', 'permission denied', 'citizens cannot read email settings');
select rls_test.expect_error('select public.claim_status_email(1)', 'permission denied', 'citizens cannot claim status emails');
select rls_test.expect_error(
  'select public.unsubscribe_status_emails(auth.uid())', 'permission denied', 'the unsubscribe function is not callable from the browser'
);
select rls_test.check(
  rls_test.affected($$update public.profiles set email_notifications = false where id = '00000000-0000-4000-8000-00000000000c'$$) = 0,
  'citizens cannot change another account''s email preference'
);
reset role;
select rls_test.check(
  not exists (select 1 from private.notification_outbox where report_id = rls_test.ctx_id('report_e')),
  'creating a report queues no status email'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select public.transition_report(rls_test.ctx_id('report_e'), 'under_review', 'Technician on the way', null, false);
select public.transition_report(rls_test.ctx_id('report_e'), 'accepted', 'Contractor reachable on 0600000000', null, true);
reset role;

create temporary table outbox_e on commit drop as
  select id from private.notification_outbox where report_id = rls_test.ctx_id('report_e') order by id;
grant select on outbox_e to service_role;
select rls_test.check(
  (select count(*) = 2 and bool_and(state = 'pending' and recipient_id = '00000000-0000-4000-8000-00000000000e')
   from private.notification_outbox where report_id = rls_test.ctx_id('report_e')),
  'every status change queues one email for the reporter, internal or not'
);

set local role service_role;
create temporary table claimed_e on commit drop as
  select public.claim_status_email(id) as email from outbox_e order by id;
select rls_test.check(
  (select count(*) = 2 and bool_and(email ->> 'locale' = 'de' and email ->> 'reference' like 'CAS-%'
     and not (email ?| array['lat', 'lng', 'location', 'address', 'description', 'reporter_id', 'changed_by'])
     and position('33.58' in email::text) = 0 and position('Rue 7' in email::text) = 0)
   from claimed_e),
  'a claimed email has the reference and language but no coordinates, address or description'
);
select rls_test.check(
  exists (select 1 from claimed_e where email ->> 'to_status' = 'under_review' and email ->> 'note' = 'Technician on the way')
  and exists (select 1 from claimed_e where email ->> 'to_status' = 'accepted' and email -> 'note' = 'null'::jsonb)
  and not exists (select 1 from claimed_e where position('Contractor' in email::text) > 0),
  'public notes are included and internal notes never are'
);
select rls_test.check(
  public.claim_status_email((select min(id) from outbox_e)) is null,
  'an email being sent cannot be claimed twice'
);
select public.complete_status_email((select min(id) from outbox_e), 'sent');
select public.complete_status_email((select max(id) from outbox_e), 'failed', 'provider_rejected');
select rls_test.expect_error(
  format('select public.complete_status_email(%s, %L, %L)', (select max(id) from outbox_e), 'failed', 'citizen.e@example.test'),
  'invalid_error_code', 'only short error codes are stored, never addresses or messages'
);
select rls_test.check(public.retry_status_emails() = 0, 'retries are skipped while sending is not configured');
reset role;

-- Opting out stops new emails; the per-report cap suppresses floods.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000e","role":"authenticated"}', true);
select rls_test.check(
  rls_test.affected('update public.profiles set email_notifications = false where id = auth.uid()') = 1,
  'citizens turn status emails off themselves'
);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select public.transition_report(rls_test.ctx_id('report_e'), 'in_progress');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000e","role":"authenticated"}', true);
update public.profiles set email_notifications = true where id = auth.uid();
reset role;
select rls_test.check(
  (select count(*) from private.notification_outbox where report_id = rls_test.ctx_id('report_e')) = 2,
  'no email is queued while the reporter has opted out'
);
update private.notification_settings set per_report_daily_limit = 2;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select public.transition_report(rls_test.ctx_id('report_e'), 'resolved', 'Light replaced', null, false);
reset role;
update private.notification_settings set per_report_daily_limit = 5;
select rls_test.check(
  (select state from private.notification_outbox where report_id = rls_test.ctx_id('report_e') order by id desc limit 1) = 'suppressed',
  'emails beyond the per-report daily cap are suppressed'
);

set local role service_role;
select rls_test.check(
  public.unsubscribe_status_emails('00000000-0000-4000-8000-00000000000e')
  and not public.unsubscribe_status_emails('00000000-0000-4000-8000-0000000000ff'),
  'the unsubscribe link works for a real account and reports unknown ones'
);
reset role;
select rls_test.check(
  not (select email_notifications from public.profiles where id = '00000000-0000-4000-8000-00000000000e')
  and (select state from private.notification_outbox where id = (select max(id) from outbox_e)) = 'skipped'
  and (select count(*) from private.security_audit_logs
       where event_type = 'status_emails_unsubscribed' and actor_id = '00000000-0000-4000-8000-00000000000e') = 1,
  'unsubscribing turns the preference off, drops pending retries and is audited'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000e","role":"authenticated"}', true);
select rls_test.check(
  (select (d -> 'profile' ->> 'email_notifications')::boolean = false and jsonb_array_length(d -> 'status_emails') = 3
     and position('Contractor' in d::text) = 0
   from (select public.export_my_data() as d) e),
  'the data export includes the email preference and the emails queued for the account'
);
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000e';
select rls_test.check(
  not exists (select 1 from private.notification_outbox where recipient_id = '00000000-0000-4000-8000-00000000000e'),
  'deleting an account deletes its queued emails'
);

------------------------------------------------------------------------------
-- Staff administration (audited functions only)
------------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000f', 'future.admin@example.test', '{"display_name":"Fatima 100%_test"}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
select rls_test.expect_error('select * from public.admin_list_users()', 'forbidden', 'agents cannot list accounts');
select rls_test.expect_error(
  $$select public.admin_set_role('00000000-0000-4000-8000-00000000000c', 'admin')$$, 'forbidden', 'agents cannot change roles'
);
select rls_test.expect_error(
  $$select public.admin_save_department('lighting', '{"fr":"Éclairage","ar":"الإنارة","ary":"الضو","en":"Lighting"}')$$,
  'forbidden', 'agents cannot configure departments'
);
select rls_test.expect_error(
  format('select public.admin_bulk_assign(array[%L]::uuid[], %L)', rls_test.ctx_id('report_a'), 'cleanliness'),
  'forbidden', 'agents cannot bulk-assign reports'
);
create temporary table agent_export on commit drop as select * from public.staff_export_reports();
select rls_test.check(
  (select count(*) > 0 and bool_and(department_id = 'roads') from agent_export),
  'agents export only the reports of their department'
);
reset role;
select rls_test.check(
  not exists (
    select 1 from information_schema.columns
    where table_name = 'agent_export' and column_name in ('description', 'address', 'lat', 'lng', 'location', 'reporter_id', 'note')
  ),
  'the CSV export has no description, address, coordinates, reporter or notes'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated","aal":"aal2"}', true);
select rls_test.check(
  (select count(*) = 3 and bool_or(email = 'admin@example.test' and mfa_enrolled) from public.admin_list_users()),
  'admins list every account with its email and MFA state'
);
select rls_test.check(
  (select count(*) = 1 and min(total_count) = 1 from public.admin_list_users('100%_')),
  'user search treats % and _ literally'
);
select rls_test.check(
  (select count(*) = 1 from public.admin_list_users(null, 'agent')),
  'users can be filtered by role'
);
select rls_test.expect_error(
  $$select public.admin_set_role('00000000-0000-4000-8000-00000000000d', 'citizen')$$, 'last_admin', 'the last admin cannot be demoted'
);
select rls_test.expect_error(
  $$select public.admin_set_role('00000000-0000-4000-8000-00000000000f', 'agent')$$, 'department_required', 'agents need a department'
);
select rls_test.expect_error(
  $$select public.admin_set_role('00000000-0000-4000-8000-00000000000f', 'agent', 'nowhere')$$, 'department_invalid', 'agents need an existing department'
);
select rls_test.check(
  (select role = 'admin' and department_id is null from public.admin_set_role('00000000-0000-4000-8000-00000000000f', 'admin', 'roads')),
  'admins are promoted without a department'
);
select rls_test.check(
  (select role = 'citizen' from public.admin_set_role('00000000-0000-4000-8000-00000000000f', 'citizen')),
  'an admin can be demoted while another admin remains'
);

select rls_test.check(
  (select active and labels ->> 'de' = 'Beleuchtung' from public.admin_save_department(
     'lighting', '{"fr":"Éclairage public","ar":"الإنارة العمومية","ary":"الضو ديال الزنقة","zgh":"ⴰⵙⵙⵉⴷⵏ","en":"Street lighting","es":"Alumbrado","de":"Beleuchtung"}')),
  'admins add a department with labels in seven languages'
);
select rls_test.expect_error(
  $$select public.admin_save_department('lighting', '{"fr":"x","ar":"x","ary":"x","en":"x","it":"x"}')$$,
  'invalid_labels', 'labels only accept the interface languages'
);
select rls_test.expect_error(
  $$select public.admin_save_department('lighting', '{"fr":" ","ar":"x","ary":"x","en":"x"}')$$,
  'invalid_labels', 'labels cannot be blank'
);
select rls_test.check(
  (select default_department_id = 'lighting' from public.admin_save_category(
     'street-lights', '{"fr":"Lampadaires","ar":"أعمدة الإنارة","ary":"البوطوات ديال الضو","en":"Street lights"}', 'lamp', 'lighting')),
  'admins add a category routed to a department'
);
select rls_test.expect_error(
  $$select public.admin_save_department('lighting', '{"fr":"Éclairage","ar":"الإنارة","ary":"الضو","en":"Lighting"}', false)$$,
  'department_in_use', 'a department used by an active category cannot be switched off'
);
select rls_test.check(
  public.admin_bulk_assign(array[rls_test.ctx_id('report_a'), rls_test.ctx_id('report_b')], 'lighting') = 2,
  'admins move several reports to another department at once'
);
select rls_test.expect_error(
  format('select public.admin_bulk_assign(array_fill(%L::uuid, array[101]), %L)', rls_test.ctx_id('report_a'), 'roads'),
  'invalid_selection', 'bulk assignment is limited to 100 reports'
);
select rls_test.check(
  (select count(*) = 1 from public.staff_export_reports(p_limit => 1)),
  'the export is row-limited'
);
reset role;

select rls_test.check(
  (select count(*) from private.security_audit_logs
   where event_type = 'role_changed' and actor_id = '00000000-0000-4000-8000-00000000000d'
     and metadata -> 'detail' ->> 'profile_id' = '00000000-0000-4000-8000-00000000000f') = 2,
  'every role change is audited with the acting admin'
);
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'reference_data_changed'
     and actor_id = '00000000-0000-4000-8000-00000000000d'
     and metadata -> 'detail' ->> 'table' in ('departments', 'categories') and metadata -> 'detail' ->> 'id' in ('lighting', 'street-lights')) = 2,
  'reference data changes are audited'
);
select rls_test.check(
  exists (select 1 from private.security_audit_logs where event_type = 'reports_bulk_assigned' and (metadata -> 'detail' ->> 'changed')::int = 2),
  'bulk assignments are audited'
);
select rls_test.check(
  (select count(*) from private.security_audit_logs where event_type = 'reports_exported') = 2,
  'report exports are audited'
);

select 'RLS tests passed' as result;
rollback;

-- Row Level Security tests for Balagh.
-- Run against a Supabase database (as the postgres user):
--   psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
-- Everything runs inside one transaction that is rolled back, so no data is left behind.
-- Any failed expectation raises an exception and aborts the run.

begin;

create schema rls_test;
grant usage on schema rls_test to anon, authenticated;

create table rls_test.ctx (key text primary key, id uuid not null);
grant select, insert on rls_test.ctx to anon, authenticated;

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

grant execute on all functions in schema rls_test to anon, authenticated;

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
reset role;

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
-- Admin
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);

select rls_test.check((select count(*) from public.reports) = 2, 'admin sees every report');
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
insert into public.categories (id, labels, icon) values ('graffiti', '{"fr":"Graffiti","ar":"كتابات حائطية","ary":"الكتيبة على الحيوط","en":"Graffiti"}', 'spray-can');
select rls_test.expect_error(
  $$insert into public.categories (id, labels, icon) values ('bad', '{"fr":"Incomplet"}', 'x')$$,
  'categories_labels_check', 'labels must exist in all four languages'
);
update public.profiles set role = 'agent', department_id = 'cleanliness' where id = '00000000-0000-4000-8000-00000000000b';
update public.profiles set role = 'citizen', department_id = null where id = '00000000-0000-4000-8000-00000000000b';
reset role;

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
reset role;

------------------------------------------------------------------------------
-- Abuse protection: 10 reports per account per 24 hours
------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
do $$
begin
  for i in 1..9 loop
    insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.anfa', 'other', 'Rate limit probe number ' || i, 33.59, -7.66);
  end loop;
end $$;
select rls_test.expect_error(
  $$insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng)
    values ('casablanca', 'casablanca.anfa', 'other', 'One report too many today', 33.59, -7.66)$$,
  'rate_limited', 'eleventh report within 24 hours is refused'
);
reset role;

select 'RLS tests passed' as result;
rollback;

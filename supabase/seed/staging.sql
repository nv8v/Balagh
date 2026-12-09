-- Fake data for the STAGING project only. Never run it on production and never copy production data
-- into staging. Run after the migrations and supabase/seed.sql, in ONE session (SQL editor or psql):
--
--   set app.environment = 'staging';
--   -- then paste or \i this file
--
-- Creates 20 fake citizens, one fake agent per department and one fake admin (all @example.test,
-- no password: they own data but cannot sign in), and 300 reports spread over the last 60 days with
-- realistic statuses. Every fake account has status emails switched off, so nothing is sent.
-- Testers sign up normally on staging and are promoted with public.admin_set_role or the SQL editor.
-- Re-running adds another 300 reports. Clean-up is at the end of this file.

do $$
begin
  if current_setting('app.environment', true) is distinct from 'staging' then
    raise exception 'staging_seed_refused: run "set app.environment = ''staging'';" in this session first';
  end if;
end $$;

-- Accounts --------------------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data)
select ('5eed0000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       format('citizen%s@example.test', lpad(n::text, 2, '0')),
       jsonb_build_object(
         'display_name', format('Test citizen %s', n),
         'preferred_locale', (array['fr', 'ar', 'ary', 'zgh', 'en', 'es', 'de'])[1 + n % 7]
       )
from generate_series(1, 20) as n
on conflict (id) do nothing;

insert into auth.users (id, email, raw_user_meta_data)
values ('5eed0000-0000-4000-8000-0000000000ad', 'staging.admin@example.test', '{"display_name":"Staging admin"}')
on conflict (id) do nothing;

insert into auth.users (id, email, raw_user_meta_data)
select md5('balagh-staging-agent-' || d.id)::uuid, format('agent.%s@example.test', d.id),
       jsonb_build_object('display_name', format('Test agent %s', d.id))
from public.departments d
where d.active
on conflict (id) do nothing;

update public.profiles set role = 'admin', department_id = null
where id = '5eed0000-0000-4000-8000-0000000000ad';

update public.profiles p set role = 'agent', department_id = d.id
from public.departments d
where d.active and p.id = md5('balagh-staging-agent-' || d.id)::uuid;

update public.profiles set email_notifications = false
where id::text like '5eed0000-%' or id in (select md5('balagh-staging-agent-' || id)::uuid from public.departments);

-- Reports -----------------------------------------------------------------------------------------

select set_config('request.jwt.claims', '', false);
select setseed(0.42);

insert into public.reports (city_id, arrondissement_id, category_id, description, lat, lng, reporter_id, created_at)
select 'casablanca',
       (select a.id from public.arrondissements a where a.city_id = 'casablanca' and n > 0 order by random() limit 1),
       (select c.id from public.categories c where c.active and n > 0 order by random() limit 1),
       format('[STAGING] Fake report %s, generated for testing. No real place or person.', n),
       round((33.53 + random() * 0.08)::numeric, 5),
       round((-7.66 + random() * 0.16)::numeric, 5),
       ('5eed0000-0000-4000-8000-' || lpad((1 + n % 20)::text, 12, '0'))::uuid,
       now() - make_interval(secs => (random() * 60 * 86400)::int)
from generate_series(1, 300) as n;

-- Statuses, applied through the real transition function as the fake admin.
select set_config('request.jwt.claims', '{"sub":"5eed0000-0000-4000-8000-0000000000ad","role":"authenticated","aal":"aal2"}', false);

do $$
declare
  report record;
  roll integer;
begin
  for report in
    select id from public.reports where reporter_id::text like '5eed0000-%' and status = 'submitted' order by created_at
  loop
    roll := floor(random() * 100);
    continue when roll < 25;
    if roll >= 90 then
      perform public.transition_report(report.id, 'rejected', null, 'Duplicate of another report (staging data).');
      continue;
    end if;
    perform public.transition_report(report.id, 'under_review');
    if roll >= 40 then perform public.transition_report(report.id, 'accepted', 'Work scheduled (staging data).'); end if;
    if roll >= 55 then perform public.transition_report(report.id, 'in_progress'); end if;
    if roll >= 70 then perform public.transition_report(report.id, 'resolved', 'Fixed (staging data).'); end if;
  end loop;
end $$;

select set_config('request.jwt.claims', '', false);

-- Clean-up (staging only), in one session:
--   set app.environment = 'staging';
--   delete from public.reports where reporter_id::text like '5eed0000-%';
--   delete from auth.users where email like '%@example.test';

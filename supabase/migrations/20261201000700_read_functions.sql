-- Read-only functions: the public map feed (no personal data) and staff statistics.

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
  select r.id, r.reference, r.category_id, r.status, r.arrondissement_id, r.lat, r.lng, r.created_at,
    (select i.storage_path from public.report_images i where i.report_id = r.id order by i.position, i.created_at limit 1)
  from public.reports r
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

-- Aggregates over the reports the caller may manage (all for admins, own department for agents).
create or replace function public.report_stats(p_from timestamptz default null, p_to timestamptz default null)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with scoped as (
    select * from public.reports r
    where public.can_manage_department(r.department_id)
      and (p_from is null or r.created_at >= p_from)
      and (p_to is null or r.created_at < p_to)
  )
  select jsonb_build_object(
    'total', (select count(*) from scoped),
    'by_status', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from scoped group by status) s), '{}'::jsonb),
    'by_category', coalesce((select jsonb_object_agg(category_id, n) from (select category_id, count(*) n from scoped group by category_id) s), '{}'::jsonb),
    'by_department', coalesce((select jsonb_object_agg(coalesce(department_id, 'unassigned'), n) from (select department_id, count(*) n from scoped group by department_id) s), '{}'::jsonb),
    'by_arrondissement', coalesce((select jsonb_object_agg(arrondissement_id, n) from (select arrondissement_id, count(*) n from scoped group by arrondissement_id) s), '{}'::jsonb),
    'by_day', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'count', n) order by day)
      from (select (created_at at time zone 'Africa/Casablanca')::date as day, count(*) n from scoped group by 1) s
    ), '[]'::jsonb)
  ) into result;

  return result;
end;
$$;

revoke all on function public.report_stats(timestamptz, timestamptz) from public;
grant execute on function public.report_stats(timestamptz, timestamptz) to authenticated;

-- Rate limit for the public contact form (Edge Function "contact").
-- Messages themselves are never stored in the database: they are emailed to the team inbox.
-- Only a salted SHA-256 of the sender's IP is kept, for at most two days.

create table if not exists private.contact_rate_limits (
  -- 'ip:<64 hex chars>' or 'all' for the site-wide daily cap.
  bucket text not null check (bucket = 'all' or bucket ~ '^ip:[0-9a-f]{64}$'),
  window_start timestamptz not null,
  hits integer not null default 0 check (hits >= 0),
  primary key (bucket, window_start)
);

create index if not exists contact_rate_limits_window_idx on private.contact_rate_limits (window_start);

alter table private.contact_rate_limits enable row level security;
revoke all on private.contact_rate_limits from public, anon, authenticated;

/*
 * Records one attempt and returns whether it may be sent: at most 3 per hour and 10 per day per
 * IP hash, and 200 per day for the whole site. Refused attempts still count, so a flood stays blocked.
 */
create or replace function public.contact_rate_limit_hit(p_ip_hash text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  ip_bucket text := 'ip:' || p_ip_hash;
  hour_start timestamptz := date_trunc('hour', now());
  day_start timestamptz := date_trunc('day', now());
  ip_hour integer;
  ip_day integer;
  site_day integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_ip_hash' using errcode = '22023';
  end if;

  delete from private.contact_rate_limits where window_start < now() - interval '2 days';

  insert into private.contact_rate_limits as c (bucket, window_start, hits) values (ip_bucket, hour_start, 1)
  on conflict (bucket, window_start) do update set hits = c.hits + 1
  returning hits into ip_hour;
  insert into private.contact_rate_limits as c (bucket, window_start, hits) values ('all', day_start, 1)
  on conflict (bucket, window_start) do update set hits = c.hits + 1
  returning hits into site_day;
  select coalesce(sum(hits), 0) into ip_day from private.contact_rate_limits
    where bucket = ip_bucket and window_start > now() - interval '24 hours';

  return ip_hour <= 3 and ip_day <= 10 and site_day <= 200;
end;
$$;

revoke all on function public.contact_rate_limit_hit(text) from public, anon, authenticated;
grant execute on function public.contact_rate_limit_hit(text) to service_role;

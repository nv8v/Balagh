-- Report photographs: metadata table plus a private Storage bucket.
-- Path convention: reports/{report_id}/{uuid}.{webp|jpg|png}

create table if not exists public.report_images (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg', 'image/png')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  width integer check (width between 1 and 10000),
  height integer check (height between 1 and 10000),
  position smallint not null default 0 check (position between 0 and 4),
  created_at timestamptz not null default now(),
  constraint report_images_path_matches_report check (
    storage_path ~ ('^reports/' || report_id::text || '/[0-9a-f-]{36}\.(webp|jpg|png)$')
  )
);

create index if not exists report_images_report_idx on public.report_images (report_id, position);

-- Returns the report id encoded in a storage path, or null for any other path.
create or replace function public.report_id_from_path(p_name text)
returns uuid
language sql immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^reports/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}\.(webp|jpg|png)$'
    then split_part(p_name, '/', 2)::uuid
  end;
$$;

-- Owner may attach photos only while the report is still submitted.
create or replace function public.can_attach_report_image(p_report_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports
    where id = p_report_id and reporter_id = auth.uid() and status = 'submitted'
  );
$$;

-- Photos are visible for public reports, to their owner and to the responsible staff.
create or replace function public.can_view_report_media(p_report_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports r
    where r.id = p_report_id
      and (
        (r.status <> 'rejected' and r.is_public)
        or (auth.uid() is not null and r.reporter_id = auth.uid())
        or public.can_manage_department(r.department_id)
      )
  );
$$;

revoke all on function public.can_attach_report_image(uuid), public.can_view_report_media(uuid) from public;
grant execute on function public.can_attach_report_image(uuid), public.can_view_report_media(uuid),
  public.report_id_from_path(text) to anon, authenticated;

create or replace function public.limit_report_images()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.report_images where report_id = new.report_id) >= 5 then
    raise exception 'too_many_images' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists report_images_limit on public.report_images;
create trigger report_images_limit before insert on public.report_images
  for each row execute function public.limit_report_images();

alter table public.report_images enable row level security;
revoke all on public.report_images from anon, authenticated;
grant select on public.report_images to anon, authenticated;
grant insert (report_id, storage_path, mime_type, size_bytes, width, height, position) on public.report_images to authenticated;

drop policy if exists "report_images: read visible" on public.report_images;
create policy "report_images: read visible" on public.report_images for select to anon, authenticated
  using (public.can_view_report_media(report_id));

drop policy if exists "report_images: owner attach" on public.report_images;
create policy "report_images: owner attach" on public.report_images for insert to authenticated
  with check (public.can_attach_report_image(report_id));

-- Storage bucket: private, 5 MB, images only. Reads go through signed URLs gated by the policy below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "report-images: owner upload" on storage.objects;
create policy "report-images: owner upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'report-images'
    and public.can_attach_report_image(public.report_id_from_path(name))
  );

drop policy if exists "report-images: read visible" on storage.objects;
create policy "report-images: read visible" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'report-images'
    and public.can_view_report_media(public.report_id_from_path(name))
  );

-- Foundation: extensions, enums and shared helpers.

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

do $$ begin
  create type public.report_status as enum ('submitted', 'under_review', 'accepted', 'in_progress', 'resolved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.app_role as enum ('citizen', 'agent', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.locale_code as enum ('fr', 'ar', 'ary', 'en');
exception when duplicate_object then null; end $$;

-- Every translatable label is a JSON object with a non-empty string for each
-- supported language. Adding a language means updating this list.
create or replace function public.labels_complete(labels jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(labels) = 'object'
    and labels ?& array['fr', 'ar', 'ary', 'en']
    and not exists (
      select 1 from jsonb_each(labels) as entry
      where jsonb_typeof(entry.value) <> 'string' or btrim(entry.value #>> '{}') = ''
    );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

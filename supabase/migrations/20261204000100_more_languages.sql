-- Interface languages: adds Standard Moroccan Amazigh (zgh, Tifinagh script), Spanish (es) and German (de).
-- Reference-data labels keep requiring fr, ar, ary and en (labels_complete); the app falls back for the
-- new languages until translated labels are added.

alter type public.locale_code add value if not exists 'zgh';
alter type public.locale_code add value if not exists 'es';
alter type public.locale_code add value if not exists 'de';

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  requested_locale text := new.raw_user_meta_data ->> 'preferred_locale';
begin
  insert into public.profiles (id, display_name, preferred_locale)
  values (
    new.id,
    left(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 80),
    case when requested_locale in ('fr', 'ar', 'ary', 'en', 'zgh', 'es', 'de') then requested_locale::public.locale_code else 'fr' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- =====================================================================
-- 004_consent.sql
-- SwasthyaDrishti: record each user's agreement to the privacy notice.
--   consent_version  which version of the notice the user agreed to
--   consented_at     when they agreed (set by the database, not the app)
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run.
-- =====================================================================

alter table public.profiles
  add column if not exists consent_version text;

alter table public.profiles
  add column if not exists consented_at timestamptz;

-- The agreement time is always stamped by the database. A client can
-- change consent_version, but can never set or edit the date directly.
create or replace function public.stamp_profile_consent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.consented_at := case
      when new.consent_version is null then null
      else now()
    end;
  elsif new.consent_version is distinct from old.consent_version then
    new.consented_at := case
      when new.consent_version is null then null
      else now()
    end;
  else
    new.consented_at := old.consented_at;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_stamp_consent on public.profiles;
create trigger profiles_stamp_consent
  before insert or update on public.profiles
  for each row execute function public.stamp_profile_consent();

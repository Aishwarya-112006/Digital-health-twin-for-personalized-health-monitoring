-- =====================================================================
-- 002_fix_profile_update_policy.sql
-- Fixes: saving a profile returned HTTP 500.
-- Cause: the update policy in 001 queried the profiles table from inside
-- its own policy, which PostgreSQL rejects as infinite recursion.
-- Fix: make the policy simple, and protect the `role` column with a
-- trigger instead. Safe to re-run.
-- =====================================================================

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Signed-in users can never change their own role. Changes made from the
-- SQL editor (where auth.uid() is null) are still allowed, so an admin
-- can be promoted there.
create or replace function public.keep_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_keep_role on public.profiles;
create trigger profiles_keep_role
  before update on public.profiles
  for each row execute function public.keep_profile_role();
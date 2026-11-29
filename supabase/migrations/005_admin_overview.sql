-- =====================================================================
-- 005_admin_overview.sql
-- SwasthyaDrishti: admin-only system overview.
-- Returns counts and model usage only. It never returns any person's
-- readings, profile details or email address.
--
-- The function checks the caller's role itself, so a normal user who
-- calls it directly gets an error. Hiding the screen is not the only
-- protection.
--
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run.
-- =====================================================================

create or replace function public.admin_overview()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_role text;
begin
  select p.role into caller_role
  from public.profiles p
  where p.id = (select auth.uid());

  if caller_role is distinct from 'admin' then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'generated_at', now(),
    'users_total', (select count(*) from auth.users),
    'users_last_7_days', (
      select count(*) from auth.users
      where created_at > now() - interval '7 days'
    ),
    'profiles_completed', (
      select count(*) from public.profiles where full_name is not null
    ),
    'consented_users', (
      select count(*) from public.profiles where consent_version is not null
    ),
    'measurements_total', (select count(*) from public.measurements),
    'measurements_last_7_days', (
      select count(*) from public.measurements
      where created_at > now() - interval '7 days'
    ),
    'assessments_total', (select count(*) from public.risk_estimates),
    'assessments_last_7_days', (
      select count(*) from public.risk_estimates
      where created_at > now() - interval '7 days'
    ),
    'model_usage', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'model_name', t.model_name,
            'model_version', t.model_version,
            'assessments', t.n
          )
          order by t.n desc
        ),
        '[]'::jsonb
      )
      from (
        select model_name, model_version, count(*) as n
        from public.risk_estimates
        group by model_name, model_version
      ) t
    )
  );
end;
$$;

-- Only signed-in users may call it (and the function rejects non-admins).
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- =====================================================================
-- 003_risk_estimates.sql
-- SwasthyaDrishti: history of machine-learning assessments per user.
-- Each row keeps the inputs, the model's output, the threshold used and
-- the model version, so results stay reproducible and comparable over
-- time. Rows are never edited, only added or deleted.
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run.
-- =====================================================================

create table if not exists public.risk_estimates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),

  -- Which model produced this result.
  model_name text not null,
  model_version text not null,

  -- The inputs that were sent to the model.
  age smallint not null check (age between 18 and 120),
  gender smallint not null check (gender in (1, 2)),   -- NHANES: 1 male, 2 female
  bmi numeric(4, 1) not null check (bmi between 10 and 80),
  systolic_bp numeric(5, 1) not null check (systolic_bp between 50 and 300),
  diastolic_bp numeric(5, 1) not null check (diastolic_bp between 20 and 200),
  total_cholesterol_mg_dl numeric(5, 1) not null
    check (total_cholesterol_mg_dl between 50 and 600),

  -- The model's output.
  model_score numeric(5, 4) not null check (model_score between 0 and 1),
  threshold numeric(4, 3) not null check (threshold between 0 and 1),
  prediction smallint not null check (prediction in (0, 1)),

  constraint risk_estimates_bp_order check (systolic_bp > diastolic_bp)
);

create index if not exists risk_estimates_user_time_idx
  on public.risk_estimates (user_id, created_at desc);

alter table public.risk_estimates enable row level security;

drop policy if exists "Users can view their own risk estimates" on public.risk_estimates;
create policy "Users can view their own risk estimates"
  on public.risk_estimates for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add their own risk estimates" on public.risk_estimates;
create policy "Users can add their own risk estimates"
  on public.risk_estimates for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own risk estimates" on public.risk_estimates;
create policy "Users can delete their own risk estimates"
  on public.risk_estimates for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Explicit access for signed-in users (newer Supabase projects do not
-- always expose new tables to the Data API by default). Row-level
-- security above still limits every user to their own rows.
grant select, insert, delete on table public.risk_estimates to authenticated;

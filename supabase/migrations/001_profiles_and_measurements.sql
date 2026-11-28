-- =====================================================================
-- 001_profiles_and_measurements.sql
-- SwasthyaDrishti: patient profiles + measurement history (digital twin)
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> Run.
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE / DROP IF EXISTS.
-- =====================================================================
-- ---------------------------------------------------------------------
-- 1. PROFILES (one row per user)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    full_name text,
    date_of_birth date,
    gender text check (
        gender in ('male', 'female', 'other', 'prefer_not_to_say')
    ),
    height_cm numeric(5, 1) check (
        height_cm between 50 and 250
    ),
    medical_history text,
    emergency_contact_name text,
    emergency_contact_phone text,
    role text not null default 'patient' check (role in ('patient', 'doctor', 'admin')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile" on public.profiles for
select to authenticated using (
        (
            select auth.uid()
        ) = id
    );
drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile" on public.profiles for
insert to authenticated with check (
        (
            select auth.uid()
        ) = id
        and role = 'patient'
    );
-- Users may edit their own profile but can never change their own role.
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles for
update to authenticated using (
        (
            select auth.uid()
        ) = id
    ) with check (
        (
            select auth.uid()
        ) = id
        and role = (
            select p.role
            from public.profiles p
            where p.id = (
                    select auth.uid()
                )
        )
    );
-- Keep updated_at current.
create or replace function public.set_updated_at() returns trigger language plpgsql
set search_path = '' as $$ begin new.updated_at = now();
return new;
end;
$$;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before
update on public.profiles for each row execute function public.set_updated_at();
-- Create an empty profile automatically whenever someone signs up.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer
set search_path = '' as $$ begin
insert into public.profiles (id)
values (new.id) on conflict (id) do nothing;
return new;
end;
$$;
revoke execute on function public.handle_new_user()
from public,
    anon,
    authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after
insert on auth.users for each row execute function public.handle_new_user();
-- Backfill: create profiles for accounts that already exist.
insert into public.profiles (id)
select id
from auth.users on conflict (id) do nothing;
-- ---------------------------------------------------------------------
-- 2. MEASUREMENTS (many rows per user: the twin's history)
-- Units are fixed: kg, mmHg, bpm, mg/dL. BMI is unitless.
-- Every row has a timestamp and a source.
-- ---------------------------------------------------------------------
create table if not exists public.measurements (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    measured_at timestamptz not null default now(),
    source text not null default 'manual' check (
        source in ('manual', 'lab_report', 'wearable', 'import')
    ),
    weight_kg numeric(5, 1) check (
        weight_kg between 2 and 500
    ),
    bmi numeric(4, 1) check (
        bmi between 10 and 80
    ),
    systolic_bp numeric(5, 1) check (
        systolic_bp between 50 and 300
    ),
    diastolic_bp numeric(5, 1) check (
        diastolic_bp between 20 and 200
    ),
    heart_rate numeric(5, 1) check (
        heart_rate between 20 and 250
    ),
    glucose_mg_dl numeric(5, 1) check (
        glucose_mg_dl between 20 and 800
    ),
    total_cholesterol_mg_dl numeric(5, 1) check (
        total_cholesterol_mg_dl between 50 and 600
    ),
    note text,
    created_at timestamptz not null default now(),
    -- At least one value must be present.
    constraint measurements_has_value check (
        num_nonnulls(
            weight_kg,
            bmi,
            systolic_bp,
            diastolic_bp,
            heart_rate,
            glucose_mg_dl,
            total_cholesterol_mg_dl
        ) >= 1
    ),
    -- Blood pressure is recorded as a pair, systolic above diastolic.
    constraint measurements_bp_pair check (
        (systolic_bp is null) = (diastolic_bp is null)
    ),
    constraint measurements_bp_order check (
        systolic_bp is null
        or systolic_bp > diastolic_bp
    )
);
create index if not exists measurements_user_time_idx on public.measurements (user_id, measured_at desc);
alter table public.measurements enable row level security;
drop policy if exists "Users can view their own measurements" on public.measurements;
create policy "Users can view their own measurements" on public.measurements for
select to authenticated using (
        (
            select auth.uid()
        ) = user_id
    );
drop policy if exists "Users can add their own measurements" on public.measurements;
create policy "Users can add their own measurements" on public.measurements for
insert to authenticated with check (
        (
            select auth.uid()
        ) = user_id
    );
drop policy if exists "Users can edit their own measurements" on public.measurements;
create policy "Users can edit their own measurements" on public.measurements for
update to authenticated using (
        (
            select auth.uid()
        ) = user_id
    ) with check (
        (
            select auth.uid()
        ) = user_id
    );
drop policy if exists "Users can delete their own measurements" on public.measurements;
create policy "Users can delete their own measurements" on public.measurements for delete to authenticated using (
    (
        select auth.uid()
    ) = user_id
);
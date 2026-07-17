-- Vouched — Supabase schema migration
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard/project/nbadfcwjnetgchwapuux/sql)

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- =====================================================================
-- users
-- =====================================================================
create table if not exists public.users (
  id             uuid primary key default gen_random_uuid(),
  display_name   text not null,
  account_type   text not null check (account_type in ('contributor', 'project')),
  bio            text,
  avatar_url     text,
  created_at     timestamptz not null default now()
);

-- =====================================================================
-- projects
-- =====================================================================
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null,
  owner_id    uuid not null references public.users(id) on delete cascade,
  website_url text,
  logo_url    text,
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- contributions
-- =====================================================================
create table if not exists public.contributions (
  id                   uuid primary key default gen_random_uuid(),
  contributor_id       uuid not null references public.users(id) on delete cascade,
  project_id           uuid not null references public.projects(id) on delete cascade,
  description          text not null,
  evidence_url         text not null,
  evidence_hash        text not null,
  status               text not null default 'pending'
                         check (status in ('pending', 'approved', 'rejected', 'issued')),
  tx_hash              text,
  credential_id_onchain integer,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- =====================================================================
-- Indexes for common query patterns
-- =====================================================================
create index if not exists idx_users_account_type on public.users(account_type);
create index if not exists idx_projects_owner_id on public.projects(owner_id);
create index if not exists idx_contributions_contributor_id on public.contributions(contributor_id);
create index if not exists idx_contributions_project_id on public.contributions(project_id);
create index if not exists idx_contributions_status on public.contributions(status);

-- =====================================================================
-- Row Level Security — service role bypasses all policies
-- (the backend uses the service role key so RLS is skipped)
-- =====================================================================
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.contributions enable row level security;

-- Allow full access via service role (used by our backend)
create policy "service_role_all_users" on public.users
  for all to service_role using (true) with check (true);

create policy "service_role_all_projects" on public.projects
  for all to service_role using (true) with check (true);

create policy "service_role_all_contributions" on public.contributions
  for all to service_role using (true) with check (true);

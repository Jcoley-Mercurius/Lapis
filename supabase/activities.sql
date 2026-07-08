-- ──────────────────────────────────────────────────────────────────────────
-- Lapis CRM — Activities Migration
-- Run in Supabase: SQL Editor → New query → paste → Run
-- ──────────────────────────────────────────────────────────────────────────

-- ── 1. Table ──────────────────────────────────────────────────────────────

create table if not exists public.activities (
  id         uuid        primary key default gen_random_uuid(),
  lead_id    uuid        not null references public.leads(id) on delete cascade,
  user_id    uuid        not null references auth.users(id) on delete cascade,

  -- 'status_change' | 'note' | 'call' | 'email' | 'meeting' | 'other'
  type       text        not null,
  body       text        not null,
  metadata   jsonb,

  created_at timestamptz not null default now()
);

comment on table public.activities
  is 'Per-lead event log: status changes, notes, outreach touches';

-- ── 2. Indexes ────────────────────────────────────────────────────────────

create index if not exists activities_lead_id_idx    on public.activities(lead_id);
create index if not exists activities_user_id_idx    on public.activities(user_id);
create index if not exists activities_created_at_idx on public.activities(created_at desc);

-- ── 3. Row Level Security ─────────────────────────────────────────────────

alter table public.activities enable row level security;

create policy "activities: owner full access"
  on public.activities
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

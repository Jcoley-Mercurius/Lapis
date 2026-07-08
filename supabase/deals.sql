-- ──────────────────────────────────────────────────────────────────────────
-- Lapis CRM — Deals Migration
-- Run in Supabase: SQL Editor → New query → paste → Run
-- ──────────────────────────────────────────────────────────────────────────

-- ── 1. Table ──────────────────────────────────────────────────────────────

create table if not exists public.deals (
  id                   uuid         primary key default gen_random_uuid(),
  user_id              uuid         not null references auth.users(id) on delete cascade,
  lead_id              uuid         references public.leads(id) on delete set null,

  title                text         not null,
  value                numeric(12,2),
  stage                text         not null default 'awareness'
    check (stage in (
      'awareness', 'interest', 'evaluation',
      'negotiation', 'closed_won', 'closed_lost'
    )),
  probability          integer      not null default 0
    check (probability between 0 and 100),
  expected_close_date  date,
  notes                text,

  created_at           timestamptz  not null default now(),
  updated_at           timestamptz  not null default now()
);

comment on table public.deals
  is 'Pipeline deals — each linked (optionally) to a lead';

-- ── 2. Indexes ────────────────────────────────────────────────────────────

create index if not exists deals_user_id_idx    on public.deals(user_id);
create index if not exists deals_lead_id_idx    on public.deals(lead_id);
create index if not exists deals_stage_idx      on public.deals(stage);
create index if not exists deals_created_at_idx on public.deals(created_at desc);

-- ── 3. Row Level Security ─────────────────────────────────────────────────

alter table public.deals enable row level security;

create policy "deals: owner full access"
  on public.deals
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── 4. Auto-update updated_at ──────────────────────────────────────────────

drop trigger if exists deals_updated_at on public.deals;
create trigger deals_updated_at
  before update on public.deals
  for each row execute function public.handle_updated_at();

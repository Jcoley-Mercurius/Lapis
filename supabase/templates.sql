-- ──────────────────────────────────────────────────────────────────────────
-- Lapis CRM — Templates Migration
-- Run in Supabase: SQL Editor → New query → paste → Run
-- ──────────────────────────────────────────────────────────────────────────

-- ── 1. Table ──────────────────────────────────────────────────────────────

create table if not exists public.templates (
  id          uuid         primary key default gen_random_uuid(),
  user_id     uuid         not null references auth.users(id) on delete cascade,

  title       text         not null,
  category    text         not null default 'cold_outreach'
    check (category in ('cold_outreach', 'follow_up', 'proposal', 'onboarding', 'other')),
  subject     text,
  body        text         not null,
  tags        text[]       not null default '{}',
  use_count   integer      not null default 0,

  created_at  timestamptz  not null default now(),
  updated_at  timestamptz  not null default now()
);

comment on table public.templates
  is 'Reusable email/message templates for outreach';

-- ── 2. Indexes ────────────────────────────────────────────────────────────

create index if not exists templates_user_id_idx   on public.templates(user_id);
create index if not exists templates_category_idx  on public.templates(category);
create index if not exists templates_created_at_idx on public.templates(created_at desc);

-- ── 3. Row Level Security ─────────────────────────────────────────────────

alter table public.templates enable row level security;

create policy "templates: owner full access"
  on public.templates
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── 4. Auto-update updated_at ──────────────────────────────────────────────
-- Reuses the same trigger function already created for leads.

drop trigger if exists templates_updated_at on public.templates;
create trigger templates_updated_at
  before update on public.templates
  for each row execute function public.handle_updated_at();

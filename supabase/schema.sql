-- ──────────────────────────────────────────────────────────────────────────
-- Lapis CRM — Supabase Schema
-- Run this in your Supabase project → SQL Editor → New query
-- ──────────────────────────────────────────────────────────────────────────

-- ── 1. leads ─────────────────────────────────────────────────────────────

create table if not exists public.leads (
  id                 uuid         primary key default gen_random_uuid(),
  user_id            uuid         not null references auth.users(id) on delete cascade,

  -- Core info
  business_name      text         not null,
  contact_name       text,
  email              text,
  phone              text,
  website            text,
  niche              text,          -- e.g. "Lawn & Landscaping", "Pool Service"
  location           text,          -- e.g. "Cape Coral, FL"

  -- Outreach tracking
  status             text         not null default 'new'
    check (status in (
      'new', 'contacted', 'responded',
      'meeting_scheduled', 'proposal_sent',
      'closed_won', 'closed_lost', 'nurture'
    )),
  channel            text         not null default 'email'
    check (channel in ('email', 'linkedin', 'phone', 'referral', 'other')),

  notes              text,
  last_contacted_at  timestamptz,

  -- Timestamps
  created_at         timestamptz  not null default now(),
  updated_at         timestamptz  not null default now()
);

comment on table public.leads is 'Freelance prospects and outreach targets';

-- ── 2. Indexes ────────────────────────────────────────────────────────────

create index if not exists leads_user_id_idx    on public.leads(user_id);
create index if not exists leads_status_idx     on public.leads(status);
create index if not exists leads_niche_idx      on public.leads(niche);
create index if not exists leads_created_at_idx on public.leads(created_at desc);

-- ── 3. Row Level Security ─────────────────────────────────────────────────

alter table public.leads enable row level security;

-- Users can only see, insert, update, and delete their own leads
create policy "leads: owner full access"
  on public.leads
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── 4. Auto-update updated_at ─────────────────────────────────────────────

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists leads_updated_at on public.leads;
create trigger leads_updated_at
  before update on public.leads
  for each row execute function public.handle_updated_at();

-- ── 5. activities (future — leave commented until needed) ─────────────────
-- create table if not exists public.activities (
--   id         uuid        primary key default gen_random_uuid(),
--   lead_id    uuid        not null references public.leads(id) on delete cascade,
--   user_id    uuid        not null references auth.users(id) on delete cascade,
--   type       text        not null,   -- 'note', 'email', 'call', 'meeting', etc.
--   body       text,
--   created_at timestamptz not null default now()
-- );

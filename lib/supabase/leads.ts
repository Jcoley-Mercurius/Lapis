import { supabase } from "@/lib/supabase/client";
import type { Lead, LeadInsert, LeadUpdate, LeadStatus } from "@/types";

// ── Fetch ─────────────────────────────────────────────────────────────────

export interface LeadFilters {
  status?: LeadStatus | "all";
  search?: string;
  niche?: string;
}

/** Fetch all leads for the current user, with optional filters */
export async function getLeads(filters: LeadFilters = {}): Promise<Lead[]> {
  let query = supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters.niche) {
    query = query.eq("niche", filters.niche);
  }

  if (filters.search) {
    const term = `%${filters.search}%`;
    query = query.or(
      `business_name.ilike.${term},contact_name.ilike.${term},email.ilike.${term},niche.ilike.${term}`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Lead[];
}

/** Fetch a single lead by id */
export async function getLead(id: string): Promise<Lead | null> {
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null; // not found
    throw error;
  }
  return data as Lead;
}

// ── Create ────────────────────────────────────────────────────────────────

export async function createLead(fields: LeadInsert): Promise<Lead> {
  // Resolve the authenticated user's ID and inject it into the insert.
  // The RLS policy requires auth.uid() = user_id on every insert, so omitting
  // user_id causes a policy violation even though the user is logged in.
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("You must be logged in to create a lead.");
  }

  const { data, error } = await supabase
    .from("leads")
    .insert({ ...fields, user_id: user.id })
    .select()
    .single();

  if (error) throw error;
  return data as Lead;
}

// ── Update ────────────────────────────────────────────────────────────────

export async function updateLead(id: string, fields: LeadUpdate): Promise<Lead> {
  const { data, error } = await supabase
    .from("leads")
    .update(fields)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data as Lead;
}

/** Shortcut: change just the status and set last_contacted_at */
export async function updateLeadStatus(id: string, status: LeadStatus): Promise<Lead> {
  const fields: LeadUpdate = {
    status,
    ...(status !== "new" ? { last_contacted_at: new Date().toISOString() } : {}),
  };
  return updateLead(id, fields);
}

// ── Delete ────────────────────────────────────────────────────────────────

export async function deleteLead(id: string): Promise<void> {
  const { error } = await supabase.from("leads").delete().eq("id", id);
  if (error) throw error;
}

// ── Warm leads (High Potential dashboard card) ────────────────────────────

const WARM_STATUSES: LeadStatus[] = [
  "contacted",
  "responded",
  "meeting_scheduled",
  "proposal_sent",
];

/**
 * Fetches the top `limit` warm leads ordered by most-recently-contacted.
 * "Warm" means status is one of: contacted, responded, meeting_scheduled, proposal_sent.
 * Leads that have never been contacted (last_contacted_at is null) are sorted last.
 */
export async function getWarmLeads(limit = 3): Promise<Lead[]> {
  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .in("status", WARM_STATUSES)
    .order("last_contacted_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as Lead[];
}

// ── Aggregates (for Dashboard) ────────────────────────────────────────────

export interface LeadStats {
  total: number;
  thisWeek: number;
  activeCount: number;   // contacted + responded + meeting_scheduled + proposal_sent
  wonThisMonth: number;
  /** Count per status — for Pipeline Health bars */
  byStatus: Partial<Record<LeadStatus, number>>;
  /** Count per niche — for Niche Snapshot card, sorted by count descending */
  byNiche: { niche: string; count: number }[];
}

export async function getLeadStats(): Promise<LeadStats> {
  const now = new Date();
  const weekAgo    = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  // Six queries fire in parallel — single round-trip cost.
  // wonDealsRes counts deals closed this month (source of truth once the
  // deals table exists).  If the table doesn't exist yet it resolves to 0
  // so the lead-based fallback kicks in automatically.
  const [allRes, weekRes, activeRes, wonLeadsRes, rowsRes, wonDealsRes] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }),
    supabase.from("leads").select("id", { count: "exact", head: true })
      .gte("created_at", weekAgo),
    supabase.from("leads").select("id", { count: "exact", head: true })
      .in("status", ["contacted", "responded", "meeting_scheduled", "proposal_sent"]),
    // Lead-based fallback: leads whose status flipped to closed_won this month
    supabase.from("leads").select("id", { count: "exact", head: true })
      .eq("status", "closed_won")
      .gte("updated_at", monthStart),
    // Fetch status + niche in one query; group both maps client-side
    supabase.from("leads").select("status, niche"),
    // Deal-based count: deals moved to closed_won this month (preferred)
    supabase.from("deals").select("id", { count: "exact", head: true })
      .eq("stage", "closed_won")
      .gte("updated_at", monthStart),
  ]);

  const byStatus: Partial<Record<LeadStatus, number>> = {};
  const nicheMap: Record<string, number> = {};

  for (const row of (rowsRes.data ?? [])) {
    const s = row.status as LeadStatus;
    byStatus[s] = (byStatus[s] ?? 0) + 1;
    if (row.niche) {
      nicheMap[row.niche] = (nicheMap[row.niche] ?? 0) + 1;
    }
  }

  const byNiche = Object.entries(nicheMap)
    .map(([niche, count]) => ({ niche, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Prefer the deals count when it's non-zero (deals table has been migrated).
  // Fall back to lead count so the stat isn't always 0 for existing users
  // who haven't created any deals yet.
  const dealWon = wonDealsRes.count ?? 0;
  const leadWon = wonLeadsRes.count ?? 0;
  const wonThisMonth = dealWon > 0 ? dealWon : leadWon;

  return {
    total:        allRes.count ?? 0,
    thisWeek:     weekRes.count ?? 0,
    activeCount:  activeRes.count ?? 0,
    wonThisMonth,
    byStatus,
    byNiche,
  };
}

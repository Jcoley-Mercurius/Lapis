import { supabase } from "@/lib/supabase/client";
import type { Deal, DealInsert, DealUpdate, PipelineStage } from "@/types";

// ── Extended type: deal joined with lead business name ────────────────────

export interface DealWithLead extends Deal {
  leads: { business_name: string; niche: string | null } | null;
}

// ── Fetch ─────────────────────────────────────────────────────────────────

/** Fetch all deals for the current user, joined with the lead name. */
export async function getDeals(): Promise<DealWithLead[]> {
  const { data, error } = await supabase
    .from("deals")
    .select("*, leads(business_name, niche)")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as DealWithLead[];
}

// ── Create ────────────────────────────────────────────────────────────────

export async function createDeal(fields: DealInsert): Promise<DealWithLead> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("You must be logged in to create a deal.");

  const { data, error } = await supabase
    .from("deals")
    .insert({ ...fields, user_id: user.id })
    .select("*, leads(business_name, niche)")
    .single();

  if (error) throw error;
  return data as DealWithLead;
}

// ── Update ────────────────────────────────────────────────────────────────

export async function updateDeal(id: string, fields: DealUpdate): Promise<DealWithLead> {
  const { data, error } = await supabase
    .from("deals")
    .update(fields)
    .eq("id", id)
    .select("*, leads(business_name, niche)")
    .single();

  if (error) throw error;
  return data as DealWithLead;
}

/** Move a deal to a new stage — shortcut for the kanban drag/drop. */
export async function updateDealStage(id: string, stage: PipelineStage): Promise<DealWithLead> {
  return updateDeal(id, { stage });
}

// ── Delete ────────────────────────────────────────────────────────────────

export async function deleteDeal(id: string): Promise<void> {
  const { error } = await supabase.from("deals").delete().eq("id", id);
  if (error) throw error;
}

// ── Pipeline stats ────────────────────────────────────────────────────────

export interface PipelineStats {
  totalDeals:   number;
  totalValue:   number;        // sum of all non-null values
  wonValue:     number;        // closed_won deals
  dealsByStage: Partial<Record<PipelineStage, number>>;
}

export async function getPipelineStats(): Promise<PipelineStats> {
  const { data, error } = await supabase
    .from("deals")
    .select("stage, value");

  if (error) throw error;
  const rows = (data ?? []) as { stage: PipelineStage; value: number | null }[];

  const dealsByStage: Partial<Record<PipelineStage, number>> = {};
  let totalValue = 0;
  let wonValue   = 0;

  for (const row of rows) {
    dealsByStage[row.stage] = (dealsByStage[row.stage] ?? 0) + 1;
    if (row.value) {
      totalValue += row.value;
      if (row.stage === "closed_won") wonValue += row.value;
    }
  }

  return { totalDeals: rows.length, totalValue, wonValue, dealsByStage };
}

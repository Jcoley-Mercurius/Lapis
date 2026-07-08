import { supabase } from "@/lib/supabase/client";
import type { LeadStatus } from "@/types";

// ── Types ──────────────────────────────────────────────────────────────────

export type ActivityType =
  | "status_change"
  | "note"
  | "template"
  | "call"
  | "email"
  | "meeting"
  | "other";

export interface Activity {
  id: string;
  lead_id: string;
  user_id: string;
  type: ActivityType;
  body: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

// ── Log an event ───────────────────────────────────────────────────────────

export async function logActivity(
  lead_id: string,
  type: ActivityType,
  body: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Not authenticated.");

  const { error } = await supabase.from("activities").insert({
    lead_id,
    user_id: user.id,
    type,
    body,
    metadata: metadata ?? null,
  });

  if (error) throw error;
}

// ── Fetch activities for a lead ────────────────────────────────────────────

/**
 * Returns activities for one lead, newest-first.
 * Silently returns [] if the activities table doesn't exist yet
 * (migration not yet applied) so the UI degrades gracefully.
 */
export async function getActivities(lead_id: string): Promise<Activity[]> {
  const { data, error } = await supabase
    .from("activities")
    .select("*")
    .eq("lead_id", lead_id)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    if (
      error.code === "42P01" ||
      error.message?.includes("activities")
    ) {
      return [];
    }
    throw error;
  }

  return (data ?? []) as Activity[];
}

// ── Recent activities across all leads (for Dashboard) ─────────────────────

/** Activity row joined with the parent lead's business name. */
export interface ActivityWithLead extends Activity {
  /** Populated via Supabase join — null only if lead was hard-deleted outside RLS */
  leads: { business_name: string } | null;
}

/**
 * Returns the most recent activities across all of the user's leads, newest-first.
 * Joins the `leads` table to surface the business name alongside each event.
 * Silently returns [] before the migration is applied.
 */
export async function getRecentActivities(
  limit = 5
): Promise<ActivityWithLead[]> {
  const { data, error } = await supabase
    .from("activities")
    .select("*, leads(business_name)")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    if (
      error.code === "42P01" ||
      error.message?.includes("activities")
    ) {
      return [];
    }
    throw error;
  }

  return (data ?? []) as ActivityWithLead[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

export function makeStatusChangeBody(from: LeadStatus, to: LeadStatus): string {
  const labels: Record<LeadStatus, string> = {
    new:               "New",
    contacted:         "Contacted",
    responded:         "Responded",
    meeting_scheduled: "Meeting Set",
    proposal_sent:     "Proposal Sent",
    closed_won:        "Won",
    closed_lost:       "Lost",
    nurture:           "Nurture",
  };
  return `Status changed from ${labels[from]} → ${labels[to]}`;
}

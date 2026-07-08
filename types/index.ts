// ── Lead / Outreach types ────────────────────────────────────────────────
export type LeadStatus =
  | "new"
  | "contacted"
  | "responded"
  | "meeting_scheduled"
  | "proposal_sent"
  | "closed_won"
  | "closed_lost"
  | "nurture";

export type OutreachChannel = "email" | "linkedin" | "phone" | "referral" | "other";

export interface Lead {
  id: string;
  user_id: string;
  business_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  niche: string | null;        // e.g. "Lawn & Landscaping", "Pool Service"
  location: string | null;
  status: LeadStatus;
  channel: OutreachChannel;
  notes: string | null;
  last_contacted_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Fields required to create a new lead.
 *  user_id is optional here — createLead() always resolves and injects it
 *  from the authenticated session so callers never have to supply it manually.
 */
export type LeadInsert = Omit<Lead, "id" | "user_id" | "created_at" | "updated_at"> & {
  user_id?: string;
};

/** Fields allowed in a partial update */
export type LeadUpdate = Partial<LeadInsert>;

// ── Pipeline types ───────────────────────────────────────────────────────
export type PipelineStage =
  | "awareness"
  | "interest"
  | "evaluation"
  | "negotiation"
  | "closed_won"
  | "closed_lost";

export interface Deal {
  id: string;
  user_id: string;
  lead_id: string | null;
  title: string;
  value: number | null;
  stage: PipelineStage;
  probability: number;
  expected_close_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type DealInsert = {
  lead_id:             string | null;
  title:               string;
  value:               number | null;
  stage:               PipelineStage;
  probability:         number;
  expected_close_date: string | null;
  notes:               string | null;
};

export type DealUpdate = Partial<DealInsert>;

// ── Template types ───────────────────────────────────────────────────────
export type TemplateCategory = "cold_outreach" | "follow_up" | "proposal" | "onboarding" | "other";

export interface Template {
  id: string;
  title: string;
  category: TemplateCategory;
  subject: string | null;
  body: string;
  tags: string[];
  use_count: number;
  created_at: string;
  updated_at: string;
  user_id: string;
}

// ── Auth types ───────────────────────────────────────────────────────────
export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

// ── Dashboard stat types ─────────────────────────────────────────────────
export interface DashboardStats {
  total_leads: number;
  active_leads: number;
  meetings_this_week: number;
  pipeline_value: number;
  response_rate: number;
  won_this_month: number;
}

import { supabase } from "@/lib/supabase/client";
import type { Template, TemplateCategory } from "@/types";

// ── Types ──────────────────────────────────────────────────────────────────

export type TemplateInsert = {
  title:    string;
  category: TemplateCategory;
  subject:  string | null;
  body:     string;
  tags:     string[];
};

export type TemplateUpdate = Partial<TemplateInsert>;

// ── Fetch ──────────────────────────────────────────────────────────────────

export async function getTemplates(): Promise<Template[]> {
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as Template[];
}

export async function getTemplate(id: string): Promise<Template | null> {
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null; // not found
    throw error;
  }
  return data as Template;
}

// ── Create ─────────────────────────────────────────────────────────────────

export async function createTemplate(fields: TemplateInsert): Promise<Template> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("You must be logged in to create a template.");

  const { data, error } = await supabase
    .from("templates")
    .insert({ ...fields, user_id: user.id, use_count: 0 })
    .select()
    .single();

  if (error) throw error;
  return data as Template;
}

// ── Update ─────────────────────────────────────────────────────────────────

export async function updateTemplate(id: string, fields: TemplateUpdate): Promise<Template> {
  const { data, error } = await supabase
    .from("templates")
    .update(fields)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data as Template;
}

// ── Delete ─────────────────────────────────────────────────────────────────

export async function deleteTemplate(id: string): Promise<void> {
  const { error } = await supabase.from("templates").delete().eq("id", id);
  if (error) throw error;
}

// ── Increment use count (called when user copies a template) ───────────────

export async function incrementUseCount(id: string): Promise<void> {
  // Use RPC-style increment to avoid read-modify-write race
  const { error } = await supabase.rpc("increment_template_use_count", { template_id: id });
  // If the RPC doesn't exist yet, fall back to a client-side increment
  if (error) {
    const tmpl = await getTemplate(id);
    if (tmpl) {
      await supabase
        .from("templates")
        .update({ use_count: tmpl.use_count + 1 })
        .eq("id", id);
    }
  }
}

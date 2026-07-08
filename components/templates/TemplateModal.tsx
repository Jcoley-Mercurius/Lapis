"use client";

import { useState, useEffect, useRef } from "react";
import { X, FileText, Plus, Loader2, Tag } from "lucide-react";
import type { Template, TemplateCategory } from "@/types";
import { createTemplate, updateTemplate } from "@/lib/supabase/templates";
import type { TemplateInsert } from "@/lib/supabase/templates";
import { inputCls } from "@/components/outreach/NicheCombobox";

// ── Constants ──────────────────────────────────────────────────────────────

export const CATEGORY_OPTIONS: { value: TemplateCategory; label: string }[] = [
  { value: "cold_outreach", label: "Cold Outreach" },
  { value: "follow_up",     label: "Follow-Up"     },
  { value: "proposal",      label: "Proposal"       },
  { value: "onboarding",    label: "Onboarding"     },
  { value: "other",         label: "Other"          },
];

export const CATEGORY_STYLES: Record<TemplateCategory, { pill: string; dot: string }> = {
  cold_outreach: { pill: "bg-indigo-500/15 text-indigo-300 border-indigo-600/25",   dot: "bg-indigo-400"  },
  follow_up:     { pill: "bg-cyan-500/15   text-cyan-300   border-cyan-600/25",     dot: "bg-cyan-400"    },
  proposal:      { pill: "bg-amber-500/15  text-amber-300  border-amber-600/25",    dot: "bg-amber-400"   },
  onboarding:    { pill: "bg-emerald-500/15 text-emerald-300 border-emerald-600/25",dot: "bg-emerald-400" },
  other:         { pill: "bg-stone-500/15  text-stone-300  border-stone-600/25",    dot: "bg-stone-400"   },
};

export const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  cold_outreach: "Cold Outreach",
  follow_up:     "Follow-Up",
  proposal:      "Proposal",
  onboarding:    "Onboarding",
  other:         "Other",
};

// ── Field wrapper ──────────────────────────────────────────────────────────

function Field({
  label, required, children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/70">
        {label}
        {required && <span className="text-amber-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

// ── Tag input ──────────────────────────────────────────────────────────────

function TagInput({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function addTag(raw: string) {
    const clean = raw.trim().toLowerCase().replace(/\s+/g, "-");
    if (!clean || tags.includes(clean)) { setInput(""); return; }
    onChange([...tags, clean]);
    setInput("");
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(input); }
    if (e.key === "Backspace" && input === "" && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  }

  return (
    <div
      className="min-h-[42px] flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-lg bg-[hsl(var(--muted))] border border-[hsl(var(--border))] cursor-text focus-within:ring-1 focus-within:ring-amber-500/40 focus-within:border-amber-500/40 transition-colors"
      onClick={() => inputRef.current?.focus()}
    >
      {tags.map((tag) => (
        <span
          key={tag}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-xs border border-indigo-600/25"
        >
          <Tag className="w-2.5 h-2.5 opacity-60" />
          {tag}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(tags.filter((t) => t !== tag)); }}
            className="ml-0.5 opacity-50 hover:opacity-100 transition-opacity"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        className="flex-1 min-w-[80px] bg-transparent outline-none text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]/40"
        placeholder={tags.length === 0 ? "Add tags… (Enter or comma to add)" : ""}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => { if (input.trim()) addTag(input); }}
      />
    </div>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────

interface TemplateModalProps {
  open: boolean;
  template?: Template | null;
  onClose: () => void;
  onSaved: (template: Template) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function TemplateModal({ open, template, onClose, onSaved }: TemplateModalProps) {
  const isEdit = Boolean(template);

  const empty: TemplateInsert = {
    title:    "",
    category: "cold_outreach",
    subject:  null,
    body:     "",
    tags:     [],
  };

  const [form, setForm]     = useState<TemplateInsert>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const titleRef            = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (template) {
      setForm({
        title:    template.title,
        category: template.category,
        subject:  template.subject,
        body:     template.body,
        tags:     template.tags ?? [],
      });
    } else {
      setForm(empty);
    }
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, open]);

  useEffect(() => {
    if (open) setTimeout(() => titleRef.current?.focus(), 60);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) { setError("Title is required."); return; }
    if (!form.body.trim())  { setError("Body is required."); return; }
    setSaving(true);
    setError(null);
    try {
      const saved = template
        ? await updateTemplate(template.id, form)
        : await createTemplate(form);
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl"
        style={{
          background:  "hsl(var(--card))",
          border:      "1px solid hsl(var(--border))",
          boxShadow:   "0 8px 40px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.05)",
        }}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-[hsl(var(--border))]"
          style={{ background: "hsl(var(--muted))" }}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
              <FileText className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[hsl(var(--foreground))]">
                {isEdit ? "Edit Template" : "New Template"}
              </h2>
              <p className="text-xs text-[hsl(var(--muted-foreground))]/60 mt-0.5">
                {isEdit ? "Update this template" : "Create a reusable outreach template"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">

          {/* Title + Category */}
          <div className="grid grid-cols-[1fr_auto] gap-4 items-start">
            <Field label="Template Name" required>
              <input
                ref={titleRef}
                className={inputCls}
                placeholder="e.g. SWFL Cold Outreach — Pool Service"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </Field>
            <Field label="Category">
              <select
                className={inputCls + " cursor-pointer"}
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as TemplateCategory }))}
              >
                {CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* Subject line */}
          <Field label="Subject Line">
            <input
              className={inputCls}
              placeholder="e.g. Quick idea for [Business Name]"
              value={form.subject ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value || null }))}
            />
          </Field>

          {/* Body */}
          <Field label="Message Body" required>
            <textarea
              className={inputCls + " resize-y min-h-[200px]"}
              placeholder={"Hi [Name],\n\nI noticed your business...\n\n[Your signature]"}
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
            />
            <p className="text-[11px] text-[hsl(var(--muted-foreground))]/45 mt-1">
              Use <code className="text-indigo-400">[Name]</code>, <code className="text-indigo-400">[Business Name]</code>, etc. as placeholders.
            </p>
          </Field>

          {/* Tags */}
          <Field label="Tags">
            <TagInput
              tags={form.tags}
              onChange={(tags) => setForm((f) => ({ ...f, tags }))}
            />
          </Field>

          {/* Error */}
          {error && (
            <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-600/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between pt-1 border-t border-[hsl(var(--border))]">
            <p className="text-[11px] text-[hsl(var(--muted-foreground))]/40">
              {isEdit ? "Changes save immediately." : "Template saved to your account."}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-white/[0.04] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-all disabled:opacity-60"
                style={{
                  background: saving
                    ? "rgba(99,102,241,0.35)"
                    : "linear-gradient(135deg, #6366f1, #4f46e5)",
                  color:     "#fff",
                  boxShadow: saving ? "none" : "0 2px 12px rgba(99,102,241,0.35)",
                }}
              >
                {saving
                  ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</>
                  : <><Plus className="w-3.5 h-3.5" /> {isEdit ? "Save Changes" : "Create Template"}</>
                }
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { X, DollarSign, Loader2, Plus, Calendar } from "lucide-react";
import type { Deal, DealInsert, PipelineStage } from "@/types";
import type { Lead } from "@/types";
import { createDeal, updateDeal } from "@/lib/supabase/deals";
import type { DealWithLead } from "@/lib/supabase/deals";
import { getLeads } from "@/lib/supabase/leads";
import { inputCls } from "@/components/outreach/NicheCombobox";

// ── Stage options ──────────────────────────────────────────────────────────

export const STAGE_CONFIG: Record<
  PipelineStage,
  { label: string; pill: string; dot: string; probability: number }
> = {
  awareness:    { label: "Awareness",    pill: "bg-slate-500/15  text-slate-300  border-slate-600/25",   dot: "bg-slate-400",   probability: 10  },
  interest:     { label: "Interest",     pill: "bg-indigo-500/15 text-indigo-300 border-indigo-600/25",  dot: "bg-indigo-400",  probability: 25  },
  evaluation:   { label: "Evaluation",   pill: "bg-cyan-500/15   text-cyan-300   border-cyan-600/25",    dot: "bg-cyan-400",    probability: 50  },
  negotiation:  { label: "Negotiation",  pill: "bg-amber-500/15  text-amber-300  border-amber-600/25",   dot: "bg-amber-400",   probability: 75  },
  closed_won:   { label: "Closed Won",   pill: "bg-emerald-500/15 text-emerald-300 border-emerald-600/25",dot: "bg-emerald-400", probability: 100 },
  closed_lost:  { label: "Closed Lost",  pill: "bg-rose-500/15   text-rose-300   border-rose-600/25",    dot: "bg-rose-400",    probability: 0   },
};

export const STAGE_ORDER: PipelineStage[] = [
  "awareness", "interest", "evaluation", "negotiation", "closed_won", "closed_lost",
];

// ── Field wrapper ──────────────────────────────────────────────────────────

function Field({
  label,
  required,
  children,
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

// ── Props ──────────────────────────────────────────────────────────────────

interface DealModalProps {
  open: boolean;
  /** If provided, the modal is in edit mode */
  deal?: DealWithLead | null;
  /** Pre-select a lead when opening from Lead Detail Panel */
  initialLeadId?: string | null;
  /** Initial stage when opened from a column's + button */
  initialStage?: PipelineStage;
  onClose: () => void;
  onSaved: (deal: DealWithLead) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function DealModal({
  open,
  deal,
  initialLeadId,
  initialStage,
  onClose,
  onSaved,
}: DealModalProps) {
  const isEdit = Boolean(deal);

  const empty: DealInsert = {
    lead_id:             initialLeadId ?? null,
    title:               "",
    value:               null,
    stage:               initialStage ?? "awareness",
    probability:         STAGE_CONFIG[initialStage ?? "awareness"].probability,
    expected_close_date: null,
    notes:               null,
  };

  const [form, setForm]       = useState<DealInsert>(empty);
  const [valueStr, setValueStr] = useState("");   // raw input string for the value field
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [leads, setLeads]     = useState<Lead[]>([]);
  const titleRef              = useRef<HTMLInputElement>(null);

  // Populate form on open/change
  useEffect(() => {
    if (deal) {
      setForm({
        lead_id:             deal.lead_id,
        title:               deal.title,
        value:               deal.value,
        stage:               deal.stage,
        probability:         deal.probability,
        expected_close_date: deal.expected_close_date,
        notes:               deal.notes,
      });
      setValueStr(deal.value != null ? String(deal.value) : "");
    } else {
      const s = initialStage ?? "awareness";
      setForm({
        ...empty,
        lead_id:     initialLeadId ?? null,
        stage:       s,
        probability: STAGE_CONFIG[s].probability,
      });
      setValueStr("");
    }
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deal, open]);

  // Load leads for the picker
  useEffect(() => {
    if (!open) return;
    getLeads().then(setLeads).catch(() => {});
  }, [open]);

  useEffect(() => {
    if (open) setTimeout(() => titleRef.current?.focus(), 60);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  // When stage changes, suggest default probability (user can override)
  function handleStageChange(stage: PipelineStage) {
    setForm((f) => ({
      ...f,
      stage,
      probability: STAGE_CONFIG[stage].probability,
    }));
  }

  // Parse value from string input
  function handleValueChange(raw: string) {
    setValueStr(raw);
    const n = parseFloat(raw.replace(/[^0-9.]/g, ""));
    setForm((f) => ({ ...f, value: isNaN(n) ? null : n }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) { setError("Deal title is required."); return; }
    setSaving(true);
    setError(null);
    try {
      const saved = deal
        ? await updateDeal(deal.id, form)
        : await createDeal(form);
      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  // Sorted leads for select — leads with a name first
  const sortedLeads = useMemo(
    () => [...leads].sort((a, b) => a.business_name.localeCompare(b.business_name)),
    [leads]
  );

  if (!open) return null;

  const stageConf = STAGE_CONFIG[form.stage];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl"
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
            <div
              className="p-2 rounded-lg"
              style={{
                background: "rgba(99,102,241,0.12)",
                border:     "1px solid rgba(99,102,241,0.22)",
              }}
            >
              <DollarSign className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[hsl(var(--foreground))]">
                {isEdit ? "Edit Deal" : "New Deal"}
              </h2>
              <p className="text-xs text-[hsl(var(--muted-foreground))]/60 mt-0.5">
                {isEdit ? "Update deal details" : "Add a deal to your pipeline"}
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

          {/* Title */}
          <Field label="Deal Title" required>
            <input
              ref={titleRef}
              className={inputCls}
              placeholder="e.g. Green Leaf — Starter Website"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>

          {/* Lead + Stage */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Associated Lead">
              <select
                className={inputCls + " cursor-pointer"}
                value={form.lead_id ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, lead_id: e.target.value || null }))}
              >
                <option value="">No lead linked</option>
                {sortedLeads.map((l) => (
                  <option key={l.id} value={l.id}>{l.business_name}</option>
                ))}
              </select>
            </Field>
            <Field label="Stage">
              <select
                className={inputCls + " cursor-pointer"}
                value={form.stage}
                onChange={(e) => handleStageChange(e.target.value as PipelineStage)}
              >
                {STAGE_ORDER.map((s) => (
                  <option key={s} value={s}>{STAGE_CONFIG[s].label}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* Value + Probability */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Deal Value ($)">
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]/40" />
                <input
                  className={inputCls + " pl-8"}
                  placeholder="0.00"
                  value={valueStr}
                  onChange={(e) => handleValueChange(e.target.value)}
                  inputMode="decimal"
                />
              </div>
            </Field>
            <Field label={`Probability (${form.probability}%)`}>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={form.probability}
                onChange={(e) => setForm((f) => ({ ...f, probability: Number(e.target.value) }))}
                className="w-full mt-2 accent-indigo-500"
              />
              <div className="flex justify-between text-[10px] text-[hsl(var(--muted-foreground))]/40 mt-0.5">
                <span>0%</span>
                <span
                  className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full border ${stageConf.pill}`}
                >
                  {stageConf.label}
                </span>
                <span>100%</span>
              </div>
            </Field>
          </div>

          {/* Expected close date */}
          <Field label="Expected Close Date">
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]/40" />
              <input
                type="date"
                className={inputCls + " pl-8 cursor-pointer"}
                value={form.expected_close_date ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, expected_close_date: e.target.value || null }))}
              />
            </div>
          </Field>

          {/* Notes */}
          <Field label="Notes">
            <textarea
              className={inputCls + " resize-none"}
              rows={3}
              placeholder="Key details, blockers, next steps…"
              value={form.notes ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value || null }))}
            />
          </Field>

          {/* Error */}
          {error && (
            <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-600/30 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-1 border-t border-[hsl(var(--border))]">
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
                boxShadow: saving ? "none" : "0 2px 12px rgba(99,102,241,0.30)",
              }}
            >
              {saving
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</>
                : <><Plus className="w-3.5 h-3.5" /> {isEdit ? "Save Changes" : "Create Deal"}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

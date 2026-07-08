"use client";

import { useState, useEffect, useRef } from "react";
import { X, Building2, User, Mail, Phone, Globe, MapPin, Radio } from "lucide-react";
import type { LeadInsert, LeadStatus, OutreachChannel } from "@/types";
import { createLead, updateLead } from "@/lib/supabase/leads";
import type { Lead } from "@/types";
import { NicheCombobox, inputCls } from "@/components/outreach/NicheCombobox";

// ── Constants ──────────────────────────────────────────────────────────────

const CHANNEL_OPTIONS: { value: OutreachChannel; label: string }[] = [
  { value: "email",    label: "Email"    },
  { value: "linkedin", label: "LinkedIn" },
  { value: "phone",    label: "Phone"    },
  { value: "referral", label: "Referral" },
  { value: "other",    label: "Other"    },
];

const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: "new",               label: "New"          },
  { value: "contacted",         label: "Contacted"    },
  { value: "responded",         label: "Responded"    },
  { value: "meeting_scheduled", label: "Meeting Set"  },
  { value: "proposal_sent",     label: "Proposal Sent"},
  { value: "nurture",           label: "Nurture"      },
  { value: "closed_won",        label: "Won"          },
  { value: "closed_lost",       label: "Lost"         },
];

// ── Field wrapper ──────────────────────────────────────────────────────────

function Field({
  label, icon: Icon, required, children,
}: {
  label: string;
  icon?: React.ElementType;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/70">
        {Icon && <Icon className="w-3 h-3" />}
        {label}
        {required && <span className="text-amber-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────

interface AddLeadModalProps {
  open: boolean;
  lead?: Lead | null;
  /** Niches already in the user's leads — merged into the combobox list */
  knownNiches?: string[];
  onClose: () => void;
  onSaved: (lead: Lead) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function AddLeadModal({
  open, lead, knownNiches = [], onClose, onSaved,
}: AddLeadModalProps) {
  const isEdit = Boolean(lead);

  const empty: LeadInsert = {
    business_name:     "",
    contact_name:      null,
    email:             null,
    phone:             null,
    website:           null,
    niche:             null,
    location:          null,
    status:            "new",
    channel:           "email",
    notes:             null,
    last_contacted_at: null,
  };

  const [form, setForm]     = useState<LeadInsert>(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const firstInputRef       = useRef<HTMLInputElement>(null);

  // Populate form when editing
  useEffect(() => {
    if (lead) {
      const { id: _id, user_id: _uid, created_at: _c, updated_at: _u, ...rest } = lead;
      setForm(rest as LeadInsert);
    } else {
      setForm(empty);
    }
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead, open]);

  // Focus first input on open
  useEffect(() => {
    if (open) setTimeout(() => firstInputRef.current?.focus(), 60);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  function set<K extends keyof LeadInsert>(key: K, value: LeadInsert[K]) {
    setForm((f) => ({ ...f, [key]: value || null }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.business_name.trim()) {
      setError("Business name is required.");
      return;
    }
    if (!form.niche?.trim()) {
      setError("Niche is required — pick one or create a new one.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let saved: Lead;
      if (isEdit && lead) {
        saved = await updateLead(lead.id, form);
      } else {
        saved = await createLead(form);
      }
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
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl"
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
          <div>
            <h2 className="font-display text-[17px] font-semibold text-[hsl(var(--foreground))]">
              {isEdit ? "Edit Lead" : "Add New Lead"}
            </h2>
            <p className="text-xs text-[hsl(var(--muted-foreground))]/70 mt-0.5">
              {isEdit ? "Update lead information" : "Add a prospect to your outreach log"}
            </p>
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

          {/* Business name */}
          <Field label="Business Name" icon={Building2} required>
            <input
              ref={firstInputRef}
              className={inputCls}
              placeholder="e.g. Green Leaf Landscaping"
              value={form.business_name}
              onChange={(e) => setForm((f) => ({ ...f, business_name: e.target.value }))}
            />
          </Field>

          {/* Niche (required) + Channel */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Niche" required>
              <NicheCombobox
                value={form.niche ?? null}
                onChange={(v) => set("niche", v || null)}
                knownNiches={knownNiches}
                placeholder="Select or create…"
              />
            </Field>
            <Field label="Channel" icon={Radio}>
              <select
                className={inputCls + " cursor-pointer"}
                value={form.channel}
                onChange={(e) => set("channel", e.target.value as OutreachChannel)}
              >
                {CHANNEL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* Contact name + Status */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Contact Name" icon={User}>
              <input
                className={inputCls}
                placeholder="First Last"
                value={form.contact_name ?? ""}
                onChange={(e) => set("contact_name", e.target.value)}
              />
            </Field>
            <Field label="Status">
              <select
                className={inputCls + " cursor-pointer"}
                value={form.status}
                onChange={(e) => set("status", e.target.value as LeadStatus)}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </Field>
          </div>

          {/* Email + Phone */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Email" icon={Mail}>
              <input
                className={inputCls}
                type="email"
                placeholder="hello@business.com"
                value={form.email ?? ""}
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field label="Phone" icon={Phone}>
              <input
                className={inputCls}
                type="tel"
                placeholder="(239) 555-0100"
                value={form.phone ?? ""}
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
          </div>

          {/* Website + Location */}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Website" icon={Globe}>
              <input
                className={inputCls}
                placeholder="www.business.com"
                value={form.website ?? ""}
                onChange={(e) => set("website", e.target.value)}
              />
            </Field>
            <Field label="Location" icon={MapPin}>
              <input
                className={inputCls}
                placeholder="Cape Coral, FL"
                value={form.location ?? ""}
                onChange={(e) => set("location", e.target.value)}
              />
            </Field>
          </div>

          {/* Notes */}
          <Field label="Notes">
            <textarea
              className={inputCls + " resize-none"}
              rows={3}
              placeholder="Context, talking points, or follow-up reminders…"
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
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
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
              style={{
                background: saving ? "rgba(245,158,11,0.35)" : "linear-gradient(135deg, #f59e0b, #b45309)",
                color:      "#0d0906",
                boxShadow:  saving ? "none" : "0 2px 12px rgba(245,158,11,0.30)",
              }}
            >
              {saving ? "Saving…" : isEdit ? "Save Changes" : "Add Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

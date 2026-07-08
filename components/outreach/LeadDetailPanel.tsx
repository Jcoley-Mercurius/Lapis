"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  X, Pencil, Trash2, ExternalLink, Mail, Phone, Globe,
  MapPin, Tag, Radio, User, Building2, Save, Loader2,
  ChevronDown, Check, Clock, ArrowRight, Zap, GitMerge,
} from "lucide-react";
import { toast } from "sonner";
import type { Lead, LeadStatus, OutreachChannel } from "@/types";
import type { Template } from "@/types";
import { updateLead, deleteLead, updateLeadStatus } from "@/lib/supabase/leads";
import { getTemplates } from "@/lib/supabase/templates";
import {
  STATUS_STYLES, STATUS_LABELS, ALL_STATUSES,
  CHANNEL_LABELS, CHANNEL_STYLES,
} from "@/lib/constants/leads";
import { NicheCombobox } from "@/components/outreach/NicheCombobox";
import { inputCls } from "@/components/outreach/NicheCombobox";
import {
  logActivity, getActivities, makeStatusChangeBody,
} from "@/lib/supabase/activities";
import type { Activity } from "@/lib/supabase/activities";
import { UseTemplateModal } from "@/components/templates/UseTemplateModal";
import { DealModal } from "@/components/pipeline/DealModal";
import type { DealWithLead } from "@/lib/supabase/deals";

// ── Relative time ──────────────────────────────────────────────────────────

function relativeTime(iso: string | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// ── Section header ─────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/45 mb-1.5">
      {children}
    </p>
  );
}

// ── Inline field ───────────────────────────────────────────────────────────

function PanelField({
  label, icon: Icon, children,
}: {
  label: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/45 mb-1">
        {Icon && <Icon className="w-3 h-3" />}
        {label}
      </label>
      {children}
    </div>
  );
}

// ── Status picker inside panel ─────────────────────────────────────────────

function PanelStatusPicker({
  status,
  onChange,
  saving,
}: {
  status: LeadStatus;
  onChange: (s: LeadStatus) => void;
  saving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const s = STATUS_STYLES[status];
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={saving}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border transition-all hover:opacity-90 w-full ${s.pill}`}
      >
        {saving
          ? <Loader2 className="w-3 h-3 animate-spin" />
          : <span className={`w-2 h-2 rounded-full shrink-0 ${s.dot}`} />}
        {STATUS_LABELS[status]}
        <ChevronDown className="w-3 h-3 opacity-60 ml-auto" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 top-full mt-1 z-20 rounded-xl overflow-hidden py-1 w-full min-w-[180px]"
            style={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              boxShadow: "0 8px 30px rgba(0,0,0,0.55)",
            }}
          >
            {ALL_STATUSES.map((st) => {
              const style = STATUS_STYLES[st];
              return (
                <button
                  key={st}
                  onClick={() => { onChange(st); setOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-white/[0.05] transition-colors text-left"
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                  <span className={st === status ? "text-[hsl(var(--foreground))] font-semibold" : "text-[hsl(var(--muted-foreground))]"}>
                    {STATUS_LABELS[st]}
                  </span>
                  {st === status && <Check className="w-3 h-3 text-amber-500 ml-auto" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Channel picker ─────────────────────────────────────────────────────────

const CHANNEL_OPTIONS: { value: OutreachChannel; label: string }[] = [
  { value: "email",    label: "Email"    },
  { value: "linkedin", label: "LinkedIn" },
  { value: "phone",    label: "Phone"    },
  { value: "referral", label: "Referral" },
  { value: "other",    label: "Other"    },
];

// ── Props ──────────────────────────────────────────────────────────────────

export interface LeadDetailPanelProps {
  lead: Lead | null;
  /** All niche strings known in the current leads dataset — passed to combobox */
  knownNiches: string[];
  onClose: () => void;
  onUpdated: (lead: Lead) => void;
  /** Called after a confirmed delete (or undo timeout). id always provided; lead provided for undo. */
  onDeleted: (id: string) => void;
  /** Called when an undo restores a previously deleted lead */
  onRestored: (lead: Lead) => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function LeadDetailPanel({
  lead,
  knownNiches,
  onClose,
  onUpdated,
  onDeleted,
  onRestored,
}: LeadDetailPanelProps) {
  // Track which lead we actually loaded into local state
  const loadedIdRef = useRef<string | null>(null);

  // ── Local draft state ──────────────────────────────────────────────────

  const [notes, setNotes]       = useState("");
  const [niche, setNiche]       = useState<string | null>(null);
  const [status, setStatus]     = useState<LeadStatus>("new");
  const [channel, setChannel]   = useState<OutreachChannel>("email");
  const [contactName, setContactName] = useState("");
  const [email, setEmail]       = useState("");
  const [phone, setPhone]       = useState("");
  const [website, setWebsite]   = useState("");
  const [location, setLocation] = useState("");

  // Saving state per-section
  const [savingStatus, setSavingStatus]   = useState(false);
  const [savingFields, setSavingFields]   = useState(false);
  const [savingNotes, setSavingNotes]     = useState(false);
  const [fieldError, setFieldError]       = useState<string | null>(null);

  // Activity timeline
  const [activities, setActivities]           = useState<Activity[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);

  // Use Template modal
  const [useTemplateOpen, setUseTemplateOpen] = useState(false);
  const [templates, setTemplates]             = useState<Template[]>([]);
  const [pickedTemplate, setPickedTemplate]   = useState<Template | null>(null);
  const [templatesLoading, setTemplatesLoading] = useState(false);

  // Add Deal modal
  const [dealModalOpen, setDealModalOpen] = useState(false);

  // ── Sync when lead changes ───────────────────────────────────────────────

  useEffect(() => {
    if (!lead) {
      setActivities([]);
      return;
    }
    if (lead.id === loadedIdRef.current) return; // same lead, don't clobber edits
    loadedIdRef.current = lead.id;

    setNotes(lead.notes ?? "");
    setNiche(lead.niche ?? null);
    setStatus(lead.status);
    setChannel(lead.channel);
    setContactName(lead.contact_name ?? "");
    setEmail(lead.email ?? "");
    setPhone(lead.phone ?? "");
    setWebsite(lead.website ?? "");
    setLocation(lead.location ?? "");
    setFieldError(null);
  }, [lead]);

  // ── Fetch activity timeline ───────────────────────────────────────────────

  useEffect(() => {
    if (!lead) return;
    setActivitiesLoading(true);
    getActivities(lead.id)
      .then(setActivities)
      .catch(() => { /* fail silently before migration is applied */ })
      .finally(() => setActivitiesLoading(false));
  }, [lead?.id]); // re-fetch only when the lead id changes, not on every field update

  // ── Keyboard dismiss ─────────────────────────────────────────────────────

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't close the panel if the Use Template modal is open
    if (e.key === "Escape" && !useTemplateOpen) onClose();
  }, [onClose, useTemplateOpen]);

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // ── Open "Use Template" flow ─────────────────────────────────────────────

  async function openUseTemplate() {
    // Fetch templates lazily — only on first open
    if (templates.length === 0 && !templatesLoading) {
      setTemplatesLoading(true);
      try {
        const data = await getTemplates();
        setTemplates(data);
        if (data.length === 0) {
          toast("No templates yet", {
            description: "Create a template on the Templates page first.",
          });
          return;
        }
        // Default to the first template; user can switch inside the modal
        setPickedTemplate(data[0] ?? null);
      } catch {
        toast.error("Couldn't load templates.");
        return;
      } finally {
        setTemplatesLoading(false);
      }
    } else if (templates.length > 0 && !pickedTemplate) {
      setPickedTemplate(templates[0] ?? null);
    }
    setUseTemplateOpen(true);
  }

  // ── Handlers ────────────────────────────────────────────────────────────

  async function handleStatusChange(newStatus: LeadStatus) {
    if (!lead) return;
    const prevStatus = status; // capture before async update
    setSavingStatus(true);
    try {
      const updated = await updateLeadStatus(lead.id, newStatus);
      setStatus(updated.status);
      onUpdated(updated);

      // Log the status change — fire-and-forget, then refresh timeline
      const body = makeStatusChangeBody(prevStatus, newStatus);
      logActivity(lead.id, "status_change", body, {
        from: prevStatus,
        to: newStatus,
      })
        .then(() => getActivities(lead.id).then(setActivities))
        .catch(() => { /* activity logging is non-critical */ });

    } catch {
      toast.error("Couldn't update status — please try again.");
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleSaveFields() {
    if (!lead) return;
    if (!niche?.trim()) {
      setFieldError("Niche is required.");
      return;
    }
    setSavingFields(true);
    setFieldError(null);
    try {
      const updated = await updateLead(lead.id, {
        niche:        niche.trim(),
        channel,
        contact_name: contactName.trim() || null,
        email:        email.trim() || null,
        phone:        phone.trim() || null,
        website:      website.trim() || null,
        location:     location.trim() || null,
      });
      onUpdated(updated);
      loadedIdRef.current = null; // allow re-sync on next open
      toast.success("Details saved.");
    } catch {
      toast.error("Couldn't save details — please try again.");
    } finally {
      setSavingFields(false);
    }
  }

  async function handleSaveNotes() {
    if (!lead) return;
    setSavingNotes(true);
    try {
      const updated = await updateLead(lead.id, { notes: notes.trim() || null });
      onUpdated(updated);
      toast.success("Notes saved.");

      // Log the note save as an activity — fire-and-forget, then refresh timeline
      logActivity(lead.id, "note", "Notes updated")
        .then(() => getActivities(lead.id).then(setActivities))
        .catch(() => { /* activity logging is non-critical */ });

    } catch {
      toast.error("Couldn't save notes — please try again.");
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleDelete() {
    if (!lead) return;
    const snapshot = { ...lead }; // capture for undo
    let didUndo = false;

    // Optimistically close & remove from list immediately
    onDeleted(lead.id);
    onClose();

    const toastId = toast("Lead deleted", {
      description: snapshot.business_name,
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          didUndo = true;
          onRestored(snapshot);
          toast.success(`${snapshot.business_name} restored.`, { id: toastId });
        },
      },
      onAutoClose: () => { if (!didUndo) commitDelete(); },
      onDismiss:   () => { if (!didUndo) commitDelete(); },
    });

    async function commitDelete() {
      try {
        await deleteLead(snapshot.id);
      } catch {
        // Delete failed after undo window — restore and show error
        onRestored(snapshot);
        toast.error(`Couldn't delete ${snapshot.business_name}. It's been restored.`);
      }
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  const isVisible = Boolean(lead);

  return (
    <>
      {/* ── Backdrop ──────────────────────────────────────────────────────── */}
      <div
        className="fixed inset-0 z-30 transition-opacity duration-300"
        style={{
          background:     isVisible ? "rgba(0,0,0,0.45)" : "transparent",
          pointerEvents:  isVisible ? "auto" : "none",
          backdropFilter: isVisible ? "blur(2px)" : "none",
        }}
        onClick={onClose}
      />

      {/* ── Drawer ────────────────────────────────────────────────────────── */}
      <div
        className="fixed top-0 right-0 bottom-0 z-40 flex flex-col w-full max-w-md transition-transform duration-300 ease-out"
        style={{
          transform:  isVisible ? "translateX(0)" : "translateX(100%)",
          background: "hsl(var(--card))",
          borderLeft: "1px solid hsl(var(--border))",
          boxShadow:  "-8px 0 40px rgba(0,0,0,0.50)",
        }}
      >
        {!lead ? null : (
          <>
            {/* ── Header ──────────────────────────────────────────────── */}
            <div
              className="flex items-start gap-3 px-5 py-4 shrink-0"
              style={{ borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted))" }}
            >
              {/* Avatar */}
              <div
                className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-sm font-bold mt-0.5"
                style={{
                  background: "rgba(245,158,11,0.14)",
                  border:     "1px solid rgba(245,158,11,0.25)",
                  color:      "#f59e0b",
                }}
              >
                {lead.business_name.slice(0, 2).toUpperCase()}
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[hsl(var(--foreground))] text-base leading-tight truncate">
                  {lead.business_name}
                </p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {lead.niche && (
                    <span className="text-xs text-[hsl(var(--muted-foreground))]/60 flex items-center gap-1">
                      <Tag className="w-2.5 h-2.5" />
                      {lead.niche}
                    </span>
                  )}
                  {lead.location && (
                    <span className="text-xs text-[hsl(var(--muted-foreground))]/60 flex items-center gap-1">
                      <MapPin className="w-2.5 h-2.5" />
                      {lead.location}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {lead.website && (
                  <a
                    href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-sky-400 hover:bg-sky-500/10 transition-colors"
                    title="Visit website"
                  >
                    <Globe className="w-4 h-4" />
                  </a>
                )}
                {/* Add Deal */}
                <button
                  onClick={() => setDealModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors"
                  style={{
                    background: "rgba(16,185,129,0.10)",
                    border:     "1px solid rgba(16,185,129,0.22)",
                    color:      "#34d399",
                  }}
                  title="Add a deal for this lead"
                >
                  <GitMerge className="w-3 h-3" />
                  Add Deal
                </button>
                {/* Use Template */}
                <button
                  onClick={openUseTemplate}
                  disabled={templatesLoading}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50"
                  style={{
                    background: "rgba(99,102,241,0.10)",
                    border:     "1px solid rgba(99,102,241,0.22)",
                    color:      "#a5b4fc",
                  }}
                  title="Use a template on this lead"
                >
                  {templatesLoading
                    ? <Loader2 className="w-3 h-3 animate-spin" />
                    : <Zap className="w-3 h-3" />}
                  Use Template
                </button>
                <button
                  onClick={handleDelete}
                  className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  title="Delete lead"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-[hsl(var(--foreground))] hover:bg-white/[0.06] transition-colors"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── Scrollable body ──────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">

              {/* ── Status ───────────────────────────────────────────── */}
              <div>
                <SectionLabel>Status</SectionLabel>
                <PanelStatusPicker
                  status={status}
                  onChange={handleStatusChange}
                  saving={savingStatus}
                />
                <p className="text-[11px] text-[hsl(var(--muted-foreground))]/45 mt-1.5">
                  Last contact: {relativeTime(lead.last_contacted_at || lead.created_at)}
                </p>
              </div>

              {/* ── Notes ────────────────────────────────────────────── */}
              <div>
                <SectionLabel>Notes</SectionLabel>
                <textarea
                  className={inputCls + " resize-none"}
                  rows={5}
                  placeholder="Context, talking points, follow-up reminders…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <div className="flex items-center justify-end gap-2 mt-2">
                  <button
                    onClick={handleSaveNotes}
                    disabled={savingNotes || notes === (lead.notes ?? "")}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-40"
                    style={{
                      background: "rgba(245,158,11,0.15)",
                      border:     "1px solid rgba(245,158,11,0.30)",
                      color:      "#f59e0b",
                    }}
                  >
                    {savingNotes
                      ? <Loader2 className="w-3 h-3 animate-spin" />
                      : <Save className="w-3 h-3" />}
                    Save Notes
                  </button>
                </div>
              </div>

              {/* ── Details (niche, channel, contact info) ────────────── */}
              <div
                className="rounded-xl p-4 space-y-4"
                style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}
              >
                <SectionLabel>Details</SectionLabel>

                {/* Niche (required) */}
                <PanelField label="Niche *" icon={Tag}>
                  <NicheCombobox
                    value={niche}
                    onChange={(v) => { setNiche(v || null); setFieldError(null); }}
                    knownNiches={knownNiches}
                  />
                </PanelField>

                {/* Channel */}
                <PanelField label="Channel" icon={Radio}>
                  <select
                    className={inputCls + " cursor-pointer"}
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as OutreachChannel)}
                  >
                    {CHANNEL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </PanelField>

                {/* Contact name */}
                <PanelField label="Contact Name" icon={User}>
                  <input
                    className={inputCls}
                    placeholder="First Last"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </PanelField>

                {/* Email + Phone */}
                <div className="grid grid-cols-2 gap-3">
                  <PanelField label="Email" icon={Mail}>
                    <input
                      className={inputCls}
                      type="email"
                      placeholder="hello@co.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </PanelField>
                  <PanelField label="Phone" icon={Phone}>
                    <input
                      className={inputCls}
                      type="tel"
                      placeholder="(239) 555-0100"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </PanelField>
                </div>

                {/* Website + Location */}
                <div className="grid grid-cols-2 gap-3">
                  <PanelField label="Website" icon={Globe}>
                    <input
                      className={inputCls}
                      placeholder="www.co.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </PanelField>
                  <PanelField label="Location" icon={MapPin}>
                    <input
                      className={inputCls}
                      placeholder="Cape Coral, FL"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </PanelField>
                </div>

                {/* Error */}
                {fieldError && (
                  <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-600/30 rounded-lg px-3 py-2">
                    {fieldError}
                  </p>
                )}

                {/* Save details */}
                <div className="flex justify-end pt-1">
                  <button
                    onClick={handleSaveFields}
                    disabled={savingFields}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all disabled:opacity-60"
                    style={{
                      background: savingFields
                        ? "rgba(245,158,11,0.35)"
                        : "linear-gradient(135deg, #f59e0b, #b45309)",
                      color:     "#0d0906",
                      boxShadow: savingFields ? "none" : "0 2px 12px rgba(245,158,11,0.28)",
                    }}
                  >
                    {savingFields ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Pencil className="w-3.5 h-3.5" />}
                    Save Details
                  </button>
                </div>
              </div>

              {/* ── Meta ─────────────────────────────────────────────── */}
              <div className="space-y-1.5 pb-2">
                <SectionLabel>Record Info</SectionLabel>
                <div className="grid grid-cols-2 gap-y-1.5 text-xs text-[hsl(var(--muted-foreground))]/55">
                  <span className="flex items-center gap-1.5">
                    <Building2 className="w-3 h-3" />
                    Channel
                  </span>
                  <span className={`font-medium ${CHANNEL_STYLES[lead.channel]}`}>
                    {CHANNEL_LABELS[lead.channel]}
                  </span>

                  <span>Added</span>
                  <span>{new Date(lead.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>

                  <span>Updated</span>
                  <span>{relativeTime(lead.updated_at)}</span>

                  {lead.website && (
                    <>
                      <span className="flex items-center gap-1.5"><ExternalLink className="w-3 h-3" /> Website</span>
                      <a
                        href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-400 hover:underline truncate"
                      >
                        {lead.website}
                      </a>
                    </>
                  )}
                </div>
              </div>

              {/* ── Activity Timeline ─────────────────────────────────── */}
              <div className="pb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-3 h-3 text-[hsl(var(--muted-foreground))]/40" />
                  <SectionLabel>Activity Timeline</SectionLabel>
                </div>

                {activitiesLoading ? (
                  /* Skeleton */
                  <div className="space-y-3">
                    {[80, 60, 72].map((w, i) => (
                      <div key={i} className="flex gap-3 animate-pulse">
                        <div className="w-1.5 h-1.5 rounded-full bg-white/10 mt-1.5 shrink-0" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2.5 rounded-full bg-white/[0.07]" style={{ width: `${w}%` }} />
                          <div className="h-2 rounded-full bg-white/[0.04]" style={{ width: "40%" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : activities.length === 0 ? (
                  <div
                    className="flex items-center gap-2.5 px-3 py-3 rounded-lg"
                    style={{ border: "1px dashed rgba(255,255,255,0.08)" }}
                  >
                    <ArrowRight className="w-3 h-3 text-[hsl(var(--muted-foreground))]/25 shrink-0" />
                    <p className="text-[11px] text-[hsl(var(--muted-foreground))]/35 font-medium">
                      Status changes will appear here once you update this lead.
                    </p>
                  </div>
                ) : (
                  <div className="relative">
                    {/* Vertical timeline line */}
                    <div
                      className="absolute left-[5px] top-2 bottom-2 w-px"
                      style={{ background: "rgba(255,255,255,0.06)" }}
                    />
                    <div className="space-y-4 pl-5">
                      {activities.map((act) => (
                        <div key={act.id} className="relative">
                          {/* Timeline dot */}
                          <div
                            className="absolute -left-5 top-[5px] w-2.5 h-2.5 rounded-full border-2 shrink-0"
                            style={{
                              background:
                                act.type === "status_change" ? "rgba(245,158,11,0.6)"
                                : act.type === "template"    ? "rgba(99,102,241,0.7)"
                                : "rgba(148,163,184,0.4)",
                              borderColor:
                                act.type === "status_change" ? "rgba(245,158,11,0.25)"
                                : act.type === "template"    ? "rgba(99,102,241,0.25)"
                                : "rgba(255,255,255,0.08)",
                            }}
                          />
                          <p className="text-xs text-[hsl(var(--foreground))]/75 font-medium leading-snug">
                            {act.body}
                          </p>
                          <p className="text-[11px] text-[hsl(var(--muted-foreground))]/45 mt-0.5">
                            {relativeTime(act.created_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </>
        )}
      </div>

      {/* Use Template modal — rendered above the drawer */}
      {lead && (
        <>
          <UseTemplateModal
            open={useTemplateOpen}
            templates={templates}
            initialTemplate={pickedTemplate}
            initialLead={lead}
            onClose={() => setUseTemplateOpen(false)}
            onActivityLogged={() => {
              // Refresh the activity timeline immediately after a template is logged
              getActivities(lead.id)
                .then(setActivities)
                .catch(() => {});
            }}
          />

          {/* Add Deal modal — pre-selects this lead */}
          <DealModal
            open={dealModalOpen}
            initialLeadId={lead.id}
            onClose={() => setDealModalOpen(false)}
            onSaved={(saved: DealWithLead) => {
              toast.success(`Deal "${saved.title}" added to pipeline.`);
              setDealModalOpen(false);
            }}
          />
        </>
      )}
    </>
  );
}

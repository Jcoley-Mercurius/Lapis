"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  X, Search, Copy, Mail, CheckCheck, AlertTriangle,
  ChevronDown, Loader2, User, Building2, FileText,
} from "lucide-react";
import { toast } from "sonner";
import type { Template, Lead } from "@/types";
import { getLeads } from "@/lib/supabase/leads";
import { incrementUseCount } from "@/lib/supabase/templates";
import { logActivity } from "@/lib/supabase/activities";
import { applyTokens, detectUnfilledTokens, buildMailtoUrl } from "@/lib/utils/templateTokens";
import {
  CATEGORY_LABELS,
  CATEGORY_STYLES,
} from "@/components/templates/TemplateModal";

// ── Copy helper ───────────────────────────────────────────────────────────

async function copyToClipboard(text: string) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
  } else {
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
  }
}

// ── Template switcher dropdown ────────────────────────────────────────────

function TemplateSwitcher({
  templates,
  current,
  onChange,
}: {
  templates: Template[];
  current: Template;
  onChange: (t: Template) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref             = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  if (templates.length <= 1) {
    // Nothing to switch — just show the title as plain text
    return (
      <span className="text-[17px] font-semibold text-[hsl(var(--foreground))] font-display truncate max-w-xs">
        {current.title}
      </span>
    );
  }

  const s = CATEGORY_STYLES[current.category];

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 max-w-xs group"
        title="Switch template"
      >
        <div className="min-w-0">
          <p className="text-[17px] font-semibold text-[hsl(var(--foreground))] font-display truncate leading-tight text-left">
            {current.title}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${s.pill}`}>
              {CATEGORY_LABELS[current.category]}
            </span>
            <span className="text-[11px] text-[hsl(var(--muted-foreground))]/40 flex items-center gap-0.5">
              {templates.length} templates
              <ChevronDown
                className={`w-3 h-3 ml-0.5 transition-transform text-[hsl(var(--muted-foreground))]/50 group-hover:text-[hsl(var(--muted-foreground))] ${open ? "rotate-180" : ""}`}
              />
            </span>
          </div>
        </div>
      </button>

      {open && (
        <div
          className="absolute left-0 top-full mt-2 z-50 rounded-xl overflow-hidden overflow-y-auto py-1 w-72 max-h-64"
          style={{
            background:  "hsl(var(--card))",
            border:      "1px solid hsl(var(--border))",
            boxShadow:   "0 8px 30px rgba(0,0,0,0.55)",
          }}
        >
          {templates.map((t) => {
            const ts = CATEGORY_STYLES[t.category];
            const active = t.id === current.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { onChange(t); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-white/[0.05] transition-colors text-left"
              >
                <div
                  className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center"
                  style={{
                    background: active ? "rgba(99,102,241,0.18)" : "rgba(99,102,241,0.08)",
                    border:     active ? "1px solid rgba(99,102,241,0.35)" : "1px solid rgba(99,102,241,0.15)",
                  }}
                >
                  <FileText className={`w-3.5 h-3.5 ${active ? "text-indigo-300" : "text-indigo-400/60"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-[13px] font-semibold truncate leading-tight ${active ? "text-[hsl(var(--foreground))]" : "text-[hsl(var(--foreground))]/75"}`}>
                    {t.title}
                  </p>
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${ts.pill}`}>
                    {CATEGORY_LABELS[t.category]}
                  </span>
                </div>
                {active && <CheckCheck className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Lead picker row ───────────────────────────────────────────────────────

function LeadRow({
  lead,
  selected,
  onClick,
}: {
  lead: Lead;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all"
      style={{
        background:  selected ? "rgba(99,102,241,0.12)" : "transparent",
        border:      selected ? "1px solid rgba(99,102,241,0.30)" : "1px solid transparent",
      }}
    >
      <div
        className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-[11px] font-bold"
        style={{
          background: selected ? "rgba(99,102,241,0.20)" : "rgba(245,158,11,0.12)",
          border:     selected ? "1px solid rgba(99,102,241,0.30)" : "1px solid rgba(245,158,11,0.22)",
          color:      selected ? "#a5b4fc" : "#f59e0b",
        }}
      >
        {lead.business_name.slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[hsl(var(--foreground))]/85 truncate leading-tight">
          {lead.business_name}
        </p>
        <div className="flex items-center gap-2 mt-0.5">
          {lead.contact_name && (
            <span className="text-[11px] text-[hsl(var(--muted-foreground))]/55 flex items-center gap-1">
              <User className="w-2.5 h-2.5" />
              {lead.contact_name}
            </span>
          )}
          {lead.niche && (
            <span className="text-[11px] text-[hsl(var(--muted-foreground))]/45 flex items-center gap-1">
              <Building2 className="w-2.5 h-2.5" />
              {lead.niche}
            </span>
          )}
        </div>
      </div>
      {selected && (
        <CheckCheck className="w-4 h-4 text-indigo-400 shrink-0" />
      )}
    </button>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────

interface UseTemplateModalProps {
  open: boolean;
  /** All available templates — the switcher lets users pick between them. */
  templates: Template[];
  /** The template to show initially. Defaults to templates[0] when not set. */
  initialTemplate?: Template | null;
  onClose: () => void;
  /** When provided, pre-selects this lead and skips the lead-picker search focus */
  initialLead?: Lead | null;
  /**
   * Called (fire-and-forget) after a successful Copy or mailto action
   * when a lead is selected, so the caller can refresh the activity timeline.
   */
  onActivityLogged?: () => void;
}

// ── Component ──────────────────────────────────────────────────────────────

export function UseTemplateModal({
  open,
  templates,
  initialTemplate,
  onClose,
  initialLead,
  onActivityLogged,
}: UseTemplateModalProps) {
  // ── Active template (controlled by switcher) ──────────────────────────
  const [activeTemplate, setActiveTemplate] = useState<Template | null>(null);

  const [leads, setLeads]               = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [search, setSearch]             = useState("");
  const [selectedLead, setSelected]     = useState<Lead | null>(null);
  const [previewOpen, setPreviewOpen]   = useState(false);
  const [copying, setCopying]           = useState(false);
  const searchRef                       = useRef<HTMLInputElement>(null);

  // Initialise state when the modal opens
  useEffect(() => {
    if (!open) {
      setSelected(null);
      setSearch("");
      setPreviewOpen(false);
      return;
    }
    // Resolve which template to show first
    const first = initialTemplate ?? templates[0] ?? null;
    setActiveTemplate(first);

    // Pre-select the lead if provided (from Lead Detail Panel)
    if (initialLead) setSelected(initialLead);

    setLeadsLoading(true);
    getLeads()
      .then(setLeads)
      .catch(() => {})
      .finally(() => setLeadsLoading(false));

    // Auto-focus lead search only when no lead is pre-selected
    if (!initialLead) setTimeout(() => searchRef.current?.focus(), 80);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep activeTemplate in sync if the templates list refreshes while open
  useEffect(() => {
    if (!open || activeTemplate) return;
    const first = initialTemplate ?? templates[0] ?? null;
    if (first) setActiveTemplate(first);
  }, [templates, initialTemplate, open, activeTemplate]);

  // Keyboard dismiss
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  // ── Derived ──────────────────────────────────────────────────────────────

  const filteredLeads = useMemo(() => {
    if (!search.trim()) return leads;
    const q = search.toLowerCase();
    return leads.filter(
      (l) =>
        l.business_name.toLowerCase().includes(q) ||
        (l.contact_name ?? "").toLowerCase().includes(q) ||
        (l.niche ?? "").toLowerCase().includes(q)
    );
  }, [leads, search]);

  const filledBody = useMemo(
    () => (selectedLead && activeTemplate ? applyTokens(activeTemplate.body, selectedLead) : activeTemplate?.body ?? ""),
    [selectedLead, activeTemplate]
  );

  const filledSubject = useMemo(
    () => (selectedLead && activeTemplate?.subject ? applyTokens(activeTemplate.subject, selectedLead) : activeTemplate?.subject ?? ""),
    [selectedLead, activeTemplate]
  );

  const unfilledTokens = useMemo(
    () => detectUnfilledTokens(filledBody),
    [filledBody]
  );

  // ── Handlers ─────────────────────────────────────────────────────────────

  async function handleCopy() {
    if (!activeTemplate) return;
    setCopying(true);
    try {
      await copyToClipboard(filledBody);
      toast.success(
        selectedLead
          ? `Copied & filled for ${selectedLead.business_name}.`
          : "Copied to clipboard.",
        { description: unfilledTokens.length > 0 ? `${unfilledTokens.length} token(s) still need filling.` : undefined }
      );
      incrementUseCount(activeTemplate.id).catch(() => {});
      if (selectedLead) {
        logActivity(
          selectedLead.id,
          "template",
          `Used template: ${activeTemplate.title}`,
          { template_id: activeTemplate.id, template_title: activeTemplate.title, via: "copy" }
        )
          .then(() => onActivityLogged?.())
          .catch(() => {});
      }
      onClose();
    } catch {
      toast.error("Couldn't copy — please copy the text manually.");
    } finally {
      setCopying(false);
    }
  }

  function handleMailto() {
    if (!activeTemplate) return;
    const url = buildMailtoUrl({
      to:      selectedLead?.email,
      subject: filledSubject || undefined,
      body:    filledBody,
    });
    window.open(url, "_blank");
    incrementUseCount(activeTemplate.id).catch(() => {});
    if (selectedLead) {
      logActivity(
        selectedLead.id,
        "template",
        `Used template: ${activeTemplate.title}`,
        { template_id: activeTemplate.id, template_title: activeTemplate.title, via: "email" }
      )
        .then(() => onActivityLogged?.())
        .catch(() => {});
    }
    toast.success("Opened in your email client.");
    onClose();
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (!open || !activeTemplate) return null;

  const hasEmail = Boolean(selectedLead?.email);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden"
        style={{
          background:  "hsl(var(--card))",
          border:      "1px solid hsl(var(--border))",
          boxShadow:   "0 8px 40px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.05)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 shrink-0 border-b border-[hsl(var(--border))]"
          style={{ background: "hsl(var(--muted))" }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1 mr-4">
            {/* Icon */}
            <div
              className="p-2 rounded-lg shrink-0"
              style={{
                background: "rgba(99,102,241,0.12)",
                border:     "1px solid rgba(99,102,241,0.22)",
              }}
            >
              <FileText className="w-4 h-4 text-indigo-400" />
            </div>

            {/* Template switcher (or plain title if only one template) */}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/40 mb-1">
                Use Template
              </p>
              <TemplateSwitcher
                templates={templates}
                current={activeTemplate}
                onChange={setActiveTemplate}
              />
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body — 2-col split */}
        <div className="flex flex-1 min-h-0 overflow-hidden">

          {/* Left: lead picker */}
          <div
            className="w-72 shrink-0 flex flex-col border-r border-[hsl(var(--border))]"
            style={{ background: "hsl(var(--muted))" }}
          >
            <div className="px-3 pt-3 pb-2 shrink-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/50 mb-2">
                Select a lead <span className="normal-case font-normal">(optional)</span>
              </p>
              <div
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg"
                style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
              >
                <Search className="w-3 h-3 text-[hsl(var(--muted-foreground))]/50 shrink-0" />
                <input
                  ref={searchRef}
                  className="bg-transparent outline-none text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]/40 w-full"
                  placeholder="Search leads…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button onClick={() => setSearch("")} className="text-[hsl(var(--muted-foreground))]/40 hover:text-[hsl(var(--muted-foreground))] transition-colors">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
              {leadsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-4 h-4 animate-spin text-[hsl(var(--muted-foreground))]/40" />
                </div>
              ) : filteredLeads.length === 0 ? (
                <p className="text-xs text-center text-[hsl(var(--muted-foreground))]/40 py-8">
                  {leads.length === 0 ? "No leads yet." : "No matches."}
                </p>
              ) : (
                filteredLeads.map((lead) => (
                  <LeadRow
                    key={lead.id}
                    lead={lead}
                    selected={selectedLead?.id === lead.id}
                    onClick={() => setSelected((prev) => prev?.id === lead.id ? null : lead)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right: preview */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Preview sub-header */}
            <div
              className="flex items-center justify-between px-5 py-3 shrink-0 border-b border-[hsl(var(--border))]"
              style={{ background: "hsl(var(--muted))" }}
            >
              <div className="flex items-center gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/50">
                  Preview
                </p>
                {selectedLead && (
                  <span
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: "rgba(99,102,241,0.12)",
                      border:     "1px solid rgba(99,102,241,0.25)",
                      color:      "#a5b4fc",
                    }}
                  >
                    Filled for {selectedLead.business_name}
                  </span>
                )}
              </div>
              <button
                onClick={() => setPreviewOpen((o) => !o)}
                className="flex items-center gap-1 text-[11px] text-[hsl(var(--muted-foreground))]/50 hover:text-[hsl(var(--muted-foreground))] transition-colors"
              >
                {previewOpen ? "Collapse" : "Expand"}
                <ChevronDown className={`w-3 h-3 transition-transform ${previewOpen ? "rotate-180" : ""}`} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* Subject preview */}
              {filledSubject && (
                <div className="mb-3 pb-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/40 mb-1">
                    Subject
                  </p>
                  <p className="text-sm text-[hsl(var(--foreground))]/80">
                    {filledSubject}
                  </p>
                </div>
              )}

              {/* Body */}
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/40 mb-2">
                Body
              </p>
              <pre
                className="text-sm text-[hsl(var(--foreground))]/80 whitespace-pre-wrap leading-relaxed font-sans"
                style={{ maxHeight: previewOpen ? "none" : "300px", overflow: "hidden" }}
              >
                {filledBody}
              </pre>
              {!previewOpen && filledBody.length > 500 && (
                <button
                  onClick={() => setPreviewOpen(true)}
                  className="mt-2 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                >
                  Show full message…
                </button>
              )}

              {/* Unfilled token warning */}
              {unfilledTokens.length > 0 && (
                <div
                  className="mt-4 flex items-start gap-2.5 px-3 py-2.5 rounded-lg"
                  style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.18)" }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-amber-300">
                      {unfilledTokens.length} token{unfilledTokens.length > 1 ? "s" : ""} still need filling
                    </p>
                    <p className="text-[11px] text-amber-400/60 mt-0.5">
                      {unfilledTokens.join(", ")}
                    </p>
                    {!selectedLead && (
                      <p className="text-[11px] text-amber-400/50 mt-1">
                        Select a lead on the left to auto-fill.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div
              className="flex items-center justify-between px-5 py-4 shrink-0 gap-3"
              style={{ borderTop: "1px solid hsl(var(--border))", background: "hsl(var(--muted))" }}
            >
              <p className="text-[11px] text-[hsl(var(--muted-foreground))]/40 leading-snug">
                {selectedLead
                  ? `Tokens filled using ${selectedLead.business_name}.`
                  : "No lead selected — tokens left as-is."}
              </p>
              <div className="flex items-center gap-2">
                {/* mailto button */}
                {(hasEmail || !selectedLead) && (
                  <button
                    onClick={handleMailto}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all"
                    style={{
                      background: "rgba(99,102,241,0.10)",
                      border:     "1px solid rgba(99,102,241,0.25)",
                      color:      "#a5b4fc",
                    }}
                    title={hasEmail ? `Open draft to ${selectedLead?.email}` : "Open in email client"}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Open in Email
                  </button>
                )}

                {/* Copy */}
                <button
                  onClick={handleCopy}
                  disabled={copying}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all disabled:opacity-60"
                  style={{
                    background: copying
                      ? "rgba(99,102,241,0.35)"
                      : "linear-gradient(135deg, #6366f1, #4f46e5)",
                    color:     "#fff",
                    boxShadow: copying ? "none" : "0 2px 8px rgba(99,102,241,0.30)",
                  }}
                >
                  {copying
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <Copy className="w-3.5 h-3.5" />}
                  Copy to Clipboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

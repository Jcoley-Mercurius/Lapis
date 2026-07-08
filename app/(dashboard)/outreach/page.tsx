"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { TopBar } from "@/components/layout/TopBar";
import { PageWrapper, FadeIn } from "@/components/shared/PageWrapper";
import { AddLeadModal } from "@/components/outreach/AddLeadModal";
import { LeadDetailPanel } from "@/components/outreach/LeadDetailPanel";
import { getLeads, updateLeadStatus, deleteLead } from "@/lib/supabase/leads";
import type { Lead, LeadStatus } from "@/types";
import {
  STATUS_STYLES, STATUS_LABELS, ALL_STATUSES,
  CHANNEL_LABELS, CHANNEL_STYLES, FILTER_TABS,
} from "@/lib/constants/leads";
import {
  Mail,
  Plus,
  Search,
  ExternalLink,
  Pencil,
  Trash2,
  ChevronDown,
  Loader2,
  Building2,
  Phone,
  Globe,
  AlertCircle,
} from "lucide-react";

// ── Relative time ─────────────────────────────────────────────────────────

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
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Status dropdown (in-table) ────────────────────────────────────────────

function StatusDropdown({
  lead,
  onChanged,
}: {
  lead: Lead;
  onChanged: (updated: Lead) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const s = STATUS_STYLES[lead.status];

  async function pick(status: LeadStatus) {
    if (status === lead.status) { setOpen(false); return; }
    setLoading(true);
    try {
      const updated = await updateLeadStatus(lead.id, status);
      onChanged(updated);
    } finally {
      setLoading(false);
      setOpen(false);
    }
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={loading}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all hover:opacity-90 ${s.pill}`}
      >
        {loading
          ? <Loader2 className="w-3 h-3 animate-spin" />
          : <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />}
        {STATUS_LABELS[lead.status]}
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 top-full mt-1 z-20 rounded-xl overflow-hidden py-1 min-w-[160px]"
            style={{
              background: "hsl(var(--card))",
              border:     "1px solid hsl(var(--border))",
              boxShadow:  "0 8px 30px rgba(0,0,0,0.55)",
            }}
          >
            {ALL_STATUSES.map((st) => {
              const style = STATUS_STYLES[st];
              return (
                <button
                  key={st}
                  onClick={() => pick(st)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-white/[0.05] transition-colors text-left"
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                  <span className={st === lead.status ? "text-[hsl(var(--foreground))] font-semibold" : "text-[hsl(var(--muted-foreground))]"}>
                    {STATUS_LABELS[st]}
                  </span>
                  {st === lead.status && (
                    <span className="ml-auto text-amber-500 text-[10px]">✓</span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────

function EmptyState({ filtered, onAdd }: { filtered: boolean; onAdd: () => void }) {
  return (
    <tr>
      <td colSpan={7} className="px-4 py-16 text-center">
        <div className="flex flex-col items-center gap-3 max-w-xs mx-auto">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center"
            style={{ background: "rgba(245,158,11,0.10)", border: "1px solid rgba(245,158,11,0.20)" }}
          >
            <Mail className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[hsl(var(--foreground))]">
              {filtered ? "No matching leads" : "No leads yet"}
            </p>
            <p className="text-xs text-[hsl(var(--muted-foreground))]/70 mt-1">
              {filtered
                ? "Try changing your search or filter."
                : "Add your first prospect to start tracking outreach."}
            </p>
          </div>
          {!filtered && (
            <button
              onClick={onAdd}
              className="mt-1 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
              style={{
                background: "linear-gradient(135deg, #f59e0b, #b45309)",
                color:      "#0d0906",
                boxShadow:  "0 2px 12px rgba(245,158,11,0.25)",
              }}
            >
              <Plus className="w-4 h-4" />
              Add First Lead
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function OutreachPage() {
  const searchParams = useSearchParams();
  const router       = useRouter();

  const [leads, setLeads]               = useState<Lead[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [search, setSearch]             = useState("");
  const [activeFilter, setFilter]       = useState("all");
  const [modalOpen, setModalOpen]       = useState(false);
  const [editLead, setEditLead]         = useState<Lead | null>(null);
  const [selectedNiches, setSelectedNiches] = useState<string[]>([]);
  const [detailLead, setDetailLead]     = useState<Lead | null>(null);

  // ── Deep-link: ?action=add opens the Add Lead modal on arrival ──────────
  useEffect(() => {
    if (searchParams.get("action") === "add") {
      setEditLead(null);
      setModalOpen(true);
      // Remove the param so back/forward navigation doesn't re-trigger it
      router.replace("/outreach", { scroll: false });
    }
  // Run only once on mount — searchParams value is stable across the initial render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Load leads ───────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getLeads({
        status: activeFilter as LeadStatus | "all",
        search: search.trim() || undefined,
      });
      setLeads(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load leads.");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, search]);

  useEffect(() => {
    const t = setTimeout(load, search ? 280 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  // ── Handlers ─────────────────────────────────────────────────────────────

  function handleSaved(saved: Lead) {
    setLeads((prev) => {
      const idx = prev.findIndex((l) => l.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      // New lead — show create success toast
      toast.success(`${saved.business_name} added.`);
      return [saved, ...prev];
    });
    // Keep detail panel in sync if it was open for this lead
    setDetailLead((prev) => (prev?.id === saved.id ? saved : prev));
  }

  function handleRestored(lead: Lead) {
    setLeads((prev) => {
      // Avoid duplicates if somehow already present
      if (prev.some((l) => l.id === lead.id)) return prev;
      return [lead, ...prev];
    });
  }

  function handleStatusChange(updated: Lead) {
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    setDetailLead((prev) => (prev?.id === updated.id ? updated : prev));
  }

  async function handleDelete(id: string) {
    const target = leads.find((l) => l.id === id);
    if (!target) return;
    const snapshot = { ...target };
    let didUndo = false;

    // Optimistic removal
    setLeads((prev) => prev.filter((l) => l.id !== id));
    if (detailLead?.id === id) setDetailLead(null);

    const toastId = toast("Lead deleted", {
      description: snapshot.business_name,
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          didUndo = true;
          handleRestored(snapshot);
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
        handleRestored(snapshot);
        toast.error(`Couldn't delete ${snapshot.business_name}. It's been restored.`);
      }
    }
  }

  function openAdd() { setEditLead(null); setModalOpen(true); }
  function openEdit(lead: Lead) {
    setEditLead(lead);
    setModalOpen(true);
  }
  function openDetail(lead: Lead) {
    setDetailLead(lead);
  }

  // ── Derived values ────────────────────────────────────────────────────────

  const availableNiches = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => { if (l.niche) set.add(l.niche); });
    return Array.from(set).sort();
  }, [leads]);

  const visibleLeads = useMemo(() => {
    if (selectedNiches.length === 0) return leads;
    return leads.filter((l) => l.niche && selectedNiches.includes(l.niche));
  }, [leads, selectedNiches]);

  function toggleNiche(niche: string) {
    setSelectedNiches((prev) =>
      prev.includes(niche) ? prev.filter((n) => n !== niche) : [...prev, niche]
    );
  }

  const isFiltered =
    activeFilter !== "all" ||
    search.trim().length > 0 ||
    selectedNiches.length > 0;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <TopBar title="Outreach Log" subtitle="Track every touchpoint with prospects" />
      <PageWrapper>
        <div className="bg-ambient min-h-full">
          <div className="p-6 space-y-4 max-w-[1400px]">

            {/* ── Toolbar ───────────────────────────────────────────── */}
            <FadeIn>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">

                {/* Left: search + status chips */}
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {/* Search */}
                  <div
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm w-full sm:w-64"
                    style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}
                  >
                    <Search className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]/60 shrink-0" />
                    <input
                      className="bg-transparent outline-none text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]/50 text-sm w-full"
                      placeholder="Search leads…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <button
                        onClick={() => setSearch("")}
                        className="text-[hsl(var(--muted-foreground))]/50 hover:text-[hsl(var(--muted-foreground))] transition-colors"
                      >
                        ×
                      </button>
                    )}
                  </div>

                  {/* Status filter chips */}
                  <div className="flex items-center gap-1">
                    {FILTER_TABS.map((f) => {
                      const active = activeFilter === f.value;
                      return (
                        <button
                          key={f.value}
                          onClick={() => setFilter(f.value)}
                          className="px-2.5 py-1 rounded-full text-xs font-medium transition-all"
                          style={{
                            background: active ? "rgba(245,158,11,0.15)" : "transparent",
                            border:     active ? "1px solid rgba(245,158,11,0.30)" : "1px solid hsl(var(--border))",
                            color:      active ? "#f59e0b" : "hsl(var(--muted-foreground))",
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Add Lead button */}
                <button
                  onClick={openAdd}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold shrink-0 transition-all hover:opacity-90 active:scale-[0.98]"
                  style={{
                    background: "linear-gradient(135deg, #f59e0b, #b45309)",
                    color:      "#0d0906",
                    boxShadow:  "0 2px 12px rgba(245,158,11,0.28)",
                  }}
                >
                  <Plus className="w-4 h-4" />
                  Add Lead
                </button>
              </div>

              {/* ── Niche filter row ────────────────────────────────── */}
              {availableNiches.length > 0 && (
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/40 shrink-0 select-none">
                    Niche
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {availableNiches.map((niche) => {
                      const active = selectedNiches.includes(niche);
                      return (
                        <button
                          key={niche}
                          onClick={() => toggleNiche(niche)}
                          className="px-2.5 py-0.5 rounded-full text-xs font-medium transition-all"
                          style={{
                            background: active ? "rgba(139,92,246,0.18)" : "transparent",
                            border:     active ? "1px solid rgba(139,92,246,0.40)" : "1px solid hsl(var(--border))",
                            color:      active ? "#c4b5fd" : "hsl(var(--muted-foreground))",
                          }}
                        >
                          {niche}
                        </button>
                      );
                    })}
                    {selectedNiches.length > 0 && (
                      <button
                        onClick={() => setSelectedNiches([])}
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium text-[hsl(var(--muted-foreground))]/50 hover:text-[hsl(var(--muted-foreground))] border border-transparent hover:border-[hsl(var(--border))] transition-all"
                      >
                        Clear ×
                      </button>
                    )}
                  </div>
                </div>
              )}
            </FadeIn>

            {/* ── Error banner ──────────────────────────────────────── */}
            {error && (
              <FadeIn>
                <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-600/30 text-rose-300 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {error}
                  <button onClick={load} className="ml-auto text-xs font-semibold underline hover:no-underline">
                    Retry
                  </button>
                </div>
              </FadeIn>
            )}

            {/* ── Lead count ────────────────────────────────────────── */}
            {!loading && !error && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))]/60">
                  {visibleLeads.length} {visibleLeads.length === 1 ? "lead" : "leads"}
                  {isFiltered ? " matched" : " total"}
                </span>
              </div>
            )}

            {/* ── Table ─────────────────────────────────────────────── */}
            <FadeIn delay={0.08}>
              <div
                className="rounded-xl overflow-hidden"
                style={{
                  background: "hsl(var(--card))",
                  border:     "1px solid hsl(var(--border))",
                  boxShadow:  "0 1px 3px rgba(0,0,0,0.5), 0 3px 10px rgba(0,0,0,0.35)",
                }}
              >
                <table className="w-full">
                  <thead>
                    <tr
                      style={{
                        background:   "hsl(var(--muted))",
                        borderBottom: "1px solid hsl(var(--border))",
                      }}
                    >
                      {["Business", "Contact", "Niche", "Channel", "Status", "Last Contact", ""].map((h) => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-wider text-[hsl(var(--muted-foreground))]/60 whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[hsl(var(--border))]">
                    {loading ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          {Array.from({ length: 7 }).map((_, j) => (
                            <td key={j} className="px-4 py-3.5">
                              <div
                                className="h-3 rounded-full shimmer-bar"
                                style={{ width: `${60 + Math.random() * 30}%`, opacity: 0.35 }}
                              />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : visibleLeads.length === 0 ? (
                      <EmptyState filtered={isFiltered} onAdd={openAdd} />
                    ) : (
                      visibleLeads.map((lead) => {
                        const isSelected = detailLead?.id === lead.id;
                        return (
                          <tr
                            key={lead.id}
                            onClick={() => openDetail(lead)}
                            className="group hover:bg-white/[0.025] transition-colors cursor-pointer"
                            style={isSelected ? { background: "rgba(245,158,11,0.05)" } : undefined}
                          >
                            {/* Business */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <div
                                  className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold"
                                  style={{
                                    background: isSelected ? "rgba(245,158,11,0.22)" : "rgba(245,158,11,0.12)",
                                    border:     isSelected ? "1px solid rgba(245,158,11,0.40)" : "1px solid rgba(245,158,11,0.22)",
                                    color:      "#f59e0b",
                                  }}
                                >
                                  {lead.business_name.slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[hsl(var(--foreground))] truncate max-w-[180px]">
                                    {lead.business_name}
                                  </p>
                                  {lead.location && (
                                    <p className="text-[11px] text-[hsl(var(--muted-foreground))]/55 truncate">
                                      {lead.location}
                                    </p>
                                  )}
                                </div>
                                {lead.website && (
                                  <a
                                    href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="shrink-0 text-[hsl(var(--muted-foreground))]/30 hover:text-amber-400 transition-colors"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </td>

                            {/* Contact */}
                            <td className="px-4 py-3.5">
                              <div className="space-y-0.5">
                                {lead.contact_name && (
                                  <p className="text-xs font-medium text-[hsl(var(--foreground))]/80 flex items-center gap-1">
                                    <Building2 className="w-2.5 h-2.5 text-[hsl(var(--muted-foreground))]/40 shrink-0" />
                                    {lead.contact_name}
                                  </p>
                                )}
                                {lead.email && (
                                  <p className="text-[11px] text-[hsl(var(--muted-foreground))]/60 flex items-center gap-1 truncate max-w-[160px]">
                                    <Mail className="w-2.5 h-2.5 shrink-0" />
                                    {lead.email}
                                  </p>
                                )}
                                {lead.phone && (
                                  <p className="text-[11px] text-[hsl(var(--muted-foreground))]/60 flex items-center gap-1">
                                    <Phone className="w-2.5 h-2.5 shrink-0" />
                                    {lead.phone}
                                  </p>
                                )}
                                {!lead.contact_name && !lead.email && !lead.phone && (
                                  <span className="text-[11px] text-[hsl(var(--muted-foreground))]/30">—</span>
                                )}
                              </div>
                            </td>

                            {/* Niche */}
                            <td className="px-4 py-3.5">
                              {lead.niche ? (
                                <span className="text-xs font-medium text-[hsl(var(--muted-foreground))]/70 bg-white/[0.04] border border-white/[0.07] px-2 py-0.5 rounded-full whitespace-nowrap">
                                  {lead.niche}
                                </span>
                              ) : (
                                <span className="text-[11px] text-[hsl(var(--muted-foreground))]/30">—</span>
                              )}
                            </td>

                            {/* Channel */}
                            <td className="px-4 py-3.5">
                              <span className={`text-xs font-semibold ${CHANNEL_STYLES[lead.channel]}`}>
                                {CHANNEL_LABELS[lead.channel]}
                              </span>
                            </td>

                            {/* Status */}
                            <td className="px-4 py-3.5">
                              <StatusDropdown lead={lead} onChanged={handleStatusChange} />
                            </td>

                            {/* Last Contact */}
                            <td className="px-4 py-3.5">
                              <span className="text-xs text-[hsl(var(--muted-foreground))]/60 whitespace-nowrap">
                                {relativeTime(lead.last_contacted_at ?? lead.created_at)}
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="px-4 py-3.5">
                              <div
                                className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() => openEdit(lead)}
                                  className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                                  title="Edit"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {lead.website && (
                                  <a
                                    href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-sky-400 hover:bg-sky-500/10 transition-colors"
                                    title="Visit website"
                                  >
                                    <Globe className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                <button
                                  onClick={() => handleDelete(lead.id)}
                                  className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </FadeIn>

          </div>
        </div>
      </PageWrapper>

      {/* ── Add / Edit Modal ──────────────────────────────────────────── */}
      <AddLeadModal
        open={modalOpen}
        lead={editLead}
        knownNiches={availableNiches}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />

      {/* ── Lead Detail Panel ─────────────────────────────────────────── */}
      <LeadDetailPanel
        lead={detailLead}
        knownNiches={availableNiches}
        onClose={() => setDetailLead(null)}
        onUpdated={handleSaved}
        onDeleted={(id) => {
          setLeads((prev) => prev.filter((l) => l.id !== id));
          setDetailLead(null);
        }}
        onRestored={handleRestored}
      />
    </>
  );
}

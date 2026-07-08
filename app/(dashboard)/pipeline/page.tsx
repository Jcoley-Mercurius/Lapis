"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import { TopBar } from "@/components/layout/TopBar";
import { PageWrapper, FadeIn } from "@/components/shared/PageWrapper";
import { DealModal, STAGE_CONFIG, STAGE_ORDER } from "@/components/pipeline/DealModal";
import {
  getDeals,
  updateDealStage,
  deleteDeal,
} from "@/lib/supabase/deals";
import type { DealWithLead } from "@/lib/supabase/deals";
import type { PipelineStage } from "@/types";
import {
  Plus, AlertCircle, DollarSign, ChevronDown,
  Pencil, Trash2, Loader2, TrendingUp,
} from "lucide-react";

// ── Helpers ───────────────────────────────────────────────────────────────

function formatValue(v: number | null): string {
  if (v == null) return "—";
  if (v >= 1000) return `$${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
  return `$${v.toLocaleString()}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Stage move dropdown ───────────────────────────────────────────────────

function StageMover({
  deal,
  onMoved,
}: {
  deal: DealWithLead;
  onMoved: (deal: DealWithLead) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const conf = STAGE_CONFIG[deal.stage];

  async function move(stage: PipelineStage) {
    if (stage === deal.stage) { setOpen(false); return; }
    setSaving(true);
    setOpen(false);
    try {
      const updated = await updateDealStage(deal.id, stage);
      onMoved(updated);
    } catch {
      toast.error("Couldn't move deal — please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={saving}
        className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-all hover:opacity-90 ${conf.pill}`}
      >
        {saving
          ? <Loader2 className="w-2.5 h-2.5 animate-spin" />
          : <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${conf.dot}`} />}
        {conf.label}
        <ChevronDown className="w-2.5 h-2.5 opacity-60" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            className="absolute left-0 top-full mt-1 z-20 rounded-xl overflow-hidden py-1 min-w-[160px]"
            style={{
              background:  "hsl(var(--card))",
              border:      "1px solid hsl(var(--border))",
              boxShadow:   "0 8px 30px rgba(0,0,0,0.55)",
            }}
          >
            {STAGE_ORDER.map((s) => {
              const sc = STAGE_CONFIG[s];
              return (
                <button
                  key={s}
                  onClick={() => move(s)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-white/[0.05] transition-colors text-left"
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${sc.dot}`} />
                  <span className={s === deal.stage
                    ? "text-[hsl(var(--foreground))] font-semibold"
                    : "text-[hsl(var(--muted-foreground))]"
                  }>
                    {sc.label}
                  </span>
                  {s === deal.stage && (
                    <span className="ml-auto text-indigo-400 text-[10px]">✓</span>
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

// ── Deal card ─────────────────────────────────────────────────────────────

function DealCard({
  deal,
  onMoved,
  onEdit,
  onDelete,
}: {
  deal: DealWithLead;
  onMoved:  (d: DealWithLead) => void;
  onEdit:   (d: DealWithLead) => void;
  onDelete: (d: DealWithLead) => void;
}) {
  const leadName = deal.leads?.business_name;
  const niche    = deal.leads?.niche;

  return (
    <div
      className="group rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3.5 space-y-2.5 hover:border-indigo-500/30 transition-colors"
      style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.35)" }}
    >
      {/* Title row */}
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-semibold text-[hsl(var(--foreground))]/90 leading-snug line-clamp-2 flex-1">
          {deal.title}
        </p>
        {deal.value != null && (
          <span className="shrink-0 text-[11px] font-semibold text-emerald-400 tabular-nums">
            {formatValue(deal.value)}
          </span>
        )}
      </div>

      {/* Lead + niche */}
      {leadName && (
        <p className="text-[11px] text-[hsl(var(--muted-foreground))]/60 truncate">
          {leadName}
          {niche && <span className="text-[hsl(var(--muted-foreground))]/35"> · {niche}</span>}
        </p>
      )}

      {/* Probability bar */}
      {deal.probability > 0 && deal.probability < 100 && (
        <div className="flex items-center gap-1.5">
          <div className="flex-1 h-1 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-500/60 transition-all duration-500"
              style={{ width: `${deal.probability}%` }}
            />
          </div>
          <span className="text-[10px] text-[hsl(var(--muted-foreground))]/40 tabular-nums shrink-0">
            {deal.probability}%
          </span>
        </div>
      )}

      {/* Close date */}
      {deal.expected_close_date && (
        <p className="text-[10px] text-[hsl(var(--muted-foreground))]/45 flex items-center gap-1">
          <span className="opacity-60">Close:</span>
          {formatDate(deal.expected_close_date)}
        </p>
      )}

      {/* Footer: stage mover + actions */}
      <div
        className="flex items-center justify-between pt-2"
        style={{ borderTop: "1px solid hsl(var(--border))" }}
      >
        <StageMover deal={deal} onMoved={onMoved} />
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => onEdit(deal)}
            className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
            title="Edit"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            onClick={() => onDelete(deal)}
            className="p-1.5 rounded-lg text-[hsl(var(--muted-foreground))]/50 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Kanban column ─────────────────────────────────────────────────────────

function KanbanColumn({
  stage,
  deals,
  onAddDeal,
  onMoved,
  onEdit,
  onDelete,
}: {
  stage:    PipelineStage;
  deals:    DealWithLead[];
  onAddDeal: (stage: PipelineStage) => void;
  onMoved:  (d: DealWithLead) => void;
  onEdit:   (d: DealWithLead) => void;
  onDelete: (d: DealWithLead) => void;
}) {
  const conf         = STAGE_CONFIG[stage];
  const columnValue  = deals.reduce((s, d) => s + (d.value ?? 0), 0);
  const isWon        = stage === "closed_won";
  const isLost       = stage === "closed_lost";

  return (
    <div
      className="flex flex-col min-h-[500px] rounded-xl border"
      style={{
        background:  isWon  ? "rgba(16,185,129,0.03)"
                   : isLost ? "rgba(239,68,68,0.03)"
                   : "hsl(var(--muted))",
        borderColor: isWon  ? "rgba(16,185,129,0.18)"
                   : isLost ? "rgba(239,68,68,0.15)"
                   : "hsl(var(--border))",
      }}
    >
      {/* Column header */}
      <div
        className="flex items-center justify-between px-3 py-2.5 border-b"
        style={{ borderColor: isWon ? "rgba(16,185,129,0.15)" : isLost ? "rgba(239,68,68,0.12)" : "hsl(var(--border))" }}
      >
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full shrink-0 ${conf.dot}`} />
          <span className="text-xs font-semibold text-[hsl(var(--foreground))]/80">
            {conf.label}
          </span>
          {deals.length > 0 && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
              style={{
                background: "rgba(255,255,255,0.06)",
                color:      "hsl(var(--muted-foreground))",
              }}
            >
              {deals.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {columnValue > 0 && (
            <span className="text-[10px] font-semibold text-emerald-400/70 tabular-nums">
              {formatValue(columnValue)}
            </span>
          )}
          <button
            onClick={() => onAddDeal(stage)}
            className="p-1 rounded-md text-[hsl(var(--muted-foreground))]/40 hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
            title={`Add deal to ${conf.label}`}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Cards */}
      <div className="flex-1 p-2 space-y-2 overflow-y-auto">
        {deals.length === 0 ? (
          <button
            onClick={() => onAddDeal(stage)}
            className="w-full py-4 rounded-lg border border-dashed transition-colors text-xs flex items-center justify-center gap-1.5"
            style={{
              borderColor:  "rgba(255,255,255,0.07)",
              color:        "hsl(var(--muted-foreground))",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(99,102,241,0.35)";
              (e.currentTarget as HTMLButtonElement).style.color = "#a5b4fc";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(255,255,255,0.07)";
              (e.currentTarget as HTMLButtonElement).style.color = "hsl(var(--muted-foreground))";
            }}
          >
            <Plus className="w-3 h-3" />
            Add deal
          </button>
        ) : (
          deals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              onMoved={onMoved}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        )}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function PipelinePage() {
  const [deals, setDeals]             = useState<DealWithLead[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [modalOpen, setModalOpen]     = useState(false);
  const [editDeal, setEditDeal]       = useState<DealWithLead | null>(null);
  const [modalStage, setModalStage]   = useState<PipelineStage>("awareness");

  // ── Load ─────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDeals(await getDeals());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load deals.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const dealsByStage = useMemo(() => {
    const map: Record<PipelineStage, DealWithLead[]> = {
      awareness: [], interest: [], evaluation: [],
      negotiation: [], closed_won: [], closed_lost: [],
    };
    for (const d of deals) map[d.stage].push(d);
    return map;
  }, [deals]);

  const totalValue = useMemo(
    () => deals.reduce((s, d) => s + (d.value ?? 0), 0),
    [deals]
  );

  const wonValue = useMemo(
    () => deals.filter((d) => d.stage === "closed_won").reduce((s, d) => s + (d.value ?? 0), 0),
    [deals]
  );

  // ── Handlers ─────────────────────────────────────────────────────────────

  function handleSaved(saved: DealWithLead) {
    setDeals((prev) => {
      const idx = prev.findIndex((d) => d.id === saved.id);
      if (idx >= 0) {
        toast.success("Deal updated.");
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      toast.success(`"${saved.title}" added to pipeline.`);
      return [saved, ...prev];
    });
  }

  function handleMoved(updated: DealWithLead) {
    setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  }

  function openAdd(stage: PipelineStage = "awareness") {
    setEditDeal(null);
    setModalStage(stage);
    setModalOpen(true);
  }

  function openEdit(deal: DealWithLead) {
    setEditDeal(deal);
    setModalStage(deal.stage);
    setModalOpen(true);
  }

  function handleDelete(deal: DealWithLead) {
    const snapshot = { ...deal };
    let didUndo = false;

    setDeals((prev) => prev.filter((d) => d.id !== deal.id));

    const toastId = toast("Deal deleted", {
      description: snapshot.title,
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          didUndo = true;
          setDeals((prev) => {
            if (prev.some((d) => d.id === snapshot.id)) return prev;
            return [snapshot, ...prev];
          });
          toast.success(`"${snapshot.title}" restored.`, { id: toastId });
        },
      },
      onAutoClose: () => { if (!didUndo) commitDelete(); },
      onDismiss:   () => { if (!didUndo) commitDelete(); },
    });

    async function commitDelete() {
      try {
        await deleteDeal(snapshot.id);
      } catch {
        setDeals((prev) => {
          if (prev.some((d) => d.id === snapshot.id)) return prev;
          return [snapshot, ...prev];
        });
        toast.error(`Couldn't delete "${snapshot.title}". It's been restored.`);
      }
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <TopBar
        title="Pipeline"
        subtitle={loading ? "Loading…" : `${deals.length} deal${deals.length === 1 ? "" : "s"}`}
      />
      <PageWrapper>
        <div className="bg-ambient min-h-full">
          <div className="p-6 space-y-5 max-w-[1600px]">

            {/* ── Toolbar ───────────────────────────────────────────── */}
            <FadeIn>
              <div className="flex items-center justify-between gap-4 flex-wrap">

                {/* Summary pills */}
                <div className="flex items-center gap-3 flex-wrap">
                  {!loading && (
                    <>
                      <div
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold"
                        style={{
                          background: "rgba(99,102,241,0.10)",
                          border:     "1px solid rgba(99,102,241,0.20)",
                          color:      "#a5b4fc",
                        }}
                      >
                        <DollarSign className="w-3 h-3" />
                        Pipeline: {formatValue(totalValue)}
                      </div>
                      {wonValue > 0 && (
                        <div
                          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold"
                          style={{
                            background: "rgba(16,185,129,0.10)",
                            border:     "1px solid rgba(16,185,129,0.20)",
                            color:      "#34d399",
                          }}
                        >
                          <TrendingUp className="w-3 h-3" />
                          Won: {formatValue(wonValue)}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Add Deal */}
                <button
                  onClick={() => openAdd()}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold shrink-0 transition-all hover:opacity-90 active:scale-[0.98]"
                  style={{
                    background: "linear-gradient(135deg, #6366f1, #4f46e5)",
                    color:      "#fff",
                    boxShadow:  "0 2px 12px rgba(99,102,241,0.35)",
                  }}
                >
                  <Plus className="w-4 h-4" />
                  Add Deal
                </button>
              </div>
            </FadeIn>

            {/* ── Error ────────────────────────────────────────────── */}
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

            {/* ── Kanban board ─────────────────────────────────────── */}
            <FadeIn delay={0.08}>
              {loading ? (
                /* Skeleton */
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                  {STAGE_ORDER.map((s) => (
                    <div
                      key={s}
                      className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] min-h-[500px] animate-pulse"
                    >
                      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[hsl(var(--border))]">
                        <div className="w-2 h-2 rounded-full bg-white/10" />
                        <div className="h-2.5 w-20 rounded-full bg-white/[0.07]" />
                      </div>
                      <div className="p-2 space-y-2">
                        {[70, 55].map((w, i) => (
                          <div key={i} className="rounded-xl bg-[hsl(var(--card))] p-3.5 space-y-2">
                            <div className="h-3 rounded-full bg-white/[0.07]" style={{ width: `${w}%` }} />
                            <div className="h-2 rounded-full bg-white/[0.04]" style={{ width: "45%" }} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                  {STAGE_ORDER.map((stage) => (
                    <KanbanColumn
                      key={stage}
                      stage={stage}
                      deals={dealsByStage[stage]}
                      onAddDeal={openAdd}
                      onMoved={handleMoved}
                      onEdit={openEdit}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              )}
            </FadeIn>

          </div>
        </div>
      </PageWrapper>

      {/* Deal Modal */}
      <DealModal
        open={modalOpen}
        deal={editDeal}
        initialStage={modalStage}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </>
  );
}

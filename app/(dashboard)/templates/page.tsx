"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import { TopBar } from "@/components/layout/TopBar";
import { PageWrapper, FadeIn } from "@/components/shared/PageWrapper";
import { TemplateModal } from "@/components/templates/TemplateModal";
import { UseTemplateModal } from "@/components/templates/UseTemplateModal";
import {
  CATEGORY_STYLES,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
} from "@/components/templates/TemplateModal";
import {
  getTemplates,
  deleteTemplate,
  incrementUseCount,
} from "@/lib/supabase/templates";
import type { Template, TemplateCategory } from "@/types";
import {
  FileText, Plus, Search, Copy, Pencil, Trash2,
  Loader2, AlertCircle, Tag, CheckCheck, Zap,
} from "lucide-react";

// ── Relative time ─────────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1)  return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── Copy-to-clipboard helper ───────────────────────────────────────────────

async function copyText(text: string): Promise<void> {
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

// ── Empty state ────────────────────────────────────────────────────────────

function EmptyState({
  filtered,
  onNew,
}: {
  filtered: boolean;
  onNew: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4"
        style={{
          background: "rgba(99,102,241,0.10)",
          border:     "1px solid rgba(99,102,241,0.20)",
        }}
      >
        <FileText className="w-6 h-6 text-indigo-400" />
      </div>
      <p className="text-sm font-semibold text-[hsl(var(--foreground))]">
        {filtered ? "No matching templates" : "No templates yet"}
      </p>
      <p className="text-xs text-[hsl(var(--muted-foreground))]/60 mt-1 max-w-[220px] leading-relaxed">
        {filtered
          ? "Try a different search or category filter."
          : "Create your first reusable template to speed up outreach."}
      </p>
      {!filtered && (
        <button
          onClick={onNew}
          className="mt-5 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold"
          style={{
            background: "linear-gradient(135deg, #6366f1, #4f46e5)",
            color:      "#fff",
            boxShadow:  "0 2px 12px rgba(99,102,241,0.35)",
          }}
        >
          <Plus className="w-4 h-4" />
          Create First Template
        </button>
      )}
    </div>
  );
}

// ── Template card ──────────────────────────────────────────────────────────

function TemplateCard({
  template,
  onEdit,
  onDelete,
  onCopy,
  onUse,
}: {
  template: Template;
  onEdit:   (t: Template) => void;
  onDelete: (t: Template) => void;
  onCopy:   (t: Template) => void;
  onUse:    (t: Template) => void;
}) {
  const s = CATEGORY_STYLES[template.category];

  return (
    <div
      className="group flex flex-col rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden hover:border-indigo-500/30 transition-all duration-200"
      style={{
        boxShadow: "0 1px 3px rgba(0,0,0,0.4), 0 3px 10px rgba(0,0,0,0.3)",
      }}
    >
      {/* Top accent bar */}
      <div
        className="h-[3px] w-full shrink-0"
        style={{ background: "linear-gradient(90deg, #6366f1 0%, #4f46e5 60%, transparent 100%)", opacity: 0.5 }}
      />

      <div className="p-5 flex flex-col flex-1">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center"
              style={{
                background: "rgba(99,102,241,0.12)",
                border:     "1px solid rgba(99,102,241,0.22)",
              }}
            >
              <FileText className="w-4 h-4 text-indigo-400" />
            </div>
            <h3 className="text-sm font-semibold text-[hsl(var(--foreground))] leading-tight truncate">
              {template.title}
            </h3>
          </div>
          <span
            className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${s.pill}`}
          >
            {CATEGORY_LABELS[template.category]}
          </span>
        </div>

        {/* Subject */}
        {template.subject && (
          <p className="text-xs text-[hsl(var(--muted-foreground))]/60 mb-2 truncate">
            <span className="text-[hsl(var(--muted-foreground))]/40 font-medium">Subject: </span>
            {template.subject}
          </p>
        )}

        {/* Body preview */}
        <p className="text-xs text-[hsl(var(--muted-foreground))]/70 leading-relaxed line-clamp-3 mb-3 flex-1">
          {template.body}
        </p>

        {/* Tags */}
        {template.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mb-3">
            {template.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[10px] text-[hsl(var(--muted-foreground))]/55"
              >
                <Tag className="w-2 h-2 opacity-50" />
                {tag}
              </span>
            ))}
            {template.tags.length > 4 && (
              <span className="text-[10px] text-[hsl(var(--muted-foreground))]/40">
                +{template.tags.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Footer */}
        <div
          className="flex items-center justify-between pt-3 mt-auto"
          style={{ borderTop: "1px solid hsl(var(--border))" }}
        >
          <div className="flex items-center gap-3">
            {/* Use */}
            <button
              onClick={() => onUse(template)}
              className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-semibold transition-colors"
              title="Use on a lead"
            >
              <Zap className="w-3 h-3" />
              Use
            </button>
            {/* Copy */}
            <button
              onClick={() => onCopy(template)}
              className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]/55 hover:text-indigo-400 transition-colors"
              title="Copy body to clipboard"
            >
              <Copy className="w-3 h-3" />
              Copy
            </button>
            {/* Edit */}
            <button
              onClick={() => onEdit(template)}
              className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]/55 hover:text-amber-400 transition-colors"
              title="Edit template"
            >
              <Pencil className="w-3 h-3" />
              Edit
            </button>
            {/* Delete */}
            <button
              onClick={() => onDelete(template)}
              className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]/55 hover:text-rose-400 transition-colors"
              title="Delete template"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-[hsl(var(--muted-foreground))]/40">
            {template.use_count > 0 && (
              <span className="flex items-center gap-0.5">
                <CheckCheck className="w-2.5 h-2.5" />
                {template.use_count}×
              </span>
            )}
            <span>{relativeTime(template.updated_at)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Skeleton card ──────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden">
      <div className="h-[3px] w-full bg-indigo-500/10" />
      <div className="p-5 space-y-3 animate-pulse">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/[0.06]" />
          <div className="h-3 rounded-full bg-white/[0.07] flex-1" />
          <div className="h-4 w-20 rounded-full bg-white/[0.05]" />
        </div>
        <div className="h-2.5 rounded-full bg-white/[0.05] w-3/4" />
        <div className="space-y-1.5">
          <div className="h-2 rounded-full bg-white/[0.04] w-full" />
          <div className="h-2 rounded-full bg-white/[0.04] w-5/6" />
          <div className="h-2 rounded-full bg-white/[0.04] w-4/6" />
        </div>
        <div className="pt-3 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
          <div className="flex gap-3">
            <div className="h-2.5 w-10 rounded-full bg-white/[0.05]" />
            <div className="h-2.5 w-8 rounded-full bg-white/[0.05]" />
          </div>
          <div className="h-2 w-12 rounded-full bg-white/[0.04]" />
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

const ALL_CATEGORIES: { id: TemplateCategory | "all"; label: string }[] = [
  { id: "all",  label: "All" },
  ...CATEGORY_OPTIONS.map((o) => ({ id: o.value, label: o.label })),
];

export default function TemplatesPage() {
  const [templates, setTemplates]       = useState<Template[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [search, setSearch]             = useState("");
  const [activeCategory, setCategory]   = useState<TemplateCategory | "all">("all");
  const [modalOpen, setModalOpen]       = useState(false);
  const [editTemplate, setEditTemplate] = useState<Template | null>(null);
  const [copiedId, setCopiedId]         = useState<string | null>(null);
  const [useTemplate, setUseTemplate]   = useState<Template | null>(null);

  // ── Load ─────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTemplates(await getTemplates());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load templates.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const visible = useMemo(() => {
    let list = templates;
    if (activeCategory !== "all") {
      list = list.filter((t) => t.category === activeCategory);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.body.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
          (t.subject ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [templates, activeCategory, search]);

  const isFiltered = activeCategory !== "all" || search.trim().length > 0;

  // ── Handlers ─────────────────────────────────────────────────────────────

  function handleSaved(saved: Template) {
    setTemplates((prev) => {
      const idx = prev.findIndex((t) => t.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        toast.success("Template updated.");
        return copy;
      }
      toast.success(`"${saved.title}" created.`);
      return [saved, ...prev];
    });
  }

  function openNew()  { setEditTemplate(null); setModalOpen(true); }
  function openEdit(t: Template) { setEditTemplate(t); setModalOpen(true); }

  async function handleCopy(t: Template) {
    try {
      await copyText(t.body);
      setCopiedId(t.id);
      setTimeout(() => setCopiedId((cur) => (cur === t.id ? null : cur)), 2000);
      toast.success("Copied to clipboard.");
      // Increment use count fire-and-forget
      incrementUseCount(t.id)
        .then(() => {
          setTemplates((prev) =>
            prev.map((tmpl) =>
              tmpl.id === t.id ? { ...tmpl, use_count: tmpl.use_count + 1 } : tmpl
            )
          );
        })
        .catch(() => {});
    } catch {
      toast.error("Couldn't copy — please try manually.");
    }
  }

  function handleDelete(t: Template) {
    // Optimistic removal with undo toast
    setTemplates((prev) => prev.filter((tmpl) => tmpl.id !== t.id));
    let didUndo = false;

    const toastId = toast("Template deleted", {
      description: t.title,
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          didUndo = true;
          setTemplates((prev) => {
            if (prev.some((tmpl) => tmpl.id === t.id)) return prev;
            return [t, ...prev];
          });
          toast.success(`"${t.title}" restored.`, { id: toastId });
        },
      },
      onAutoClose: () => { if (!didUndo) commitDelete(); },
      onDismiss:   () => { if (!didUndo) commitDelete(); },
    });

    async function commitDelete() {
      try {
        await deleteTemplate(t.id);
      } catch {
        setTemplates((prev) => {
          if (prev.some((tmpl) => tmpl.id === t.id)) return prev;
          return [t, ...prev];
        });
        toast.error(`Couldn't delete "${t.title}". It's been restored.`);
      }
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <TopBar
        title="Templates"
        subtitle={
          loading
            ? "Loading…"
            : `${templates.length} template${templates.length === 1 ? "" : "s"}`
        }
      />
      <PageWrapper>
        <div className="bg-ambient min-h-full">
          <div className="p-6 space-y-5 max-w-[1400px]">

            {/* ── Toolbar ───────────────────────────────────────────── */}
            <FadeIn>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">

                {/* Left: search + category chips */}
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  {/* Search */}
                  <div
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm w-full sm:w-64"
                    style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}
                  >
                    <Search className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]/60 shrink-0" />
                    <input
                      className="bg-transparent outline-none text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]/50 text-sm w-full"
                      placeholder="Search templates…"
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

                  {/* Category chips */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {ALL_CATEGORIES.map((c) => {
                      const active = activeCategory === c.id;
                      return (
                        <button
                          key={c.id}
                          onClick={() => setCategory(c.id as TemplateCategory | "all")}
                          className="px-2.5 py-1 rounded-full text-xs font-medium transition-all"
                          style={{
                            background: active ? "rgba(99,102,241,0.15)" : "transparent",
                            border:     active ? "1px solid rgba(99,102,241,0.35)" : "1px solid hsl(var(--border))",
                            color:      active ? "#a5b4fc" : "hsl(var(--muted-foreground))",
                          }}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* New Template */}
                <button
                  onClick={openNew}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold shrink-0 transition-all hover:opacity-90 active:scale-[0.98]"
                  style={{
                    background: "linear-gradient(135deg, #6366f1, #4f46e5)",
                    color:      "#fff",
                    boxShadow:  "0 2px 12px rgba(99,102,241,0.35)",
                  }}
                >
                  <Plus className="w-4 h-4" />
                  New Template
                </button>
              </div>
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

            {/* ── Count ─────────────────────────────────────────────── */}
            {!loading && !error && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))]/60">
                  {visible.length} {visible.length === 1 ? "template" : "templates"}
                  {isFiltered ? " matched" : " total"}
                </span>
              </div>
            )}

            {/* ── Grid ──────────────────────────────────────────────── */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <FadeIn key={i} delay={i * 0.06}>
                    <SkeletonCard />
                  </FadeIn>
                ))}
              </div>
            ) : visible.length === 0 ? (
              <FadeIn>
                <EmptyState filtered={isFiltered} onNew={openNew} />
              </FadeIn>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {visible.map((t, i) => (
                  <FadeIn key={t.id} delay={i * 0.05}>
                    <TemplateCard
                      template={t}
                      onEdit={openEdit}
                      onDelete={handleDelete}
                      onCopy={handleCopy}
                      onUse={(t) => setUseTemplate(t)}
                    />
                  </FadeIn>
                ))}
              </div>
            )}

          </div>
        </div>
      </PageWrapper>

      {/* Edit / Create Modal */}
      <TemplateModal
        open={modalOpen}
        template={editTemplate}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />

      {/* Use Template Modal */}
      <UseTemplateModal
        open={Boolean(useTemplate)}
        templates={templates}
        initialTemplate={useTemplate}
        onClose={() => setUseTemplate(null)}
      />
    </>
  );
}

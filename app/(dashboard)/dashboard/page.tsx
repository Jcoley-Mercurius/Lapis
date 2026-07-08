"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/layout/TopBar";
import { StatCard } from "@/components/shared/StatCard";
import { PageWrapper, FadeIn } from "@/components/shared/PageWrapper";
import { useLeadStats } from "@/lib/hooks/useLeadStats";
import { getRecentActivities } from "@/lib/supabase/activities";
import type { ActivityWithLead } from "@/lib/supabase/activities";
import { getWarmLeads } from "@/lib/supabase/leads";
import type { Lead } from "@/types";
import { LeadDetailPanel } from "@/components/outreach/LeadDetailPanel";
import type { LucideIcon } from "lucide-react";
import {
  Users,
  TrendingUp,
  Calendar,
  DollarSign,
  Mail,
  CheckCircle,
  Flame,
  ArrowRight,
  Lightbulb,
  Target,
  Clock,
  Star,
  GitMerge,
  BarChart3,
  Zap,
  Sparkles,
  PlusCircle,
  Leaf,
  Droplets,
  Wind,
  Tag,
  Activity,
  ExternalLink,
  CheckCheck,
} from "lucide-react";

/* ── Static lookup data ──────────────────────────────────────────────── */
// suggestions are now computed dynamically inside the component (see useMemo below)

/* Niche rows — icon map for known niches; unknown niches fall back to Tag */
const NICHE_ICONS: Record<string, { icon: LucideIcon; iconColor: string; iconBg: string }> = {
  "Lawn & Landscaping": { icon: Leaf,      iconColor: "text-emerald-400", iconBg: "bg-emerald-500/10" },
  "Pool Service":        { icon: Droplets,  iconColor: "text-sky-400",     iconBg: "bg-sky-500/10"     },
  "HVAC":                { icon: Wind,      iconColor: "text-blue-400",    iconBg: "bg-blue-500/10"    },
  "Cleaning Services":   { icon: Sparkles,  iconColor: "text-amber-400",   iconBg: "bg-amber-500/10"   },
};

const NICHE_FALLBACK = { icon: Tag, iconColor: "text-stone-400", iconBg: "bg-stone-500/10" };

/* Status display maps — kept local to avoid coupling to the Outreach page */
const STATUS_LABELS: Record<string, string> = {
  new:               "New",
  contacted:         "Contacted",
  responded:         "Responded",
  meeting_scheduled: "Meeting Set",
  proposal_sent:     "Proposal Sent",
  closed_won:        "Won ✓",
  closed_lost:       "Lost",
  nurture:           "Nurture",
};

const STATUS_PILLS: Record<string, string> = {
  new:               "bg-stone-500/15 text-stone-300  border-stone-600/25",
  contacted:         "bg-amber-500/15  text-amber-300  border-amber-600/25",
  responded:         "bg-cyan-500/15   text-cyan-300   border-cyan-600/25",
  meeting_scheduled: "bg-violet-500/15 text-violet-300 border-violet-600/25",
  proposal_sent:     "bg-orange-500/15 text-orange-300 border-orange-600/25",
  closed_won:        "bg-emerald-500/15 text-emerald-300 border-emerald-600/25",
  closed_lost:       "bg-rose-500/15   text-rose-300   border-rose-600/25",
  nurture:           "bg-yellow-500/15 text-yellow-300 border-yellow-600/25",
};

/* ── Helpers ─────────────────────────────────────────────────────────── */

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

/**
 * Response rate = leads that progressed past "contacted"
 *   ÷ all leads that were ever contacted (denominator).
 *
 * Numerator:   responded + meeting_scheduled + proposal_sent + closed_won
 * Denominator: numerator + contacted + closed_lost
 *
 * Returns a whole-number percentage string like "42%" or "0%" when no data.
 */
function calcResponseRate(byStatus: Partial<Record<string, number>>): string {
  const get = (k: string) => byStatus[k] ?? 0;
  const num =
    get("responded") +
    get("meeting_scheduled") +
    get("proposal_sent") +
    get("closed_won");
  const denom =
    num +
    get("contacted") +
    get("closed_lost");
  if (denom === 0) return "0%";
  return `${Math.round((num / denom) * 100)}%`;
}

/* ── Badge / priority style maps ─────────────────────────────────────── */

const priorityStyle = {
  high: {
    badge:  "text-rose-400 bg-rose-500/10 border border-rose-600/30",
    strip:  "border-l-rose-500",
    iconBg: "bg-rose-500/10 border border-rose-600/30",
    icon:   "text-rose-400",
    label:  "Urgent",
  },
  med: {
    badge:  "text-amber-400 bg-amber-500/10 border border-amber-600/30",
    strip:  "border-l-amber-500",
    iconBg: "bg-amber-500/10 border border-amber-600/30",
    icon:   "text-amber-400",
    label:  "Action",
  },
};

/* Quick Actions definition — icon color at rest + at hover */
const quickActions = [
  { label: "Add New Lead",     icon: Users,       restColor: "text-amber-600",   activeColor: "text-amber-400"   },
  { label: "Log Outreach",     icon: Mail,        restColor: "text-orange-700",  activeColor: "text-orange-400"  },
  { label: "New Template",     icon: CheckCircle, restColor: "text-emerald-700", activeColor: "text-emerald-400" },
  { label: "Schedule Meeting", icon: Calendar,    restColor: "text-rose-700",    activeColor: "text-rose-400"    },
  { label: "View Pipeline",    icon: GitMerge,    restColor: "text-stone-600",   activeColor: "text-stone-400"   },
];

/* ── Shared primitives ───────────────────────────────────────────────── */

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] overflow-hidden ${className}`}
      style={{
        boxShadow:
          "0 1px 3px rgba(0,0,0,0.5), 0 3px 10px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      {children}
    </div>
  );
}

/* ── Suggestion type ─────────────────────────────────────────────────── */

interface Suggestion {
  icon: React.ElementType;
  priority: "high" | "med";
  title: string;
  desc: string;
  cta: string;
  onAction: () => void;
}

function CardHeader({
  icon: Icon,
  iconBg,
  iconColor,
  title,
  right,
}: {
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div
      className="flex items-center justify-between px-5 py-3 border-b border-[hsl(var(--border))]"
      style={{ background: "hsl(var(--muted))" }}
    >
      <div className="flex items-center gap-2.5">
        <div className={`p-1.5 rounded-md ${iconBg}`}>
          <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
        </div>
        {/* Card titles: deliberately lighter / smaller than the page h2 */}
        <h3 className="text-[13px] font-medium tracking-wide text-[hsl(var(--foreground))]/80">
          {title}
        </h3>
      </div>
      {right}
    </div>
  );
}

/* ── Today / greeting ────────────────────────────────────────────────── */

function getTodayString() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month:   "long",
    day:     "numeric",
  });
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/* ── Page ────────────────────────────────────────────────────────────── */

export default function DashboardPage() {
  const { stats: liveStats, loading: statsLoading } = useLeadStats();
  const router = useRouter();

  // Recent Activity card — fetched on mount and re-polled every 30 s
  const [recentActivities, setRecentActivities]   = useState<ActivityWithLead[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);

  const refreshActivities = useCallback(async (showLoading = false) => {
    if (showLoading) setActivitiesLoading(true);
    try {
      const data = await getRecentActivities(5);
      setRecentActivities(data);
    } catch {
      // fail silently — activity table may not exist yet
    } finally {
      setActivitiesLoading(false);
    }
  }, []);

  useEffect(() => { refreshActivities(true); }, [refreshActivities]);

  useEffect(() => {
    const id = setInterval(() => refreshActivities(false), 30_000);
    return () => clearInterval(id);
  }, [refreshActivities]);

  // High Potential card
  const [warmLeads, setWarmLeads]   = useState<Lead[]>([]);
  const [warmLoading, setWarmLoading] = useState(true);

  // Lead Detail Panel (opened from High Potential rows)
  const [panelLead, setPanelLead]   = useState<Lead | null>(null);
  const [panelNiches, setPanelNiches] = useState<string[]>([]);

  useEffect(() => {
    getWarmLeads(3)
      .then(setWarmLeads)
      .catch(() => {})
      .finally(() => setWarmLoading(false));
  }, []);

  // Keep panelNiches in sync with warm leads (cheap — only 3 entries)
  useEffect(() => {
    const niches = Array.from(
      new Set(warmLeads.map((l) => l.niche).filter(Boolean) as string[])
    ).sort();
    setPanelNiches(niches);
  }, [warmLeads]);

  // Sync panel lead when warm leads refresh (status/details may have changed)
  const handlePanelUpdated = useCallback((updated: Lead) => {
    setWarmLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    setPanelLead((prev) => (prev?.id === updated.id ? updated : prev));
  }, []);

  const handlePanelDeleted = useCallback((id: string) => {
    setWarmLeads((prev) => prev.filter((l) => l.id !== id));
    setPanelLead(null);
  }, []);

  const handlePanelRestored = useCallback((lead: Lead) => {
    setWarmLeads((prev) => {
      if (prev.some((l) => l.id === lead.id)) return prev;
      return [lead, ...prev].slice(0, 3);
    });
  }, []);

  const stats = [
    {
      title:  "Total Leads",
      value:  statsLoading ? "—" : String(liveStats.total),
      icon:   Users,
      accent: "gold"    as const,
      trend:  { value: 0, label: "this week" },
    },
    {
      title:    "Active Pipeline",
      value:    statsLoading ? "—" : String(liveStats.activeCount),
      icon:     DollarSign,
      accent:   "emerald" as const,
      subtitle: "In progress",
    },
    {
      title:    "Outreach Sent",
      value:    statsLoading ? "—" : String(liveStats.thisWeek),
      icon:     Mail,
      accent:   "copper"  as const,
      subtitle: "This week",
    },
    {
      title:    "Response Rate",
      value:    statsLoading ? "—" : calcResponseRate(liveStats.byStatus),
      icon:     TrendingUp,
      accent:   "ruby"    as const,
      subtitle: "All time",
    },
    {
      title:    "Meetings Set",
      value:    statsLoading ? "—" : String(liveStats.byStatus?.meeting_scheduled ?? 0),
      icon:     Calendar,
      accent:   "silver"  as const,
      subtitle: "Active",
    },
    {
      title:    "Deals Won",
      value:    statsLoading ? "—" : String(liveStats.wonThisMonth),
      icon:     CheckCircle,
      accent:   "gold"    as const,
      subtitle: "This month",
    },
  ];

  // Pipeline Health — live counts from byStatus
  const livePipelineStages = [
    { stage: "New",          status: "new"               as const, dot: "bg-stone-500",   bar: "bg-stone-500"   },
    { stage: "Contacted",    status: "contacted"         as const, dot: "bg-amber-500",   bar: "bg-amber-500"   },
    { stage: "Responded",    status: "responded"         as const, dot: "bg-cyan-500",    bar: "bg-cyan-500"    },
    { stage: "Meeting Set",  status: "meeting_scheduled" as const, dot: "bg-violet-500",  bar: "bg-violet-500"  },
    { stage: "Proposal",     status: "proposal_sent"     as const, dot: "bg-orange-500",  bar: "bg-orange-500"  },
    { stage: "Won",          status: "closed_won"        as const, dot: "bg-emerald-500", bar: "bg-emerald-500" },
  ].map((s) => ({ ...s, count: liveStats.byStatus?.[s.status] ?? 0 }));

  const totalPipelineLeads = livePipelineStages.reduce((acc, s) => acc + s.count, 0);

  const dashSubtitle =
    liveStats.total === 0
      ? "Your pipeline is ready to build. Start with your first outreach."
      : liveStats.activeCount > 0
      ? `${liveStats.activeCount} lead${liveStats.activeCount === 1 ? "" : "s"} active in your pipeline.`
      : `${liveStats.total} lead${liveStats.total === 1 ? "" : "s"} tracked. Keep pushing.`;

  // ── Dynamic suggestions ─────────────────────────────────────────────────
  // Re-computed whenever stats change so the card always reflects current state.
  // Loading: return the 3 "evergreen" fallbacks so the card is never empty.

  const suggestions = useMemo<Suggestion[]>(() => {
    // Evergreen fallbacks — useful at any stage
    const createTemplate: Suggestion = {
      icon: Lightbulb,
      priority: "med",
      title: "Create an outreach template",
      desc: "Reusable copy saves time and keeps messaging consistent across niches.",
      cta: "New Template",
      onAction: () => router.push("/templates"),
    };
    const tagNiches: Suggestion = {
      icon: Target,
      priority: "med",
      title: "Tag leads by niche vertical",
      desc: "Labeling leads lets you surface which SWFL niches respond best.",
      cta: "View Leads",
      onAction: () => router.push("/outreach"),
    };
    const viewPipeline: Suggestion = {
      icon: GitMerge,
      priority: "med",
      title: "Review your pipeline",
      desc: "Check which leads are stalled and decide your next move.",
      cta: "Open Pipeline",
      onAction: () => router.push("/pipeline"),
    };

    if (statsLoading) {
      // Return quiet fallbacks while data loads — avoids flicker
      return [createTemplate, tagNiches, viewPipeline];
    }

    const result: Suggestion[] = [];

    // ── Priority conditions, evaluated in descending urgency ──────────────

    // 1. No leads at all — most important first action
    if (liveStats.total === 0) {
      result.push({
        icon: Zap,
        priority: "high",
        title: "Add your first lead",
        desc: "Drop in your first SWFL prospect and start tracking your outreach.",
        cta: "Add Lead",
        onAction: () => router.push("/outreach?action=add"),
      });
      result.push(createTemplate);
      result.push(tagNiches);
      return result;
    }

    // 2. Leads exist but none have been contacted yet
    if (liveStats.activeCount === 0) {
      result.push({
        icon: Mail,
        priority: "high",
        title: "Start contacting your leads",
        desc: `You have ${liveStats.total} lead${liveStats.total === 1 ? "" : "s"} but haven't reached out yet. Move the first one to Contacted.`,
        cta: "Open Outreach",
        onAction: () => router.push("/outreach"),
      });
      result.push(createTemplate);
      result.push(tagNiches);
      return result;
    }

    // 3. Wins this month — prompt follow-up while momentum is high
    if (liveStats.wonThisMonth > 0) {
      result.push({
        icon: CheckCheck,
        priority: "high",
        title: `Follow up on your ${liveStats.wonThisMonth} won deal${liveStats.wonThisMonth === 1 ? "" : "s"}`,
        desc: "Ask for a referral or case study while the relationship is fresh.",
        cta: "View Won Leads",
        onAction: () => router.push("/outreach"),
      });
    }

    // 4. Active pipeline — always useful to keep templating
    if (liveStats.activeCount > 0) {
      result.push({
        icon: Zap,
        priority: result.length === 0 ? "high" : "med",
        title: `Keep momentum on ${liveStats.activeCount} active lead${liveStats.activeCount === 1 ? "" : "s"}`,
        desc: "Log your next touch and update statuses to keep the pipeline moving.",
        cta: "Log Outreach",
        onAction: () => router.push("/outreach"),
      });
    }

    // 5. Fill remaining slots with evergreen suggestions
    const evergreen = [createTemplate, tagNiches, viewPipeline];
    for (const s of evergreen) {
      if (result.length >= 3) break;
      result.push(s);
    }

    return result.slice(0, 3);
  }, [liveStats, statsLoading, router]);


  return (
    <>
      <TopBar title="Dashboard" subtitle="Welcome back, Joshua" />
      <PageWrapper>
        <div className="bg-ambient min-h-full">
          <div className="p-6 pb-8 space-y-6 max-w-[1400px]">

            {/* ── Welcome header ─────────────────────────────────── */}
            <FadeIn>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[hsl(var(--muted-foreground))]/70 mb-2">
                    {getTodayString()}
                  </p>
                  {/*
                    Hierarchy:
                    - Page h1 in TopBar = 17px medium (nav label)
                    - Page greeting = 2rem bold display (dominant)
                    - Card titles    = 13px medium/0.80 opacity (clearly subordinate)
                  */}
                  <h2 className="font-display text-[2rem] font-bold leading-[1.15] tracking-tight">
                    <span className="gradient-text">{getGreeting()}</span>
                    <span className="text-[hsl(var(--foreground))]">, Joshua</span>
                  </h2>
                  <p className="text-[13px] text-[hsl(var(--muted-foreground))]/75 mt-2 leading-relaxed">
                    {dashSubtitle}
                  </p>
                </div>
                <div
                  className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-full"
                  style={{
                    border: "1px solid rgba(245, 158, 11, 0.25)",
                    background: "rgba(120, 53, 15, 0.22)",
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-xs font-semibold text-amber-400">SWFL Phase 1</span>
                </div>
              </div>
              {/* Thin gold separator */}
              <div
                className="h-px mt-5"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(245,158,11,0.28) 0%, rgba(245,158,11,0.10) 40%, transparent 100%)",
                }}
              />
            </FadeIn>

            {/* ── Stat cards ─────────────────────────────────────── */}
            <section>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {stats.map((stat, i) => (
                  <StatCard key={stat.title} {...stat} index={i} />
                ))}
              </div>
            </section>

            {/* ── Main 2-col layout ──────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

              {/* Left — 2/3 */}
              <div className="lg:col-span-2 space-y-5">

                {/* Smart Suggestions */}
                <FadeIn delay={0.14}>
                  <Card>
                    <CardHeader
                      icon={Lightbulb}
                      iconBg="bg-amber-500/10 border border-amber-600/25"
                      iconColor="text-amber-400"
                      title="Smart Suggestions"
                      right={
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))]/60">
                          <Sparkles className="w-3 h-3 text-amber-500/40" />
                          Next Actions
                        </span>
                      }
                    />
                    <div className="divide-y divide-[hsl(var(--border))]">
                      {suggestions.map((s, i) => {
                        const p = priorityStyle[s.priority];
                        const Icon = s.icon;
                        return (
                          <div
                            key={i}
                            onClick={s.onAction}
                            className={`group flex items-start gap-4 px-5 py-4 hover:bg-white/[0.025] transition-colors border-l-[3px] cursor-pointer ${p.strip}`}
                          >
                            <div className={`p-2 rounded-lg mt-0.5 shrink-0 ${p.iconBg}`}>
                              <Icon className={`w-3.5 h-3.5 ${p.icon}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <p className="text-sm font-semibold text-[hsl(var(--foreground))]">
                                  {s.title}
                                </p>
                                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${p.badge}`}>
                                  {p.label}
                                </span>
                              </div>
                              <p className="text-xs text-[hsl(var(--muted-foreground))]/75 leading-relaxed">
                                {s.desc}
                              </p>
                            </div>
                            {/* Always visible on mobile; fades in on hover for desktop */}
                            <span
                              aria-hidden="true"
                              className="shrink-0 flex items-center gap-1 text-xs font-semibold text-amber-400 mt-0.5 whitespace-nowrap opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity pointer-events-none"
                            >
                              {s.cta}
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </FadeIn>

                {/* Pipeline Health */}
                <FadeIn delay={0.20}>
                  <Card>
                    <CardHeader
                      icon={BarChart3}
                      iconBg="bg-amber-500/10 border border-amber-600/25"
                      iconColor="text-amber-400"
                      title="Pipeline Health"
                      right={
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[hsl(var(--foreground))]">
                            {totalPipelineLeads}
                          </span>
                          <span className="text-[10px] font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))]/60">
                            total leads
                          </span>
                        </div>
                      }
                    />
                    <div className="px-5 py-4 space-y-3">
                      {livePipelineStages.map((stage) => {
                        const pct =
                          totalPipelineLeads > 0
                            ? Math.round((stage.count / totalPipelineLeads) * 100)
                            : 0;
                        const isEmpty = totalPipelineLeads === 0;
                        return (
                          <div key={stage.stage} className="flex items-center gap-3">
                            {/* Stage dot — dimmed when empty */}
                            <div
                              className={`w-2 h-2 rounded-full shrink-0 ${stage.dot}`}
                              style={{ opacity: isEmpty ? 0.35 : 1 }}
                            />
                            {/* Stage name */}
                            <span
                              className="text-xs font-medium w-20 shrink-0"
                              style={{
                                color: isEmpty
                                  ? "hsl(var(--muted-foreground))"
                                  : "hsl(var(--foreground))",
                                opacity: isEmpty ? 0.55 : 0.8,
                              }}
                            >
                              {stage.stage}
                            </span>
                            {/* Track */}
                            <div className="flex-1 overflow-hidden" style={{ height: "6px" }}>
                              {isEmpty ? (
                                /* Ghost dashed track — same language as Niche Snapshot */
                                <div
                                  className="h-full w-full rounded-full"
                                  style={{
                                    background: "rgba(255,255,255,0.04)",
                                    border: "1px dashed rgba(255,255,255,0.09)",
                                  }}
                                />
                              ) : (
                                <div className="h-full rounded-full bg-white/5 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-700 ${stage.bar}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                            {/* Count */}
                            <span
                              className="text-[10px] font-mono w-5 text-right shrink-0 tabular-nums"
                              style={{
                                color: "hsl(var(--muted-foreground))",
                                opacity: isEmpty ? 0.30 : 0.60,
                              }}
                            >
                              {stage.count}
                            </span>
                          </div>
                        );
                      })}
                      {/* Empty state nudge */}
                      {totalPipelineLeads === 0 && (
                        <div
                          className="mt-1 flex items-center gap-2 px-3 py-2.5 rounded-lg"
                          style={{ border: "1px dashed rgba(245,158,11,0.15)" }}
                        >
                          <BarChart3 className="w-3.5 h-3.5 text-amber-600/35 shrink-0" />
                          <p className="text-[11px] text-[hsl(var(--muted-foreground))]/40 font-medium">
                            Stages will light up as leads move through your pipeline.
                          </p>
                        </div>
                      )}
                    </div>
                  </Card>
                </FadeIn>

                {/* Recent Activity */}
                <FadeIn delay={0.26}>
                  <Card>
                    <CardHeader
                      icon={Clock}
                      iconBg="bg-stone-500/10 border border-stone-600/25"
                      iconColor="text-stone-400"
                      title="Recent Activity"
                      right={
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))]/40">
                          Last 5 events
                        </span>
                      }
                    />
                    <div className="px-5 py-2 divide-y divide-[hsl(var(--border))]">
                      {activitiesLoading ? (
                        /* Loading skeleton */
                        Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="flex items-center gap-3 py-3.5 animate-pulse">
                            <div className="w-2 h-2 rounded-full bg-white/10 shrink-0" />
                            <div className="flex-1 space-y-1.5">
                              <div className="h-2.5 rounded-full bg-white/[0.07]" style={{ width: "60%" }} />
                              <div className="h-2 rounded-full bg-white/[0.04]" style={{ width: "40%" }} />
                            </div>
                            <div className="h-2 w-10 rounded-full bg-white/[0.05] shrink-0" />
                          </div>
                        ))
                      ) : recentActivities.length === 0 ? (
                        /* Empty state */
                        <div className="py-8 flex flex-col items-center gap-2.5 text-center">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center"
                            style={{ background: "rgba(255,255,255,0.04)", border: "1px dashed rgba(255,255,255,0.10)" }}
                          >
                            <Activity className="w-4 h-4 text-[hsl(var(--muted-foreground))]/30" />
                          </div>
                          <p className="text-xs text-[hsl(var(--muted-foreground))]/40 font-medium max-w-[180px] leading-relaxed">
                            Activity will appear here as you update lead statuses.
                          </p>
                        </div>
                      ) : (
                        recentActivities.map((item) => {
                          const businessName = item.leads?.business_name ?? "Unknown lead";
                          const isStatus = item.type === "status_change";
                          return (
                            <div key={item.id} className="flex items-start gap-3 py-3.5">
                              <div
                                className="w-2 h-2 rounded-full mt-1.5 shrink-0 ring-2"
                                style={{
                                  background:  isStatus ? "rgba(245,158,11,0.70)" : "rgba(148,163,184,0.45)",
                                  ringColor:   isStatus ? "rgba(245,158,11,0.15)" : "rgba(255,255,255,0.06)",
                                  // Tailwind ring can't do dynamic colors, use box-shadow
                                  boxShadow: isStatus
                                    ? "0 0 0 3px rgba(245,158,11,0.12)"
                                    : "0 0 0 3px rgba(255,255,255,0.05)",
                                }}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-[13px] font-medium text-[hsl(var(--foreground))]/85 truncate leading-tight">
                                  {businessName}
                                </p>
                                <p className="text-xs text-[hsl(var(--muted-foreground))]/60 mt-0.5 leading-snug">
                                  {item.body}
                                </p>
                              </div>
                              <span className="text-[11px] text-[hsl(var(--muted-foreground))]/40 shrink-0 mt-0.5 whitespace-nowrap">
                                {relativeTime(item.created_at)}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </Card>
                </FadeIn>
              </div>

              {/* Right — 1/3 */}
              <div className="space-y-5">

                {/* Niche Snapshot — live data */}
                <FadeIn delay={0.17}>
                  <Card>
                    <CardHeader
                      icon={Flame}
                      iconBg="bg-rose-500/10 border border-rose-600/25"
                      iconColor="text-rose-400"
                      title="Niche Snapshot"
                      right={
                        statsLoading ? null : (
                          <span className="text-[10px] font-semibold tabular-nums text-[hsl(var(--muted-foreground))]/40 uppercase tracking-widest">
                            {liveStats.byNiche.length} niches
                          </span>
                        )
                      }
                    />
                    <div className="px-5 py-4 space-y-3">
                      {statsLoading ? (
                        /* Loading skeleton */
                        Array.from({ length: 4 }).map((_, i) => (
                          <div key={i} className="flex items-center gap-3 animate-pulse">
                            <div className="w-6 h-6 rounded-md bg-white/[0.06] shrink-0" />
                            <div className="flex-1 space-y-1.5">
                              <div className="h-2 rounded-full bg-white/[0.07]" style={{ width: `${55 + i * 10}%` }} />
                              <div className="h-1.5 rounded-full bg-white/[0.04] w-full" />
                            </div>
                            <div className="h-2 w-4 rounded-full bg-white/[0.05] shrink-0" />
                          </div>
                        ))
                      ) : liveStats.byNiche.length === 0 ? (
                        /* Empty state */
                        <>
                          {/* Ghost preview rows for visual context */}
                          {["Lawn & Landscaping", "Pool Service", "HVAC", "Cleaning Services"].map((label) => {
                            const n = NICHE_ICONS[label] ?? NICHE_FALLBACK;
                            const NicheIcon = n.icon;
                            return (
                              <div key={label} className="flex items-center gap-3 opacity-30">
                                <div className={`p-1.5 rounded-md shrink-0 ${n.iconBg}`}>
                                  <NicheIcon className={`w-3 h-3 ${n.iconColor}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-[hsl(var(--foreground))]/60 truncate mb-1">
                                    {label}
                                  </p>
                                  <div
                                    className="h-1 rounded-full w-full"
                                    style={{ background: "rgba(255,255,255,0.05)", border: "1px dashed rgba(255,255,255,0.08)" }}
                                  />
                                </div>
                                <span className="text-[10px] font-mono text-[hsl(var(--muted-foreground))]/35 shrink-0 tabular-nums">0</span>
                              </div>
                            );
                          })}
                          <div
                            className="mt-4 flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer group/cta hover:bg-amber-500/[0.06] transition-colors"
                            style={{ border: "1px dashed rgba(245,158,11,0.18)" }}
                          >
                            <PlusCircle className="w-3.5 h-3.5 text-amber-500/40 group-hover/cta:text-amber-400 transition-colors shrink-0" />
                            <p className="text-xs text-amber-500/50 group-hover/cta:text-amber-400/80 transition-colors font-medium">
                              Add your first leads to track niche performance
                            </p>
                          </div>
                        </>
                      ) : (
                        /* Live niche rows */
                        (() => {
                          const maxCount = liveStats.byNiche[0]?.count ?? 1;
                          return liveStats.byNiche.map(({ niche, count }) => {
                            const n = NICHE_ICONS[niche] ?? NICHE_FALLBACK;
                            const NicheIcon = n.icon;
                            const pct = Math.round((count / maxCount) * 100);
                            return (
                              <div key={niche} className="flex items-center gap-3">
                                <div className={`p-1.5 rounded-md shrink-0 ${n.iconBg}`}>
                                  <NicheIcon className={`w-3 h-3 ${n.iconColor}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-[hsl(var(--foreground))]/80 truncate mb-1">
                                    {niche}
                                  </p>
                                  <div className="h-1 rounded-full bg-white/[0.05] overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all duration-700 ${n.iconColor.replace("text-", "bg-")}`}
                                      style={{ width: `${pct}%`, opacity: 0.55 }}
                                    />
                                  </div>
                                </div>
                                <span className="text-[10px] font-mono font-semibold text-[hsl(var(--muted-foreground))]/55 shrink-0 tabular-nums w-4 text-right">
                                  {count}
                                </span>
                              </div>
                            );
                          });
                        })()
                      )}
                    </div>
                  </Card>
                </FadeIn>

                {/* Quick Actions — improved hover interaction */}
                <FadeIn delay={0.23}>
                  <Card>
                    <CardHeader
                      icon={Star}
                      iconBg="bg-amber-500/10 border border-amber-600/25"
                      iconColor="text-amber-400"
                      title="Quick Actions"
                    />
                    <div className="px-3 py-2">
                      {quickActions.map(({ label, icon: Icon, restColor, activeColor }, i) => (
                        <div key={label}>
                          <button
                            className={`
                              group/btn w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm
                              text-[hsl(var(--muted-foreground))]/60
                              hover:text-[hsl(var(--foreground))]
                              hover:bg-white/[0.04]
                              transition-all text-left
                              border-l-2 border-transparent
                              hover:border-amber-500/40
                              hover:translate-x-0.5
                            `}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors duration-150
                                ${restColor}
                                group-hover/btn:${activeColor}
                              `}
                            />
                            <span className="flex-1 font-medium">{label}</span>
                            <ArrowRight
                              className="w-3 h-3 opacity-0 group-hover/btn:opacity-70 transition-all
                                -translate-x-1 group-hover/btn:translate-x-0 text-amber-400"
                            />
                          </button>
                          {/* Thin separator between rows — not after the last one */}
                          {i < quickActions.length - 1 && (
                            <div
                              className="mx-3"
                              style={{
                                height: "1px",
                                background:
                                  "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.05) 20%, rgba(255,255,255,0.05) 80%, transparent 100%)",
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                </FadeIn>

                {/* High Potential — warm leads, most recently contacted */}
                <FadeIn delay={0.29}>
                  <div
                    className="rounded-xl overflow-hidden relative"
                    style={{
                      border: "1px solid rgba(245, 158, 11, 0.28)",
                      boxShadow: [
                        "0 0 0 1px rgba(245,158,11,0.08)",
                        "0 4px 24px rgba(0,0,0,0.6)",
                        "0 0 60px rgba(180,83,9,0.14)",
                        "inset 0 1px 0 rgba(245,158,11,0.10)",
                      ].join(", "),
                    }}
                  >
                    {/* Corner sparkle */}
                    <div
                      className="absolute top-0 right-0 w-24 h-24 pointer-events-none"
                      style={{
                        background:
                          "radial-gradient(circle at 100% 0%, rgba(245,158,11,0.14) 0%, transparent 65%)",
                      }}
                    />

                    {/* Header */}
                    <div
                      className="flex items-center gap-2.5 px-5 py-3.5 border-b relative"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(120,53,15,0.50) 0%, rgba(92,40,9,0.28) 100%)",
                        borderColor: "rgba(245, 158, 11, 0.22)",
                      }}
                    >
                      <div
                        className="p-1.5 rounded-md"
                        style={{
                          background: "rgba(245,158,11,0.18)",
                          border: "1px solid rgba(245,158,11,0.35)",
                          boxShadow: "0 0 8px rgba(245,158,11,0.20)",
                        }}
                      >
                        <TrendingUp className="w-3.5 h-3.5 text-amber-300" />
                      </div>
                      <h3 className="text-[13px] font-semibold text-amber-200/90 tracking-wide">
                        High Potential
                      </h3>
                      <div className="ml-auto flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500/60 animate-pulse" />
                        <span className="text-[10px] text-amber-600/60 font-semibold uppercase tracking-widest">
                          Live
                        </span>
                      </div>
                    </div>

                    {/* Body */}
                    <div
                      className="px-4 py-3 relative"
                      style={{
                        background:
                          "linear-gradient(175deg, rgba(120,53,15,0.22) 0%, rgba(13,9,6,0.75) 100%)",
                      }}
                    >
                      {warmLoading ? (
                        /* Skeleton */
                        <div className="space-y-3 py-1">
                          {[72, 55, 40].map((w, i) => (
                            <div key={i} className="flex items-center gap-2.5 animate-pulse">
                              <div className="w-7 h-7 rounded-lg shrink-0 shimmer-bar" style={{ opacity: 0.4 - i * 0.05 }} />
                              <div className="flex-1 space-y-1.5">
                                <div className="h-2.5 rounded-full shimmer-bar" style={{ width: `${w}%`, opacity: 0.4 - i * 0.05 }} />
                                <div className="h-2 rounded-full shimmer-bar" style={{ width: "45%", opacity: 0.25 - i * 0.03 }} />
                              </div>
                              <div className="h-4 w-16 rounded-full shimmer-bar shrink-0" style={{ opacity: 0.3 - i * 0.04 }} />
                            </div>
                          ))}
                        </div>
                      ) : warmLeads.length === 0 ? (
                        /* Empty state */
                        <div className="py-5 flex flex-col items-center gap-2.5 text-center">
                          <p className="text-[12px] text-amber-200/35 leading-relaxed">
                            Warm leads will appear here once you start contacting prospects.
                          </p>
                          <button
                            onClick={() => router.push("/outreach")}
                            className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-500/60 hover:text-amber-400 transition-colors mt-1"
                          >
                            Go to Outreach Log
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        /* Live rows */
                        <div className="space-y-1 py-1">
                          {warmLeads.map((lead) => {
                            const pill = STATUS_PILLS[lead.status] ?? STATUS_PILLS["new"];
                            const label = STATUS_LABELS[lead.status] ?? lead.status;
                            const initials = lead.business_name.slice(0, 2).toUpperCase();
                            return (
                              <button
                                key={lead.id}
                                onClick={() => setPanelLead(lead)}
                                className="w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-lg hover:bg-white/[0.05] transition-colors group/row text-left"
                              >
                                {/* Avatar */}
                                <div
                                  className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-[11px] font-bold"
                                  style={{
                                    background: "rgba(245,158,11,0.14)",
                                    border: "1px solid rgba(245,158,11,0.25)",
                                    color: "#f59e0b",
                                  }}
                                >
                                  {initials}
                                </div>

                                {/* Name + niche */}
                                <div className="flex-1 min-w-0">
                                  <p className="text-[13px] font-semibold text-[hsl(var(--foreground))]/85 truncate leading-tight">
                                    {lead.business_name}
                                  </p>
                                  {lead.niche && (
                                    <p className="text-[11px] text-amber-600/50 truncate leading-none mt-0.5">
                                      {lead.niche}
                                    </p>
                                  )}
                                </div>

                                {/* Status pill */}
                                <span
                                  className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${pill}`}
                                >
                                  {label}
                                </span>
                              </button>
                            );
                          })}

                          {/* Footer nudge */}
                          <div className="pt-1.5 pb-0.5">
                            <button
                              onClick={() => router.push("/outreach")}
                              className="w-full flex items-center justify-center gap-1.5 text-[11px] font-semibold text-amber-600/45 hover:text-amber-500/70 transition-colors py-1.5"
                            >
                              View all in Outreach Log
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </FadeIn>

              </div>
            </div>
          </div>
        </div>
      </PageWrapper>

      {/* Lead Detail Panel — opened from High Potential rows */}
      <LeadDetailPanel
        lead={panelLead}
        knownNiches={panelNiches}
        onClose={() => setPanelLead(null)}
        onUpdated={handlePanelUpdated}
        onDeleted={handlePanelDeleted}
        onRestored={handlePanelRestored}
      />
    </>
  );
}

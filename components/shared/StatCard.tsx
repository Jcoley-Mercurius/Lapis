"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: { value: number; label: string };
  accent?: "gold" | "ruby" | "emerald" | "copper" | "silver";
  index?: number;
}

const accentMap = {
  gold: {
    icon:       "text-amber-400",
    iconBg:     "bg-amber-500/12",
    iconBorder: "border border-amber-500/25",
    topBar:     "from-amber-500 to-amber-700",
    glow:       "rgba(245, 158, 11, 0.12)",
    hoverGlow:  "rgba(245, 158, 11, 0.18)",
    sparkHex:   "#f59e0b",
  },
  ruby: {
    icon:       "text-rose-400",
    iconBg:     "bg-rose-500/12",
    iconBorder: "border border-rose-500/25",
    topBar:     "from-rose-500 to-rose-800",
    glow:       "rgba(244, 63, 94, 0.1)",
    hoverGlow:  "rgba(244, 63, 94, 0.16)",
    sparkHex:   "#f43f5e",
  },
  emerald: {
    icon:       "text-emerald-400",
    iconBg:     "bg-emerald-500/12",
    iconBorder: "border border-emerald-500/25",
    topBar:     "from-emerald-500 to-emerald-700",
    glow:       "rgba(16, 185, 129, 0.1)",
    hoverGlow:  "rgba(16, 185, 129, 0.16)",
    sparkHex:   "#10b981",
  },
  copper: {
    icon:       "text-orange-400",
    iconBg:     "bg-orange-500/12",
    iconBorder: "border border-orange-500/25",
    topBar:     "from-orange-500 to-orange-700",
    glow:       "rgba(249, 115, 22, 0.1)",
    hoverGlow:  "rgba(249, 115, 22, 0.16)",
    sparkHex:   "#f97316",
  },
  silver: {
    icon:       "text-stone-400",
    iconBg:     "bg-stone-500/12",
    iconBorder: "border border-stone-500/25",
    topBar:     "from-stone-400 to-stone-600",
    glow:       "rgba(120, 113, 108, 0.1)",
    hoverGlow:  "rgba(120, 113, 108, 0.16)",
    sparkHex:   "#a8a29e",
  },
};

/* ── Flat sparkline SVG (zero-state baseline) ────────────────────────── */
function Sparkline({
  color,
  gradId,
}: {
  color: string;
  gradId: string;
}) {
  /* A gentle shallow wave sitting near the bottom — intentional, not empty */
  const linePath =
    "M 0 26 C 20 24 40 26 60 25 C 80 24 110 26 140 25 C 160 24 180 26 200 25";
  const fillPath = `${linePath} L 200 36 L 0 36 Z`;

  return (
    <svg
      viewBox="0 0 200 36"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-9 block"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.20" />
          <stop offset="100%" stopColor={color} stopOpacity="0.00" />
        </linearGradient>
      </defs>
      {/* Fill area */}
      <path d={fillPath} fill={`url(#${gradId})`} />
      {/* Line */}
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeOpacity="0.38"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accent = "gold",
  index = 0,
}: StatCardProps) {
  const c = accentMap[accent];
  const gradId = `spark-${accent}-${index}`;

  const TrendIcon =
    !trend || trend.value === 0
      ? Minus
      : trend.value > 0
      ? TrendingUp
      : TrendingDown;

  const trendStyle =
    !trend || trend.value === 0
      ? "text-stone-400 bg-stone-500/10 border-stone-600/25"
      : trend.value > 0
      ? "text-emerald-400 bg-emerald-500/10 border-emerald-600/25"
      : "text-rose-400 bg-rose-500/10 border-rose-600/25";

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay: index * 0.07, ease: "easeOut" }}
      whileHover={{ y: -2 }}
      className="group relative rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] overflow-hidden cursor-default"
      style={{
        boxShadow: `0 1px 3px rgba(0,0,0,0.5), 0 3px 12px rgba(0,0,0,0.4), 0 0 0 1px ${c.glow}`,
        transition: "box-shadow 200ms ease, transform 200ms ease",
      }}
    >
      {/* Accent gradient top bar */}
      <div className={cn("h-[3px] w-full bg-gradient-to-r", c.topBar)} />

      {/* Hover ambient glow — rises from top */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 80% 55% at 50% 0%, ${c.hoverGlow} 0%, transparent 70%)`,
        }}
      />

      {/* Content */}
      <div className="relative px-5 pt-4 pb-2">
        {/* Icon + trend badge */}
        <div className="flex items-start justify-between mb-4">
          <div className={cn("p-2.5 rounded-lg", c.iconBg, c.iconBorder)}>
            <Icon className={cn("w-4 h-4", c.icon)} />
          </div>
          {trend && (
            <span
              className={cn(
                "flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border",
                trendStyle,
              )}
            >
              <TrendIcon className="w-3 h-3" />
              {trend.value > 0 ? "+" : ""}
              {trend.value}%
            </span>
          )}
        </div>

        {/* Value */}
        <p className="text-[2rem] font-bold text-[hsl(var(--foreground))] tracking-tight leading-none">
          {value}
        </p>

        {/* Label */}
        <p className="text-[11px] font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))] mt-2">
          {title}
        </p>

        {/* Subtitle / trend context */}
        {subtitle && (
          <p className="text-[11px] text-[hsl(var(--muted-foreground))]/55 mt-0.5 mb-1">
            {subtitle}
          </p>
        )}
        {trend && !subtitle && (
          <p className="text-[11px] text-[hsl(var(--muted-foreground))]/55 mt-0.5 mb-1">
            {trend.label}
          </p>
        )}
      </div>

      {/* Sparkline — bleeds edge-to-edge at the card bottom */}
      <div className="relative">
        <Sparkline color={c.sparkHex} gradId={gradId} />
      </div>
    </motion.div>
  );
}

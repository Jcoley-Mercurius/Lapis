"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Mail,
  GitMerge,
  FileText,
  Settings,
  Flame,
  ChevronRight,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useAuth } from "@/lib/hooks/useAuth";

const navItems = [
  { label: "Dashboard",    href: "/dashboard", icon: LayoutDashboard },
  { label: "Outreach Log", href: "/outreach",  icon: Mail },
  { label: "Pipeline",     href: "/pipeline",  icon: GitMerge },
  { label: "Templates",    href: "/templates", icon: FileText },
];

const bottomItems = [
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { signOut, user } = useAuth();

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 flex flex-col"
      style={{
        width: "var(--sidebar-width)",
        background: "hsl(var(--sidebar-bg))",
        borderRight: "1px solid hsl(var(--sidebar-border))",
      }}
    >
      {/* ── Logo ──────────────────────────────────────────────── */}
      <div
        className="flex items-center gap-3 px-5 shrink-0"
        style={{
          height: "var(--topbar-height)",
          borderBottom: "1px solid hsl(var(--sidebar-border))",
        }}
      >
        <div
          className="flex items-center justify-center w-8 h-8 rounded-lg gradient-brand shrink-0"
          style={{
            boxShadow: "0 2px 10px rgba(180, 83, 9, 0.45), 0 0 0 1px rgba(245,158,11,0.2)",
          }}
        >
          <Flame className="w-4 h-4 text-white" strokeWidth={2.5} />
        </div>
        <div>
          <p
            className="text-sm font-bold tracking-tight leading-none font-display italic"
            style={{ color: "hsl(var(--sidebar-text-active))" }}
          >
            Lapis
          </p>
          <p
            className="text-[10px] mt-0.5 leading-none"
            style={{ color: "hsl(var(--sidebar-text))" }}
          >
            by Mercurius
          </p>
        </div>
      </div>

      {/* ── Nav ───────────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-px">
        <p
          className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest"
          style={{ color: "hsl(var(--sidebar-text))", opacity: 0.5 }}
        >
          Workspace
        </p>

        {navItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href}>
              <motion.div
                whileHover={{ x: 2 }}
                whileTap={{ scale: 0.98 }}
                className="relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                style={{
                  color: active
                    ? "hsl(var(--sidebar-text-active))"
                    : "hsl(var(--sidebar-text))",
                }}
              >
                {/* Active indicator */}
                {active && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-lg"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(245,158,11,0.14) 0%, rgba(180,83,9,0.05) 100%)",
                      border: "1px solid rgba(245,158,11,0.18)",
                    }}
                    transition={{ type: "spring", bounce: 0.18, duration: 0.4 }}
                  />
                )}

                {/* Hover bg for inactive */}
                {!active && (
                  <span
                    className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity"
                    style={{ background: "rgba(255,255,255,0.035)" }}
                  />
                )}

                <Icon
                  className={cn("w-4 h-4 relative z-10 shrink-0")}
                  style={{ color: active ? "#f59e0b" : undefined }}
                />
                <span className="relative z-10 flex-1">{item.label}</span>
                {active && (
                  <ChevronRight
                    className="w-3 h-3 relative z-10"
                    style={{ color: "rgba(245,158,11,0.45)" }}
                  />
                )}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* ── Bottom ────────────────────────────────────────────── */}
      <div
        className="px-3 py-3 space-y-0.5 shrink-0"
        style={{ borderTop: "1px solid hsl(var(--sidebar-border))" }}
      >
        {/* User email (compact) */}
        {user?.email && (
          <p
            className="px-3 py-1 text-[10px] truncate"
            style={{ color: "hsl(var(--sidebar-text))", opacity: 0.4 }}
            title={user.email}
          >
            {user.email}
          </p>
        )}

        {bottomItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href}>
              <div
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors"
                style={{
                  color: active
                    ? "hsl(var(--sidebar-text-active))"
                    : "hsl(var(--sidebar-text))",
                  background: active ? "rgba(255,255,255,0.04)" : undefined,
                }}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </div>
            </Link>
          );
        })}

        {/* Sign out */}
        <button
          onClick={() => signOut()}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors hover:bg-white/[0.03]"
          style={{ color: "hsl(var(--sidebar-text))", opacity: 0.6 }}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

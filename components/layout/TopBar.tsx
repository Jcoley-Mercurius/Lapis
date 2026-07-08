"use client";

import { Bell, Search, ChevronDown } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";

interface TopBarProps {
  title: string;
  subtitle?: string;
}

export function TopBar({ title, subtitle }: TopBarProps) {
  const { user, signOut } = useAuth();
  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "JC";

  return (
    <header
      className="fixed top-0 right-0 z-30 flex items-center justify-between px-6"
      style={{
        left: "var(--sidebar-width)",
        height: "var(--topbar-height)",
        background: "rgba(13, 9, 6, 0.88)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        borderBottom: "1px solid hsl(var(--border))",
        boxShadow: "0 1px 0 rgba(245,158,11,0.06)",
      }}
    >
      {/* Page title */}
      <div>
        <h1
          className="font-display text-[17px] font-semibold leading-tight text-[hsl(var(--foreground))]"
          style={{ letterSpacing: "-0.01em" }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-[11px] text-[hsl(var(--muted-foreground))] mt-0.5 leading-none">
            {subtitle}
          </p>
        )}
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-1.5">
        {/* Search */}
        <button
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[hsl(var(--muted-foreground))] text-sm transition-all hover:text-[hsl(var(--foreground))]"
          style={{
            border: "1px solid hsl(var(--border))",
            background: "hsl(var(--muted))",
          }}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs hidden sm:block">Search...</span>
          <kbd
            className="hidden sm:block text-[10px] px-1.5 py-0.5 rounded font-sans"
            style={{
              background: "hsl(var(--background))",
              color: "hsl(var(--muted-foreground))",
              border: "1px solid hsl(var(--border))",
            }}
          >
            ⌘K
          </kbd>
        </button>

        {/* Notifications */}
        <button
          className="relative p-2 rounded-lg text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
          style={{ "--hover-bg": "hsl(var(--secondary))" } as React.CSSProperties}
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 ring-1 ring-[hsl(var(--card))]" />
        </button>

        {/* Divider */}
        <div className="w-px h-5 bg-[hsl(var(--border))] mx-1" />

        {/* User */}
        <button
          className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg transition-colors hover:bg-white/[0.04]"
          onClick={() => signOut()}
        >
          <div className="w-7 h-7 rounded-full gradient-brand flex items-center justify-center text-[11px] font-bold text-white shadow-sm">
            {initials}
          </div>
          <span className="text-xs font-medium text-[hsl(var(--foreground))] hidden sm:block">
            {user?.email?.split("@")[0] ?? "Account"}
          </span>
          <ChevronDown className="w-3 h-3 text-[hsl(var(--muted-foreground))]" />
        </button>
      </div>
    </header>
  );
}

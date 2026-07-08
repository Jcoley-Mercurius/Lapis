"use client";

import { useState, useRef, useEffect } from "react";
import { Tag, Check, Plus, X } from "lucide-react";

// ── Canonical niche list ───────────────────────────────────────────────────
// Single source of truth — imported by AddLeadModal and LeadDetailPanel.
export const NICHE_OPTIONS = [
  "Cleaning Services",
  "Electrical",
  "HVAC",
  "Lawn & Landscaping",
  "Other",
  "Painting",
  "Pest Control",
  "Plumbing",
  "Pool Service",
  "Pressure Washing",
  "Roofing",
];

// ── Shared input class ─────────────────────────────────────────────────────
export const inputCls =
  "w-full px-3 py-2 rounded-lg text-sm bg-[hsl(var(--muted))] border border-[hsl(var(--border))] " +
  "text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]/50 " +
  "focus:outline-none focus:ring-1 focus:ring-amber-500/40 focus:border-amber-500/40 " +
  "transition-colors";

// ── Props ──────────────────────────────────────────────────────────────────

interface NicheComboboxProps {
  /** Current selected niche value (null = nothing selected) */
  value: string | null;
  /** Called only when a definitive selection is made (not on every keystroke) */
  onChange: (v: string) => void;
  /** Dynamic niches already in the database — merged & deduped with NICHE_OPTIONS */
  knownNiches?: string[];
  placeholder?: string;
  className?: string;
}

// ── Component ──────────────────────────────────────────────────────────────

export function NicheCombobox({
  value,
  onChange,
  knownNiches = [],
  placeholder = "Select or type a niche…",
  className,
}: NicheComboboxProps) {
  const [inputVal, setInputVal] = useState(value ?? "");
  const [open, setOpen]         = useState(false);
  const containerRef            = useRef<HTMLDivElement>(null);
  const inputRef                = useRef<HTMLInputElement>(null);

  // Sync when external value changes (e.g. modal opened for different lead)
  useEffect(() => {
    setInputVal(value ?? "");
  }, [value]);

  // Close on click-outside; reset inputVal if user typed without selecting
  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setInputVal(value ?? ""); // revert unconfirmed input
      }
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [value]);

  // ── Derived options ──────────────────────────────────────────────────────

  const allOptions = Array.from(new Set([...NICHE_OPTIONS, ...knownNiches])).sort();

  const filtered = inputVal.trim()
    ? allOptions.filter((n) => n.toLowerCase().includes(inputVal.trim().toLowerCase()))
    : allOptions;

  const trimmed    = inputVal.trim();
  const exactMatch = allOptions.some((n) => n.toLowerCase() === trimmed.toLowerCase());
  const showCreate = trimmed.length > 0 && !exactMatch;

  // ── Handlers ─────────────────────────────────────────────────────────────

  function select(niche: string) {
    setInputVal(niche);
    onChange(niche);
    setOpen(false);
  }

  function createNiche() {
    if (!trimmed) return;
    select(trimmed);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      setInputVal(value ?? "");
      inputRef.current?.blur();
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (showCreate) createNiche();
      else if (filtered[0]) select(filtered[0]);
    }
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    setInputVal("");
    onChange("");
    inputRef.current?.focus();
    setOpen(true);
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <div className="relative">
        <input
          ref={inputRef}
          className={inputCls + " pr-8"}
          placeholder={placeholder}
          value={inputVal}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setInputVal(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />
        {/* Clear button */}
        {inputVal && (
          <button
            type="button"
            onMouseDown={handleClear}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))]/40 hover:text-[hsl(var(--muted-foreground))] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && (filtered.length > 0 || showCreate) && (
        <div
          className="absolute top-full left-0 right-0 mt-1 z-50 rounded-xl overflow-hidden overflow-y-auto py-1 max-h-52"
          style={{
            background:  "hsl(var(--card))",
            border:      "1px solid hsl(var(--border))",
            boxShadow:   "0 8px 30px rgba(0,0,0,0.55)",
          }}
        >
          {filtered.map((niche) => {
            const active = niche === value;
            return (
              <button
                key={niche}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); select(niche); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-white/[0.05] transition-colors text-left"
              >
                <Tag className="w-3 h-3 text-[hsl(var(--muted-foreground))]/35 shrink-0" />
                <span className={active ? "text-amber-400 font-semibold" : "text-[hsl(var(--foreground))]/80"}>
                  {niche}
                </span>
                {active && <Check className="w-3 h-3 text-amber-500 ml-auto shrink-0" />}
              </button>
            );
          })}

          {/* Create new niche */}
          {showCreate && (
            <button
              type="button"
              onMouseDown={(e) => { e.preventDefault(); createNiche(); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-white/[0.05] transition-colors text-left"
              style={{ borderTop: filtered.length > 0 ? "1px solid hsl(var(--border))" : undefined }}
            >
              <Plus className="w-3 h-3 text-amber-500 shrink-0" />
              <span className="text-amber-400 font-medium">
                Create &ldquo;{trimmed}&rdquo;
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

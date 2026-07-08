import type { Lead } from "@/types";

// ── Token map ─────────────────────────────────────────────────────────────
//
// Keys are the exact strings that appear in template bodies (case-insensitive).
// Values are functions that extract the right field from a lead.
// Falls back to the original token when the field is null/empty.

const TOKEN_MAP: Array<{
  patterns: string[];                    // all variants to match (case-insensitive)
  resolve: (lead: Lead) => string | null;
}> = [
  {
    patterns: ["[name]", "[contact name]", "[contact_name]", "[first name]"],
    resolve: (l) => l.contact_name?.split(" ")[0] ?? null,
  },
  {
    patterns: ["[full name]", "[full_name]"],
    resolve: (l) => l.contact_name ?? null,
  },
  {
    patterns: ["[business name]", "[business_name]", "[company]", "[company name]"],
    resolve: (l) => l.business_name,
  },
  {
    patterns: ["[email]"],
    resolve: (l) => l.email ?? null,
  },
  {
    patterns: ["[phone]", "[phone number]"],
    resolve: (l) => l.phone ?? null,
  },
  {
    patterns: ["[website]", "[url]"],
    resolve: (l) => l.website ?? null,
  },
  {
    patterns: ["[location]", "[city]"],
    resolve: (l) => l.location ?? null,
  },
  {
    patterns: ["[niche]", "[industry]", "[vertical]"],
    resolve: (l) => l.niche ?? null,
  },
];

// ── Core replacement ──────────────────────────────────────────────────────

/**
 * Replaces all known placeholder tokens in `text` with values from `lead`.
 * Tokens with no matching lead data are left unchanged so the user can spot
 * what still needs filling in.
 */
export function applyTokens(text: string, lead: Lead): string {
  let result = text;
  for (const { patterns, resolve } of TOKEN_MAP) {
    const value = resolve(lead);
    if (!value) continue; // leave token in place if field is empty
    for (const pattern of patterns) {
      // Replace all occurrences, case-insensitively
      result = result.replace(
        new RegExp(escapeRegex(pattern), "gi"),
        value,
      );
    }
  }
  return result;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ── Detect unfilled tokens ────────────────────────────────────────────────

/** Returns any tokens that remain after applyTokens (lead had no matching data). */
export function detectUnfilledTokens(text: string): string[] {
  const re = /\[[^\]]+\]/g;
  return Array.from(new Set(text.match(re) ?? []));
}

// ── mailto builder ────────────────────────────────────────────────────────

export interface MailtoOptions {
  to?: string | null;
  subject?: string | null;
  body: string;
}

/**
 * Builds a `mailto:` URL. Returns null if neither `to` nor subject/body
 * would produce a meaningful URL.
 */
export function buildMailtoUrl({ to, subject, body }: MailtoOptions): string {
  const params = new URLSearchParams();
  if (subject) params.set("subject", subject);
  params.set("body", body);
  // URLSearchParams uses + for spaces; mailto needs %20
  const qs = params.toString().replace(/\+/g, "%20");
  return `mailto:${to ?? ""}?${qs}`;
}

// ── Known tokens (for UI display) ────────────────────────────────────────

export const KNOWN_TOKENS: string[] = TOKEN_MAP.flatMap((t) =>
  t.patterns[0] !== undefined ? [t.patterns[0]] : []
);

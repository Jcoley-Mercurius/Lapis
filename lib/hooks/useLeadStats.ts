"use client";

import { useEffect, useState, useCallback } from "react";
import { getLeadStats } from "@/lib/supabase/leads";
import type { LeadStats } from "@/lib/supabase/leads";

const EMPTY: LeadStats = {
  total: 0,
  thisWeek: 0,
  activeCount: 0,
  wonThisMonth: 0,
  byStatus: {},
  byNiche: [],
};

const POLL_INTERVAL_MS = 60_000; // refresh stats every 60 s in the background

export function useLeadStats() {
  const [stats, setStats]     = useState<LeadStats>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  const refresh = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const data = await getLeadStats();
      setStats(data);
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load stats.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch
  useEffect(() => { refresh(true); }, [refresh]);

  // Background polling — keeps Dashboard fresh without a manual reload
  useEffect(() => {
    const id = setInterval(() => refresh(false), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  return { stats, loading, error, refresh };
}

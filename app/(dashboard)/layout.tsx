"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Footer } from "@/components/layout/Footer";
import { useAuth } from "@/lib/hooks/useAuth";
import { Loader2 } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Once auth finishes loading, redirect to login if no session
    if (!loading && !session) {
      router.replace("/login");
    }
  }, [loading, session, router]);

  // Show a centered spinner while auth resolves (typically < 300 ms)
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[hsl(var(--background))]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
          <p className="text-xs text-[hsl(var(--muted-foreground))]/50 font-medium">Loading…</p>
        </div>
      </div>
    );
  }

  // If no session after loading, render nothing while redirect completes
  if (!session) return null;

  return (
    <div className="min-h-screen bg-[hsl(var(--background))]">
      <Sidebar />
      <div
        className="flex flex-col min-h-screen"
        style={{ marginLeft: "var(--sidebar-width)" }}
      >
        <main
          className="flex-1 overflow-auto"
          style={{ paddingTop: "var(--topbar-height)" }}
        >
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}

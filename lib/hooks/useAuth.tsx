"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { toast } from "sonner";

interface AuthContextValue {
  user:    User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user:    null,
  session: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]       = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const router                = useRouter();

  useEffect(() => {
    // Seed initial session
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    // Listen for auth state changes
    const { data: listener } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setUser(s?.user ?? null);

      if (event === "SIGNED_IN") {
        // Nothing extra needed — router.push already happens in LoginPage
      }

      if (event === "SIGNED_OUT") {
        // User explicitly signed out or session was invalidated server-side
        router.push("/login");
      }

      if (event === "TOKEN_REFRESHED" && !s) {
        // Refresh failed — session is gone
        toast.error("Your session expired. Please sign in again.", {
          duration: 6000,
          action: {
            label: "Sign in",
            onClick: () => router.push("/login"),
          },
        });
        router.push("/login");
      }
    });

    return () => listener.subscription.unsubscribe();
  // router is stable — safe dep
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    // onAuthStateChange fires SIGNED_OUT → router.push("/login") above
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/hooks/useAuth";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {children}
        <Toaster
          position="bottom-right"
          theme="dark"
          gap={8}
          toastOptions={{
            duration: 4000,
            classNames: {
              toast:
                "!bg-[#1c1917] !border-[rgba(255,255,255,0.10)] !text-[#fafaf9] " +
                "!shadow-[0_8px_30px_rgba(0,0,0,0.55)] !rounded-xl !text-[13px]",
              title:       "!font-semibold !text-[#fafaf9] !text-[13px]",
              description: "!text-[#a8a29e] !text-[12px]",
              actionButton:
                "!bg-[rgba(245,158,11,0.15)] !border !border-[rgba(245,158,11,0.30)] " +
                "!text-[#f59e0b] !text-[11px] !font-semibold !rounded-lg " +
                "hover:!bg-[rgba(245,158,11,0.25)] !transition-colors",
              cancelButton:
                "!bg-transparent !text-[#78716c] !text-[11px] hover:!text-[#a8a29e] !transition-colors",
              closeButton:
                "!bg-[#292524] !border-[rgba(255,255,255,0.08)] !text-[#78716c] hover:!text-[#fafaf9]",
              success: "!border-[rgba(52,211,153,0.20)]",
              error:   "!border-[rgba(248,113,113,0.25)]",
              info:    "!border-[rgba(96,165,250,0.20)]",
            },
          }}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}

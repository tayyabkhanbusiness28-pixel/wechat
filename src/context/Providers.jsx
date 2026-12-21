"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { useAuthStore } from "@/store/useAuthStore";
import { SocketProvider } from "@/context/SocketContext";

const CallOverlay = dynamic(() => import("@/components/calls/CallOverlay"), {
  ssr: false,
});

function ThemeWatcher() {
  const theme = useAuthStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode) => {
      if (mode === "dark") root.classList.add("dark");
      else if (mode === "light") root.classList.remove("dark");
      else {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        root.classList.toggle("dark", prefersDark);
      }
    };
    apply(theme);
  }, [theme]);

  return null;
}

export default function Providers({ children }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeWatcher />
      <SocketProvider>
        {children}
        <CallOverlay />
        <Toaster richColors position="top-right" />
      </SocketProvider>
    </QueryClientProvider>
  );
}

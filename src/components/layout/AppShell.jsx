"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import SidebarNav from "@/components/layout/SidebarNav";

export default function AppShell({ children }) {
  const router = useRouter();
  const { user, setUser, clearUser } = useAuthStore();

  const { data, isError, isLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiRequest("/api/auth/me"),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (data?.user) {
      setUser(data.user);
    } else if (isError) {
      clearUser();
      router.replace("/login");
    }
  }, [data, isError, setUser, clearUser, router]);

  if (isLoading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-fg-primary">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-accent text-white flex items-center justify-center font-bold text-lg animate-pulse">
            CW
          </div>
          <p className="text-sm text-fg-muted">Loading ChatWave...</p>
        </div>
      </div>
    );
  }

  if (isError && !user) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-fg-primary">
      <SidebarNav />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden pb-14 md:pb-0">
        {children}
      </main>
    </div>
  );
}

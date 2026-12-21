"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Phone, Search } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { useSocket } from "@/hooks/useSocket";
import { useChatStore } from "@/store/useChatStore";
import AppShell from "@/components/layout/AppShell";
import { Card, Skeleton } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export default function AudioCallsPage() {
  const { startCall } = useSocket() || {};
  const onlineUserIds = useChatStore((s) => s.onlineUserIds);
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["users-call-audio", search],
    queryFn: () => apiRequest(`/api/users?q=${encodeURIComponent(search)}`),
  });

  const users = data?.users || [];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audio Calls</h1>
          <p className="text-sm text-fg-muted">Start crystal-clear WebRTC voice calls with contacts</p>
        </div>

        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-fg-muted" />
          <Input
            placeholder="Search someone to call..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <Card className="p-10 text-center text-sm text-fg-muted">
            No contacts available to call.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((u) => (
              <Card key={u._id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    src={u.avatar}
                    name={u.name}
                    online={Boolean(onlineUserIds[String(u._id)])}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm">{u.name}</p>
                    <p className="truncate text-xs text-fg-muted">@{u.username}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  className="rounded-full"
                  onClick={() => startCall?.({ targetUsers: [u], callType: "audio" })}
                >
                  <Phone className="h-3.5 w-3.5" /> Call
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

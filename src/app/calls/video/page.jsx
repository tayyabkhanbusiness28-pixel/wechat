"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Video, Users, Search } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/services/apiClient";
import { useSocket } from "@/hooks/useSocket";
import { useChatStore } from "@/store/useChatStore";
import AppShell from "@/components/layout/AppShell";
import { Card, Skeleton } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export default function VideoCallsPage() {
  const { startCall } = useSocket() || {};
  const onlineUserIds = useChatStore((s) => s.onlineUserIds);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);

  const { data, isLoading } = useQuery({
    queryKey: ["users-call-video", search],
    queryFn: () => apiRequest(`/api/users?q=${encodeURIComponent(search)}`),
  });

  const users = data?.users || [];
  const toggleSelect = (id) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const startGroupCall = () => {
    const targets = users.filter((u) => selectedIds.includes(u._id));
    if (!targets.length) return toast.error("Select at least one participant");
    startCall?.({
      targetUsers: targets,
      callType: "video",
      isGroup: targets.length > 1,
    });
  };

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Video Calls</h1>
            <p className="text-sm text-fg-muted">
              1-on-1 or multi-participant HD video calls with screen sharing
            </p>
          </div>
          {selectedIds.length > 0 && (
            <Button onClick={startGroupCall}>
              <Users className="h-4 w-4" /> Start Call ({selectedIds.length})
            </Button>
          )}
        </div>

        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-fg-muted" />
          <Input
            placeholder="Search participants..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <Card className="p-10 text-center text-sm text-fg-muted">
            No users found to invite to a video call.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((u) => {
              const checked = selectedIds.includes(u._id);
              return (
                <Card
                  key={u._id}
                  className={`p-4 flex items-center justify-between gap-3 ${
                    checked ? "border-accent bg-accent-soft/40" : ""
                  }`}
                >
                  <label className="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(u._id)}
                      className="h-4 w-4 accent-accent"
                    />
                    <UserAvatar
                      src={u.avatar}
                      name={u.name}
                      online={Boolean(onlineUserIds[String(u._id)])}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-sm">{u.name}</p>
                      <p className="truncate text-xs text-fg-muted">@{u.username}</p>
                    </div>
                  </label>
                  <Button
                    size="icon"
                    className="rounded-full shrink-0"
                    title="Call now"
                    onClick={() => startCall?.({ targetUsers: [u], callType: "video" })}
                  >
                    <Video className="h-4 w-4" />
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

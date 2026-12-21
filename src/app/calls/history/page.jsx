"use client";

import { useQuery } from "@tanstack/react-query";
import { Phone, Video, PhoneMissed, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import { useSocket } from "@/hooks/useSocket";
import { formatConversationTime, formatDuration } from "@/lib/utils";
import AppShell from "@/components/layout/AppShell";
import { Card, Badge, Skeleton } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export default function CallHistoryPage() {
  const me = useAuthStore((s) => s.user);
  const { startCall } = useSocket() || {};

  const { data, isLoading } = useQuery({
    queryKey: ["calls"],
    queryFn: () => apiRequest("/api/calls"),
    enabled: Boolean(me?._id),
  });

  const calls = data?.calls || [];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Call History</h1>
          <p className="text-sm text-fg-muted">Recent audio, video, group, and missed calls</p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : calls.length === 0 ? (
          <Card className="p-10 text-center text-sm text-fg-muted">
            No call history yet.
          </Card>
        ) : (
          <Card className="divide-y divide-border overflow-hidden">
            {calls.map((c) => {
              const isOutgoing = String(c.caller?._id) === String(me?._id);
              const peers = (c.participants || []).filter((p) => String(p._id) !== String(me?._id));
              const displayPeer = peers[0] || c.caller;
              const isMissed = c.status === "missed" || c.status === "rejected";

              return (
                <div key={c._id} className="flex items-center justify-between gap-4 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar src={displayPeer?.avatar} name={displayPeer?.name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {c.isGroup ? `Group (${peers.length + 1})` : displayPeer?.name || "Unknown"}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-fg-muted mt-0.5">
                        {isMissed ? (
                          <PhoneMissed className="h-3.5 w-3.5 text-danger" />
                        ) : isOutgoing ? (
                          <PhoneOutgoing className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <PhoneIncoming className="h-3.5 w-3.5 text-accent" />
                        )}
                        <span className="capitalize">{c.type}</span>
                        <span>•</span>
                        <span>{formatConversationTime(c.createdAt)}</span>
                        {c.durationSeconds > 0 && (
                          <>
                            <span>•</span>
                            <span>{formatDuration(c.durationSeconds)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={isMissed ? "danger" : "default"} className="capitalize">
                      {c.status}
                    </Badge>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() =>
                        startCall?.({
                          targetUsers: peers,
                          callType: c.type,
                          isGroup: c.isGroup,
                        })
                      }
                    >
                      {c.type === "video" ? (
                        <Video className="h-4 w-4 text-accent" />
                      ) : (
                        <Phone className="h-4 w-4 text-accent" />
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </div>
    </AppShell>
  );
}

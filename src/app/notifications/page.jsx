"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { formatConversationTime } from "@/lib/utils";
import AppShell from "@/components/layout/AppShell";
import { Card, Skeleton, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => apiRequest("/api/notifications"),
  });

  const markAllRead = async () => {
    try {
      await apiRequest("/api/notifications", { method: "PATCH", body: { markAll: true } });
      await refetch();
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const clearAll = async () => {
    try {
      await apiRequest("/api/notifications", { method: "DELETE" });
      await refetch();
      toast.success("Notifications cleared");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const markOne = async (id) => {
    await apiRequest("/api/notifications", { method: "PATCH", body: { notificationId: id } }).catch(() => {});
    refetch();
  };

  const notifications = data?.notifications || [];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            <p className="text-sm text-fg-muted">{data?.unreadCount || 0} unread alerts</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </Button>
            <Button variant="ghost" size="sm" onClick={clearAll}>
              <Trash2 className="h-4 w-4 text-danger" /> Clear All
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <Card className="p-10 text-center space-y-2">
            <Bell className="h-8 w-8 text-accent mx-auto" />
            <p className="text-sm font-medium">You&apos;re all caught up!</p>
            <p className="text-xs text-fg-muted">New messages, missed calls, and group updates appear here.</p>
          </Card>
        ) : (
          <Card className="divide-y divide-border overflow-hidden">
            {notifications.map((n) => (
              <Link
                key={n._id}
                href={n.link || "/dashboard"}
                onClick={() => !n.isRead && markOne(n._id)}
                className={`flex items-start justify-between gap-4 p-4 hover:bg-elevated transition-colors ${
                  !n.isRead ? "bg-accent-soft/40" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{n.title}</p>
                    {!n.isRead && <Badge variant="solid">New</Badge>}
                  </div>
                  <p className="text-xs text-fg-muted mt-0.5">{n.body}</p>
                </div>
                <span className="text-[11px] text-fg-muted shrink-0">
                  {formatConversationTime(n.createdAt)}
                </span>
              </Link>
            ))}
          </Card>
        )}
      </div>
    </AppShell>
  );
}

"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  MessageSquare,
  Users,
  Phone,
  CircleDot,
  Bell,
  ArrowRight,
  Video,
  Shield,
} from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatStore } from "@/store/useChatStore";
import AppShell from "@/components/layout/AppShell";
import { Card, Badge } from "@/components/ui/card";
import { UserAvatar } from "@/components/ui/avatar";
import { formatConversationTime } from "@/lib/utils";

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const onlineUserIds = useChatStore((s) => s.onlineUserIds);

  const { data: convData } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiRequest("/api/conversations"),
    enabled: Boolean(user?._id),
  });

  const { data: groupData } = useQuery({
    queryKey: ["groups"],
    queryFn: () => apiRequest("/api/groups"),
    enabled: Boolean(user?._id),
  });

  const { data: statusData } = useQuery({
    queryKey: ["statuses"],
    queryFn: () => apiRequest("/api/status"),
    enabled: Boolean(user?._id),
  });

  const { data: callData } = useQuery({
    queryKey: ["calls"],
    queryFn: () => apiRequest("/api/calls"),
    enabled: Boolean(user?._id),
  });

  const { data: notifData } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => apiRequest("/api/notifications"),
    enabled: Boolean(user?._id),
  });

  const conversations = convData?.conversations || [];
  const groups = groupData?.groups || [];
  const statuses = statusData?.statuses || [];
  const calls = callData?.calls || [];
  const unreadTotal = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const stats = [
    { label: "Active Chats", value: conversations.length, sub: `${unreadTotal} unread`, icon: MessageSquare, href: "/chats" },
    { label: "Groups", value: groups.length, sub: "Team & community", icon: Users, href: "/groups" },
    { label: "Active Stories", value: statuses.length, sub: "24h expiring", icon: CircleDot, href: "/status" },
    { label: "Call Logs", value: calls.length, sub: `${notifData?.unreadCount || 0} alerts`, icon: Phone, href: "/calls/history" },
  ];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Welcome back, {user?.name || "there"}
            </h1>
            <p className="text-sm text-fg-muted mt-1">
              {Object.keys(onlineUserIds).length} online now • Real-time messaging &amp; calls ready
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/chats"
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <MessageSquare className="h-4 w-4" /> Open Chats
            </Link>
            <Link
              href="/calls/video"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-fg-primary hover:bg-elevated transition-colors"
            >
              <Video className="h-4 w-4 text-accent" /> Video Call
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <Link key={s.label} href={s.href}>
                <Card className="p-5 hover:border-accent transition-colors h-full">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                      {s.label}
                    </span>
                    <div className="h-9 w-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold mt-3">{s.value}</p>
                  <p className="text-xs text-fg-muted mt-1">{s.sub}</p>
                </Card>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-5 lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Recent Conversations</h2>
              <Link href="/chats" className="text-xs font-medium text-accent flex items-center gap-1 hover:underline">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {conversations.length === 0 ? (
              <p className="text-sm text-fg-muted py-6 text-center">
                No conversations yet. Visit <Link href="/contacts" className="text-accent underline">Contacts</Link> to start chatting.
              </p>
            ) : (
              <div className="space-y-2">
                {conversations.slice(0, 6).map((c) => {
                  const other = c.participants?.find((p) => String(p._id) !== String(user?._id));
                  const title = c.type === "group" ? c.group?.name || "Group" : other?.name || "User";
                  const avatar = c.type === "group" ? c.group?.avatar : other?.avatar;
                  return (
                    <Link
                      key={c._id}
                      href={c.type === "group" ? `/groups?id=${c._id}` : `/chats?id=${c._id}`}
                      className="flex items-center justify-between rounded-xl border border-border p-3 hover:bg-elevated transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          src={avatar}
                          name={title}
                          online={c.type === "direct" && other?._id && Boolean(onlineUserIds[String(other._id)])}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{title}</p>
                          <p className="truncate text-xs text-fg-muted">
                            {c.lastMessage?.content || "No messages yet"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] text-fg-muted">
                          {formatConversationTime(c.lastMessageAt)}
                        </span>
                        {c.unreadCount > 0 && <Badge variant="solid">{c.unreadCount}</Badge>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="text-base font-bold">Quick Actions</h2>
            <div className="space-y-2">
              {[
                { href: "/contacts", icon: Users, title: "Find Contacts", desc: "Search and add friends" },
                { href: "/status", icon: CircleDot, title: "Post a Status", desc: "Share 24h stories" },
                { href: "/notifications", icon: Bell, title: "Notifications", desc: `${notifData?.unreadCount || 0} unread alerts` },
                { href: "/privacy", icon: Shield, title: "Privacy Controls", desc: "Last seen, receipts & blocks" },
              ].map(({ href, icon: Icon, title, desc }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-3 rounded-xl border border-border p-3 hover:bg-elevated transition-colors"
                >
                  <div className="h-9 w-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs text-fg-muted">{desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

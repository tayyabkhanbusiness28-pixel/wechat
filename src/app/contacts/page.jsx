"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, UserPlus, UserMinus, MessageSquare, Phone, Video, Ban } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { useSocket } from "@/hooks/useSocket";
import { useChatStore } from "@/store/useChatStore";
import AppShell from "@/components/layout/AppShell";
import { Card, Skeleton } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export default function ContactsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { startCall } = useSocket() || {};
  const onlineUserIds = useChatStore((s) => s.onlineUserIds);
  const [search, setSearch] = useState("");
  const [contactsOnly, setContactsOnly] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["users", search, contactsOnly],
    queryFn: () =>
      apiRequest(`/api/users?q=${encodeURIComponent(search)}&contacts=${contactsOnly}`),
  });

  const handleToggleContact = async (user) => {
    try {
      await apiRequest("/api/users", {
        method: "POST",
        body: { userId: user._id, action: user.isContact ? "remove" : "add" },
      });
      toast.success(user.isContact ? "Removed from contacts" : "Added to contacts");
      refetch();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMessage = async (userId) => {
    try {
      const { conversation } = await apiRequest("/api/conversations", {
        method: "POST",
        body: { participantId: userId },
      });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      router.push(`/chats?id=${conversation._id}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleBlock = async (userId) => {
    try {
      await apiRequest("/api/users/block", {
        method: "POST",
        body: { userId },
      });
      toast.success("User blocked");
      refetch();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const users = data?.users || [];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Contacts</h1>
            <p className="text-sm text-fg-muted">Discover friends, message, or start a call</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={!contactsOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setContactsOnly(false)}
            >
              All Users
            </Button>
            <Button
              variant={contactsOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setContactsOnly(true)}
            >
              My Contacts
            </Button>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-fg-muted" />
          <Input
            placeholder="Search name, username, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <Card className="p-10 text-center text-sm text-fg-muted">
            No matching users found.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {users.map((u) => {
              const online = Boolean(onlineUserIds[String(u._id)]);
              return (
                <Card key={u._id} className="p-4 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <UserAvatar src={u.avatar} name={u.name} online={online} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-fg-primary">{u.name}</p>
                      <p className="truncate text-xs text-fg-muted">@{u.username}</p>
                      <p className="text-xs text-fg-muted mt-1 line-clamp-2">{u.bio}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button size="sm" onClick={() => handleMessage(u._id)}>
                      <MessageSquare className="h-3.5 w-3.5" /> Chat
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      title="Audio Call"
                      onClick={() => startCall?.({ targetUsers: [u], callType: "audio" })}
                    >
                      <Phone className="h-3.5 w-3.5 text-accent" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      title="Video Call"
                      onClick={() => startCall?.({ targetUsers: [u], callType: "video" })}
                    >
                      <Video className="h-3.5 w-3.5 text-accent" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      title={u.isContact ? "Remove Contact" : "Add Contact"}
                      onClick={() => handleToggleContact(u)}
                    >
                      {u.isContact ? (
                        <UserMinus className="h-3.5 w-3.5" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Block User"
                      onClick={() => handleBlock(u._id)}
                    >
                      <Ban className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

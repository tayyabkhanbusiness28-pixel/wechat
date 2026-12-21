"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatStore } from "@/store/useChatStore";
import AppShell from "@/components/layout/AppShell";
import ConversationList from "@/components/chat/ConversationList";
import ChatWindow from "@/components/chat/ChatWindow";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

function ChatsContent() {
  const me = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const urlConvId = params.get("id");
  const { activeConversationId, setActiveConversationId } = useChatStore();

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiRequest("/api/conversations"),
    enabled: Boolean(me?._id),
  });

  const { data: usersData } = useQuery({
    queryKey: ["users-search", userSearch],
    queryFn: () => apiRequest(`/api/users?q=${encodeURIComponent(userSearch)}`),
    enabled: Boolean(newChatOpen),
  });

  useEffect(() => {
    if (urlConvId) {
      setActiveConversationId(urlConvId);
    }
  }, [urlConvId, setActiveConversationId]);

  const conversations = data?.conversations || [];
  const activeConversation = conversations.find((c) => c._id === activeConversationId) || null;

  const startDirectChat = async (participantId) => {
    try {
      const { conversation } = await apiRequest("/api/conversations", {
        method: "POST",
        body: { participantId },
      });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      setActiveConversationId(conversation._id);
      setNewChatOpen(false);
    } catch (err) {
      toast.error(err.message || "Could not start chat");
    }
  };

  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <div className={`${activeConversation ? "hidden md:flex" : "flex"} w-full md:w-auto h-full`}>
        <ConversationList
          conversations={conversations}
          isLoading={isLoading}
          filterType="all"
          onSelect={(c) => setActiveConversationId(c._id)}
          onNewAction={() => setNewChatOpen(true)}
        />
      </div>

      <div className={`${activeConversation ? "flex" : "hidden md:flex"} flex-1 min-w-0 h-full`}>
        <ChatWindow
          conversation={activeConversation}
          onBack={() => setActiveConversationId(null)}
        />
      </div>

      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent title="Start New Chat" description="Search for a ChatWave user to message">
          <div className="space-y-4">
            <Input
              placeholder="Search by name, username, or email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(usersData?.users || []).length === 0 ? (
                <p className="text-xs text-fg-muted text-center py-6">No users found.</p>
              ) : (
                (usersData?.users || []).map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between rounded-xl border border-border p-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar src={u.avatar} name={u.name} online={u.status === "online"} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{u.name}</p>
                        <p className="truncate text-xs text-fg-muted">@{u.username}</p>
                      </div>
                    </div>
                    <Button size="sm" onClick={() => startDirectChat(u._id)}>
                      Message
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ChatsPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-6 text-sm text-fg-muted">Loading chats...</div>}>
        <ChatsContent />
      </Suspense>
    </AppShell>
  );
}

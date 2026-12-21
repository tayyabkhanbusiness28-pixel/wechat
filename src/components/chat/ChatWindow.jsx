"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone, Video, Search, Info, Pin, ArrowLeft, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/services/apiClient";
import { formatLastSeen } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatStore } from "@/store/useChatStore";
import { useSocket } from "@/hooks/useSocket";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/card";
import MessageBubble from "./MessageBubble";
import MessageInput from "./MessageInput";

const GroupInfoModal = dynamic(() => import("./GroupInfoModal"), { ssr: false });
const ForwardModal = dynamic(() => import("./ForwardModal"), { ssr: false });

export default function ChatWindow({ conversation, onBack }) {
  const me = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const {
    onlineUserIds,
    typingByConversation,
    forwardingMessage,
    setReplyingTo,
    setEditingMessage,
    setForwardingMessage,
    setActiveConversationId,
  } = useChatStore();
  const { socket, startCall } = useSocket() || {};

  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [extraMessages, setExtraMessages] = useState([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const bottomRef = useRef(null);

  const convId = conversation?._id;

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["messages", convId, searchQuery],
    queryFn: () =>
      apiRequest(
        `/api/messages?conversationId=${convId}&limit=30${
          searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""
        }`
      ),
    enabled: Boolean(convId),
  });

  useEffect(() => {
    setExtraMessages([]);
    setHasMoreOlder(Boolean(data?.hasMore));
    setNextCursor(data?.nextCursor || null);
  }, [convId, data?.hasMore, data?.nextCursor]);

  useEffect(() => {
    if (!convId) return;
    socket?.emit("conversation:join", { conversationId: convId });
    socket?.emit("message:read", { conversationId: convId });
    apiRequest(`/api/conversations/${convId}`, {
      method: "PATCH",
      body: { action: "read" },
    })
      .then(() => queryClient.invalidateQueries({ queryKey: ["conversations"] }))
      .catch(() => {});

    return () => {
      socket?.emit("conversation:leave", { conversationId: convId });
    };
  }, [convId, socket, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.messages?.length]);

  if (!conversation) {
    return (
      <div className="hidden md:flex flex-1 flex-col items-center justify-center bg-canvas p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent mb-4">
          <MessageSquare className="h-8 w-8" />
        </div>
        <h3 className="text-xl font-bold text-fg-primary">Welcome to ChatWave</h3>
        <p className="mt-1 max-w-sm text-sm text-fg-muted">
          Select a conversation or start a new chat to message, share media, and launch HD audio/video calls.
        </p>
      </div>
    );
  }

  const other = conversation.participants?.find((p) => String(p._id) !== String(me?._id));
  const title =
    conversation.type === "group" ? conversation.group?.name || "Group" : other?.name || "User";
  const avatar = conversation.type === "group" ? conversation.group?.avatar : other?.avatar;
  const isOnline =
    conversation.type === "direct" && other?._id && Boolean(onlineUserIds[String(other._id)]);
  const typingNames = Object.values(typingByConversation[convId] || {});

  const callTargets = (conversation.participants || []).filter(
    (p) => String(p._id) !== String(me?._id)
  );

  const loadOlder = async () => {
    if (!nextCursor) return;
    try {
      const older = await apiRequest(
        `/api/messages?conversationId=${convId}&cursor=${encodeURIComponent(nextCursor)}&limit=30`
      );
      setExtraMessages((prev) => [...(older.messages || []), ...prev]);
      setHasMoreOlder(Boolean(older.hasMore));
      setNextCursor(older.nextCursor || null);
    } catch {
      toast.error("Failed to load older messages");
    }
  };

  const handleReact = async (messageId, emoji) => {
    try {
      const { message } = await apiRequest(`/api/messages/${messageId}`, {
        method: "PATCH",
        body: { action: "react", emoji },
      });
      socket?.emit("message:updated", { conversationId: convId, message });
      refetch();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePin = async (messageId) => {
    try {
      const { message } = await apiRequest(`/api/messages/${messageId}`, {
        method: "PATCH",
        body: { action: "pin" },
      });
      socket?.emit("message:updated", { conversationId: convId, message });
      refetch();
      toast.success(message.isPinned ? "Message pinned" : "Message unpinned");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (messageId, scope) => {
    try {
      await apiRequest(`/api/messages/${messageId}?scope=${scope}`, { method: "DELETE" });
      socket?.emit("message:deleted", { conversationId: convId, messageId, scope });
      refetch();
      toast.success("Message deleted");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const messages = [...extraMessages, ...(data?.messages || [])];
  const pinnedList = messages.filter((m) => m.isPinned && !m.isDeleted);

  return (
    <div className="flex flex-1 flex-col bg-canvas min-w-0 h-full">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} className="md:hidden">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <UserAvatar src={avatar} name={title} online={isOnline} size="md" />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-fg-primary">{title}</h3>
            <p className="truncate text-xs text-fg-muted">
              {typingNames.length > 0 ? (
                <span className="text-accent font-medium">{typingNames.join(", ")} typing...</span>
              ) : conversation.type === "group" ? (
                `${conversation.participants?.length || 0} members`
              ) : isOnline ? (
                <span className="text-success">Online</span>
              ) : (
                formatLastSeen(other?.lastSeen)
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="icon" title="Search messages" onClick={() => setShowSearch((v) => !v)}>
            <Search className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Audio Call"
            onClick={() =>
              startCall?.({
                targetUsers: callTargets,
                callType: "audio",
                isGroup: conversation.type === "group",
                conversationId: convId,
              })
            }
          >
            <Phone className="h-4 w-4 text-accent" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Video Call"
            onClick={() =>
              startCall?.({
                targetUsers: callTargets,
                callType: "video",
                isGroup: conversation.type === "group",
                conversationId: convId,
              })
            }
          >
            <Video className="h-4 w-4 text-accent" />
          </Button>
          {conversation.type === "group" && (
            <Button variant="ghost" size="icon" title="Group Info" onClick={() => setGroupModalOpen(true)}>
              <Info className="h-4 w-4" />
            </Button>
          )}
        </div>
      </header>

      {showSearch && (
        <div className="border-b border-border bg-surface px-4 py-2">
          <Input
            placeholder="Search messages in this chat..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 text-xs"
          />
        </div>
      )}

      {pinnedList.length > 0 && (
        <div className="flex items-center gap-2 border-b border-border bg-accent-soft/60 px-4 py-1.5 text-xs text-fg-primary">
          <Pin className="h-3.5 w-3.5 text-accent shrink-0" />
          <span className="truncate font-medium">
            Pinned: {pinnedList[pinnedList.length - 1].content || "Attachment"}
          </span>
        </div>
      )}

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {hasMoreOlder && (
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={loadOlder}>
              Load older messages
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-56" />
            <Skeleton className="h-12 w-64 ml-auto" />
            <Skeleton className="h-16 w-72" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-fg-muted">
            No messages yet. Say hello!
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              isMine={String(msg.sender?._id || msg.sender) === String(me?._id)}
              isGroup={conversation.type === "group"}
              onReply={setReplyingTo}
              onEdit={setEditingMessage}
              onDelete={handleDelete}
              onReact={handleReact}
              onPin={handlePin}
              onForward={setForwardingMessage}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <MessageInput conversationId={convId} onMessageSent={() => refetch()} />

      <GroupInfoModal
        groupId={conversation.group?._id || conversation.group}
        open={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        onGroupDeletedOrLeft={() => setActiveConversationId(null)}
      />

      <ForwardModal message={forwardingMessage} onClose={() => setForwardingMessage(null)} />
    </div>
  );
}

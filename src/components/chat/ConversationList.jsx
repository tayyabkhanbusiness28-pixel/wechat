"use client";

import { useState } from "react";
import { Search, Plus, Users, MessageSquarePlus } from "lucide-react";
import { cn, formatConversationTime } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatStore } from "@/store/useChatStore";
import { UserAvatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/card";

export default function ConversationList({
  conversations = [],
  isLoading = false,
  filterType = "all",
  onSelect,
  onNewAction,
}) {
  const [search, setSearch] = useState("");
  const me = useAuthStore((s) => s.user);
  const { activeConversationId, onlineUserIds, typingByConversation } = useChatStore();

  const filtered = conversations.filter((conv) => {
    if (filterType !== "all" && conv.type !== filterType) return false;
    const other = conv.participants?.find((p) => String(p._id) !== String(me?._id));
    const title = conv.type === "group" ? conv.group?.name || "Group" : other?.name || "User";
    return title.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="flex h-full w-full md:w-80 shrink-0 flex-col border-r border-border bg-surface">
      <div className="p-3.5 border-b border-border space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-fg-primary">
            {filterType === "group" ? "Group Chats" : "Messages"}
          </h2>
          {onNewAction && (
            <Button size="sm" onClick={onNewAction} className="rounded-full">
              <Plus className="h-4 w-4" />
              {filterType === "group" ? "New Group" : "New Chat"}
            </Button>
          )}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-fg-muted" />
          <Input
            placeholder="Search conversations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 bg-elevated/60"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center text-fg-muted">
            <MessageSquarePlus className="h-8 w-8 mb-2 text-accent" />
            <p className="text-sm font-medium text-fg-primary">No conversations yet</p>
            <p className="text-xs mt-1">Start a new chat or group to message in real time.</p>
          </div>
        ) : (
          filtered.map((conv) => {
            const other = conv.participants?.find((p) => String(p._id) !== String(me?._id));
            const title =
              conv.type === "group" ? conv.group?.name || "Group" : other?.name || "Unknown User";
            const avatar = conv.type === "group" ? conv.group?.avatar : other?.avatar;
            const isOnline =
              conv.type === "direct" && other?._id && Boolean(onlineUserIds[String(other._id)]);
            const isActive = activeConversationId === conv._id;
            const typingMap = typingByConversation[conv._id] || {};
            const typingNames = Object.values(typingMap);

            return (
              <button
                key={conv._id}
                type="button"
                onClick={() => onSelect(conv)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-xl p-2.5 text-left transition-colors cursor-pointer",
                  isActive ? "bg-accent-soft" : "hover:bg-elevated"
                )}
              >
                {conv.type === "group" && !avatar ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                    <Users className="h-5 w-5" />
                  </div>
                ) : (
                  <UserAvatar src={avatar} name={title} online={isOnline} size="md" />
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-fg-primary">{title}</p>
                    <span className="text-[11px] text-fg-muted shrink-0">
                      {formatConversationTime(conv.lastMessageAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="truncate text-xs text-fg-muted">
                      {typingNames.length > 0 ? (
                        <span className="text-accent font-medium">typing...</span>
                      ) : conv.lastMessage?.isDeleted ? (
                        "Message deleted"
                      ) : (
                        conv.lastMessage?.content ||
                        (conv.lastMessage?.type ? `Sent ${conv.lastMessage.type}` : "Start chatting")
                      )}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  Check,
  CheckCheck,
  Download,
  FileText,
  Forward,
  Pencil,
  Pin,
  Reply,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { cn, formatFileSize, formatMessageTime } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "🙏", "🔥"];

export default function MessageBubble({
  message,
  isMine,
  isGroup,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
  onForward,
}) {
  const [showActions, setShowActions] = useState(false);

  if (message.type === "system") {
    return (
      <div className="flex justify-center my-2">
        <span className="rounded-full bg-elevated px-3 py-1 text-xs text-fg-muted border border-border">
          {message.content}
        </span>
      </div>
    );
  }

  const readCount = (message.readBy || []).length;
  const deliveredCount = (message.deliveredTo || []).length;
  const isRead = readCount > 1;
  const isDelivered = deliveredCount > 1;

  const groupedReactions = (message.reactions || []).reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {});

  return (
    <div
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      className={cn("group flex gap-2 max-w-[85%] md:max-w-[70%]", isMine ? "ml-auto flex-row-reverse" : "mr-auto")}
    >
      {!isMine && isGroup && (
        <UserAvatar src={message.sender?.avatar} name={message.sender?.name} size="sm" className="mt-1" />
      )}

      <div className="flex flex-col gap-1">
        <div
          className={cn(
            "relative rounded-2xl px-3.5 py-2.5 text-sm shadow-xs transition-all",
            isMine
              ? "bg-accent text-white rounded-br-sm"
              : "bg-surface text-fg-primary border border-border rounded-bl-sm"
          )}
        >
          {isGroup && !isMine && (
            <p className="text-[11px] font-semibold text-accent mb-0.5">{message.sender?.name}</p>
          )}

          {message.isForwarded && (
            <p className={cn("text-[10px] italic mb-1 flex items-center gap-1", isMine ? "text-white/80" : "text-fg-muted")}>
              <Forward className="h-3 w-3" /> Forwarded
            </p>
          )}

          {message.isPinned && (
            <p className={cn("text-[10px] mb-1 flex items-center gap-1", isMine ? "text-white/90" : "text-accent")}>
              <Pin className="h-3 w-3" /> Pinned
            </p>
          )}

          {message.replyTo && (
            <div
              className={cn(
                "mb-2 rounded-lg border-l-2 px-2.5 py-1 text-xs",
                isMine ? "bg-black/15 border-white/70 text-white/90" : "bg-elevated border-accent text-fg-muted"
              )}
            >
              <p className="font-semibold">{message.replyTo.sender?.name || "Message"}</p>
              <p className="truncate">{message.replyTo.content || message.replyTo.type}</p>
            </div>
          )}

          {/* Attachments */}
          {!message.isDeleted && message.attachment?.url && (
            <div className="mb-2 space-y-1.5">
              {message.type === "image" && (
                <a href={message.attachment.url} target="_blank" rel="noreferrer">
                  <img
                    src={message.attachment.url}
                    alt={message.attachment.name || "Image"}
                    className="max-h-64 rounded-xl object-cover"
                  />
                </a>
              )}
              {message.type === "video" && (
                <video src={message.attachment.url} controls className="max-h-64 rounded-xl w-full" />
              )}
              {(message.type === "audio" || message.type === "voice") && (
                <audio src={message.attachment.url} controls className="max-w-full" />
              )}
              {(message.type === "pdf" || message.type === "document") && (
                <a
                  href={message.attachment.url}
                  target="_blank"
                  rel="noreferrer"
                  download={message.attachment.name}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl p-2.5 border",
                    isMine ? "border-white/25 bg-black/15 text-white" : "border-border bg-elevated text-fg-primary"
                  )}
                >
                  <FileText className="h-5 w-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{message.attachment.name || "Document"}</p>
                    <p className="text-[10px] opacity-80">{formatFileSize(message.attachment.size)}</p>
                  </div>
                  <Download className="h-4 w-4 shrink-0" />
                </a>
              )}
            </div>
          )}

          {message.content && (
            <p className={cn("whitespace-pre-wrap break-words", message.isDeleted && "italic opacity-75")}>
              {message.content}
            </p>
          )}

          <div
            className={cn(
              "mt-1 flex items-center justify-end gap-1.5 text-[10px]",
              isMine ? "text-white/80" : "text-fg-muted"
            )}
          >
            {message.isEdited && <span>edited</span>}
            <span>{formatMessageTime(message.createdAt)}</span>
            {isMine &&
              (isRead ? (
                <CheckCheck className="h-3.5 w-3.5 text-white" />
              ) : isDelivered ? (
                <CheckCheck className="h-3.5 w-3.5 opacity-70" />
              ) : (
                <Check className="h-3.5 w-3.5 opacity-70" />
              ))}
          </div>
        </div>

        {/* Reactions */}
        {Object.keys(groupedReactions).length > 0 && (
          <div className={cn("flex flex-wrap gap-1", isMine ? "justify-end" : "justify-start")}>
            {Object.entries(groupedReactions).map(([emoji, count]) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact?.(message._id, emoji)}
                className="rounded-full border border-border bg-surface px-2 py-0.5 text-xs shadow-2xs hover:bg-elevated cursor-pointer"
              >
                {emoji} {count > 1 ? count : ""}
              </button>
            ))}
          </div>
        )}

        {/* Hover Quick Toolbar */}
        {showActions && !message.isDeleted && (
          <div
            className={cn(
              "flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface px-2 py-1 shadow-md text-xs",
              isMine ? "self-end" : "self-start"
            )}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact?.(message._id, emoji)}
                className="hover:scale-125 transition-transform px-0.5 cursor-pointer"
              >
                {emoji}
              </button>
            ))}
            <span className="h-3 w-px bg-border mx-1" />
            <button type="button" onClick={() => onReply?.(message)} title="Reply" className="p-1 hover:text-accent cursor-pointer">
              <Reply className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => onForward?.(message)} title="Forward" className="p-1 hover:text-accent cursor-pointer">
              <Forward className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => onPin?.(message._id)} title="Pin" className="p-1 hover:text-accent cursor-pointer">
              <Pin className="h-3.5 w-3.5" />
            </button>
            {isMine && message.type === "text" && (
              <button type="button" onClick={() => onEdit?.(message)} title="Edit" className="p-1 hover:text-accent cursor-pointer">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete?.(message._id, isMine ? "everyone" : "me")}
              title={isMine ? "Delete for everyone" : "Delete for me"}
              className="p-1 hover:text-danger cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

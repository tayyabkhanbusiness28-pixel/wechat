"use client";

import { useEffect } from "react";
import { Eye, Trash2, X } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { formatConversationTime } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default function StatusViewerModal({ status, currentUserId, onClose, onDelete }) {
  useEffect(() => {
    if (!status?._id) return;
    apiRequest(`/api/status/${status._id}`, { method: "POST" }).catch(() => {});
  }, [status?._id]);

  if (!status) return null;
  const isOwner = String(status.user?._id) === String(currentUserId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="relative w-full max-w-md rounded-3xl border border-border bg-surface overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <UserAvatar src={status.user?.avatar} name={status.user?.name} size="sm" />
            <div>
              <p className="text-sm font-semibold">{status.user?.name}</p>
              <p className="text-[11px] text-fg-muted">{formatConversationTime(status.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isOwner && (
              <Button variant="ghost" size="icon" onClick={() => onDelete?.(status._id)}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-[340px] flex items-center justify-center bg-black">
          {status.type === "text" && (
            <div
              className="w-full min-h-[340px] flex items-center justify-center p-8 text-center text-white text-xl font-semibold"
              style={{ backgroundColor: status.backgroundColor || "var(--accent)" }}
            >
              {status.text}
            </div>
          )}
          {status.type === "image" && (
            <img src={status.mediaUrl} alt={status.caption || "Status"} className="max-h-[420px] w-full object-contain" />
          )}
          {status.type === "video" && (
            <video src={status.mediaUrl} controls autoPlay className="max-h-[420px] w-full" />
          )}
        </div>

        {status.caption && (
          <p className="px-4 py-2 text-sm text-fg-primary bg-surface border-t border-border">
            {status.caption}
          </p>
        )}

        <div className="p-4 border-t border-border bg-elevated/50 space-y-2">
          <div className="flex items-center gap-2 text-xs text-fg-muted">
            <Eye className="h-4 w-4 text-accent" />
            <span>{status.viewCount || 0} views</span>
          </div>
          {isOwner && status.viewers?.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {status.viewers.map((v, idx) => (
                <span key={idx} className="rounded-full bg-surface border border-border px-2.5 py-0.5 text-xs">
                  {v.user?.name || "Viewer"}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import { useSocket } from "@/hooks/useSocket";

export default function ForwardModal({ message, onClose }) {
  const me = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { socket } = useSocket() || {};
  const [selected, setSelected] = useState([]);
  const [sending, setSending] = useState(false);

  const { data } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiRequest("/api/conversations"),
    enabled: Boolean(message),
  });

  if (!message) return null;

  const conversations = data?.conversations || [];
  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleForward = async () => {
    if (!selected.length) return;
    setSending(true);
    try {
      const res = await apiRequest(`/api/messages/${message._id}`, {
        method: "PATCH",
        body: { action: "forward", targetConversationIds: selected },
      });
      for (const fwd of res.forwardedMessages || []) {
        socket?.emit("message:send", { conversationId: fwd.conversation, message: fwd });
      }
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast.success(`Forwarded to ${selected.length} chat(s)`);
      onClose();
    } catch (err) {
      toast.error(err.message || "Forward failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={Boolean(message)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Forward Message" description="Choose conversations to forward to">
        <div className="space-y-2 max-h-64 overflow-y-auto mb-4">
          {conversations.map((conv) => {
            const other = conv.participants?.find((p) => String(p._id) !== String(me?._id));
            const label = conv.type === "group" ? conv.group?.name : other?.name || "Chat";
            const checked = selected.includes(conv._id);
            return (
              <label
                key={conv._id}
                className="flex items-center justify-between rounded-xl border border-border p-2.5 cursor-pointer hover:bg-elevated"
              >
                <span className="text-sm font-medium">{label}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(conv._id)}
                  className="h-4 w-4 accent-accent"
                />
              </label>
            );
          })}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleForward} disabled={sending || !selected.length}>
            {sending ? "Forwarding..." : `Forward (${selected.length})`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

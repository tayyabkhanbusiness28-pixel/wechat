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
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function GroupsContent() {
  const me = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const urlConvId = params.get("id");
  const { activeConversationId, setActiveConversationId } = useChatStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [creating, setCreating] = useState(false);

  const { data: convData, isLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiRequest("/api/conversations"),
    enabled: Boolean(me?._id),
  });

  const { data: usersData } = useQuery({
    queryKey: ["users-all"],
    queryFn: () => apiRequest("/api/users"),
    enabled: Boolean(createOpen),
  });

  useEffect(() => {
    if (urlConvId) setActiveConversationId(urlConvId);
  }, [urlConvId, setActiveConversationId]);

  const conversations = (convData?.conversations || []).filter((c) => c.type === "group");
  const activeConversation = conversations.find((c) => c._id === activeConversationId) || null;

  const toggleMember = (id) =>
    setSelectedMembers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Enter a group name");
    setCreating(true);
    try {
      const res = await apiRequest("/api/groups", {
        method: "POST",
        body: { name: name.trim(), description: description.trim(), memberIds: selectedMembers },
      });
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      setActiveConversationId(res.conversationId);
      setCreateOpen(false);
      setName("");
      setDescription("");
      setSelectedMembers([]);
      toast.success("Group created!");
    } catch (err) {
      toast.error(err.message || "Failed to create group");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-1 h-full overflow-hidden">
      <div className={`${activeConversation ? "hidden md:flex" : "flex"} w-full md:w-auto h-full`}>
        <ConversationList
          conversations={conversations}
          isLoading={isLoading}
          filterType="group"
          onSelect={(c) => setActiveConversationId(c._id)}
          onNewAction={() => setCreateOpen(true)}
        />
      </div>

      <div className={`${activeConversation ? "flex" : "hidden md:flex"} flex-1 min-w-0 h-full`}>
        <ChatWindow
          conversation={activeConversation}
          onBack={() => setActiveConversationId(null)}
        />
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent title="Create Group" description="Start a group conversation with members & admin controls">
          <form onSubmit={handleCreateGroup} className="space-y-4">
            <Input
              placeholder="Group name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Textarea
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-fg-muted">Select Members</p>
              <div className="max-h-48 overflow-y-auto space-y-1.5">
                {(usersData?.users || []).map((u) => (
                  <label
                    key={u._id}
                    className="flex items-center justify-between rounded-xl border border-border p-2 cursor-pointer hover:bg-elevated text-sm"
                  >
                    <span>
                      {u.name} <span className="text-xs text-fg-muted">@{u.username}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedMembers.includes(u._id)}
                      onChange={() => toggleMember(u._id)}
                      className="h-4 w-4 accent-accent"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating..." : "Create Group"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function GroupsPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-6 text-sm text-fg-muted">Loading groups...</div>}>
        <GroupsContent />
      </Suspense>
    </AppShell>
  );
}

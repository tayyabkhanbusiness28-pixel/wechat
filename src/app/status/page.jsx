"use client";

import { useState, useRef } from "react";
import dynamic from "next/dynamic";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Eye, Image as ImageIcon, Type } from "lucide-react";
import { apiRequest, uploadWithProgress } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import { formatConversationTime } from "@/lib/utils";
import AppShell from "@/components/layout/AppShell";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/avatar";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const StatusViewerModal = dynamic(() => import("@/components/status/StatusViewerModal"), {
  ssr: false,
});

export default function StatusPage() {
  const me = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [type, setType] = useState("text");
  const [text, setText] = useState("");
  const [caption, setCaption] = useState("");
  const [privacy, setPrivacy] = useState("contacts");
  const [mediaUrl, setMediaUrl] = useState("");
  const [publicId, setPublicId] = useState("");
  const [progress, setProgress] = useState(0);
  const fileRef = useRef(null);

  const { data, refetch } = useQuery({
    queryKey: ["statuses"],
    queryFn: () => apiRequest("/api/status"),
    enabled: Boolean(me?._id),
  });

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setProgress(1);
      const uploaded = await uploadWithProgress(file, setProgress);
      setMediaUrl(uploaded.url);
      setPublicId(uploaded.publicId);
      setType(file.type.startsWith("video/") ? "video" : "image");
      toast.success("Media uploaded");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProgress(0);
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    try {
      await apiRequest("/api/status", {
        method: "POST",
        body: { type, text, mediaUrl, publicId, caption, privacy },
      });
      toast.success("Status published for 24 hours!");
      setCreateOpen(false);
      setText("");
      setCaption("");
      setMediaUrl("");
      setPublicId("");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["statuses"] });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/status/${id}`, { method: "DELETE" });
      toast.success("Status deleted");
      setViewing(null);
      refetch();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const statuses = data?.statuses || [];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Status &amp; Stories</h1>
            <p className="text-sm text-fg-muted">Share moments that automatically expire after 24 hours</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Add Status
          </Button>
        </div>

        {statuses.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <p className="text-sm text-fg-muted">No active statuses right now.</p>
            <Button variant="outline" onClick={() => setCreateOpen(true)}>
              Post the first status
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {statuses.map((s) => (
              <button
                key={s._id}
                type="button"
                onClick={() => setViewing(s)}
                className="text-left rounded-2xl border border-border bg-surface overflow-hidden hover:border-accent transition-all cursor-pointer"
              >
                <div className="h-44 flex items-center justify-center bg-accent text-white p-4 relative">
                  {s.type === "text" && (
                    <p className="text-center font-semibold line-clamp-4">{s.text}</p>
                  )}
                  {s.type === "image" && (
                    <img src={s.mediaUrl} alt={s.caption || "Status"} className="h-full w-full object-cover absolute inset-0" />
                  )}
                  {s.type === "video" && (
                    <video src={s.mediaUrl} className="h-full w-full object-cover absolute inset-0" />
                  )}
                  <Badge variant="solid" className="absolute top-3 right-3 capitalize">
                    {s.privacy}
                  </Badge>
                </div>
                <div className="p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar src={s.user?.avatar} name={s.user?.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{s.user?.name}</p>
                      <p className="text-[11px] text-fg-muted">{formatConversationTime(s.createdAt)}</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-xs text-fg-muted">
                    <Eye className="h-3.5 w-3.5 text-accent" /> {s.viewCount || 0}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent title="Create Status" description="Visible for 24 hours with privacy controls">
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={type === "text" ? "default" : "outline"} onClick={() => setType("text")}>
                  <Type className="h-4 w-4" /> Text
                </Button>
                <Button type="button" size="sm" variant={type !== "text" ? "default" : "outline"} onClick={() => fileRef.current?.click()}>
                  <ImageIcon className="h-4 w-4" /> Upload Image / Video
                </Button>
                <input ref={fileRef} type="file" hidden accept="image/*,video/*" onChange={handleUpload} />
              </div>

              {progress > 0 && (
                <p className="text-xs text-accent">Uploading: {progress}%</p>
              )}

              {type === "text" ? (
                <Textarea
                  placeholder="Share what's on your mind..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  required
                />
              ) : (
                <div className="space-y-2">
                  {mediaUrl && (
                    <div className="rounded-xl overflow-hidden border border-border max-h-48">
                      {type === "image" ? (
                        <img src={mediaUrl} alt="Preview" className="w-full h-48 object-cover" />
                      ) : (
                        <video src={mediaUrl} controls className="w-full h-48" />
                      )}
                    </div>
                  )}
                  <Input
                    placeholder="Caption (optional)"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-fg-muted">Privacy</label>
                <select
                  value={privacy}
                  onChange={(e) => setPrivacy(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm"
                >
                  <option value="contacts">My Contacts</option>
                  <option value="everyone">Everyone</option>
                  <option value="selected">Selected Contacts</option>
                  <option value="except">Hide from Some</option>
                </select>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Publish Status</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {viewing && (
          <StatusViewerModal
            status={viewing}
            currentUserId={me?._id}
            onClose={() => setViewing(null)}
            onDelete={handleDelete}
          />
        )}
      </div>
    </AppShell>
  );
}

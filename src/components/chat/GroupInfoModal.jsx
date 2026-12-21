"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Megaphone, ShieldCheck, Trash2, UserPlus, LogOut } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { UserAvatar } from "@/components/ui/avatar";
import { apiRequest } from "@/services/apiClient";

export default function GroupInfoModal({ groupId, open, onClose, onGroupDeletedOrLeft }) {
  const queryClient = useQueryClient();
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [searchUser, setSearchUser] = useState("");

  const { data, refetch } = useQuery({
    queryKey: ["group-detail", groupId],
    queryFn: () => apiRequest(`/api/groups/${groupId}`),
    enabled: Boolean(groupId && open),
  });

  const { data: usersData } = useQuery({
    queryKey: ["users-search", searchUser],
    queryFn: () => apiRequest(`/api/users?q=${encodeURIComponent(searchUser)}`),
    enabled: Boolean(open),
  });

  const group = data?.group;
  const members = data?.members || [];
  const myRole = data?.myRole || "member";
  const isAdmin = myRole === "owner" || myRole === "admin";

  const [nameDraft, setNameDraft] = useState("");
  const [descDraft, setDescDraft] = useState("");

  const runAction = async (payload, msg) => {
    try {
      await apiRequest(`/api/groups/${groupId}`, { method: "PATCH", body: payload });
      toast.success(msg);
      await refetch();
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (err) {
      toast.error(err.message || "Action failed");
    }
  };

  if (!open || !groupId) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent title={group?.name || "Group Settings"} description={`${members.length} members • Your role: ${myRole}`}>
        {group && (
          <div className="space-y-5">
            {/* Group Info */}
            <div className="space-y-2 rounded-xl border border-border p-3 bg-elevated/40">
              <Input
                placeholder={group.name}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
              />
              <Textarea
                placeholder={group.description || "Group description..."}
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
              />
              <Button
                size="sm"
                onClick={() =>
                  runAction(
                    {
                      action: "updateInfo",
                      name: nameDraft || group.name,
                      description: descDraft !== "" ? descDraft : group.description,
                    },
                    "Group info updated"
                  )
                }
              >
                Save Group Info
              </Button>
            </div>

            {/* Admin Permissions */}
            {isAdmin && (
              <div className="space-y-2 rounded-xl border border-border p-3">
                <p className="text-xs font-semibold uppercase text-fg-muted flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-accent" /> Group Permissions
                </p>
                <div className="flex items-center justify-between text-sm">
                  <span>Only admins can message</span>
                  <Switch
                    checked={Boolean(group.permissions?.onlyAdminsCanMessage)}
                    onCheckedChange={(v) =>
                      runAction({ action: "permissions", permissions: { onlyAdminsCanMessage: v } }, "Permissions updated")
                    }
                  />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>Only admins can edit info</span>
                  <Switch
                    checked={Boolean(group.permissions?.onlyAdminsCanEditInfo)}
                    onCheckedChange={(v) =>
                      runAction({ action: "permissions", permissions: { onlyAdminsCanEditInfo: v } }, "Permissions updated")
                    }
                  />
                </div>
              </div>
            )}

            {/* Announcements */}
            <div className="space-y-2 rounded-xl border border-border p-3">
              <p className="text-xs font-semibold uppercase text-fg-muted flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-accent" /> Announcements
              </p>
              {isAdmin && (
                <div className="space-y-2">
                  <Input
                    placeholder="Announcement title"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                  />
                  <Textarea
                    placeholder="Announcement message..."
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                  />
                  <Button
                    size="sm"
                    onClick={async () => {
                      await runAction(
                        { action: "announcement", title: annTitle, body: annBody },
                        "Announcement posted"
                      );
                      setAnnTitle("");
                      setAnnBody("");
                    }}
                  >
                    Post Announcement
                  </Button>
                </div>
              )}
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {(group.announcements || []).map((a) => (
                  <div key={a._id} className="rounded-lg bg-elevated p-2 text-xs">
                    <p className="font-semibold text-fg-primary">{a.title}</p>
                    <p className="text-fg-muted">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Members */}
            <div className="space-y-2 rounded-xl border border-border p-3">
              <p className="text-xs font-semibold uppercase text-fg-muted">Members</p>
              {isAdmin && (
                <div className="space-y-2">
                  <Input
                    placeholder="Search user to add..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                  />
                  {searchUser && (
                    <div className="flex flex-wrap gap-1.5">
                      {(usersData?.users || []).slice(0, 5).map((u) => (
                        <Button
                          key={u._id}
                          size="sm"
                          variant="outline"
                          onClick={() => runAction({ action: "addMember", userId: u._id }, `Added ${u.name}`)}
                        >
                          <UserPlus className="h-3.5 w-3.5" /> {u.name}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {members.map((m) => (
                  <div key={m._id} className="flex items-center justify-between text-xs border-b border-border/50 pb-1.5">
                    <div className="flex items-center gap-2">
                      <UserAvatar src={m.user?.avatar} name={m.user?.name} size="sm" />
                      <div>
                        <p className="font-semibold">{m.user?.name}</p>
                        <p className="text-fg-muted capitalize">{m.role}</p>
                      </div>
                    </div>
                    {isAdmin && m.role !== "owner" && (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            runAction(
                              {
                                action: "setRole",
                                userId: m.user?._id,
                                role: m.role === "admin" ? "member" : "admin",
                              },
                              "Role updated"
                            )
                          }
                        >
                          {m.role === "admin" ? "Demote" : "Make Admin"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            runAction({ action: "removeMember", userId: m.user?._id }, "Member removed")
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Danger Zone */}
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                onClick={async () => {
                  await runAction({ action: "leave" }, "Left group");
                  onClose();
                  onGroupDeletedOrLeft?.();
                }}
              >
                <LogOut className="h-4 w-4" /> Leave Group
              </Button>
              {myRole === "owner" && (
                <Button
                  variant="destructive"
                  onClick={async () => {
                    try {
                      await apiRequest(`/api/groups/${groupId}`, { method: "DELETE" });
                      toast.success("Group deleted");
                      queryClient.invalidateQueries({ queryKey: ["groups"] });
                      queryClient.invalidateQueries({ queryKey: ["conversations"] });
                      onClose();
                      onGroupDeletedOrLeft?.();
                    } catch (err) {
                      toast.error(err.message);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete Group
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

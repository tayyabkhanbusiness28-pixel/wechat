"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Shield, Save, UserCheck } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import AppShell from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export default function PrivacyPage() {
  const { user, setUser } = useAuthStore();
  const [lastSeen, setLastSeen] = useState("everyone");
  const [profilePhoto, setProfilePhoto] = useState("everyone");
  const [about, setAbout] = useState("everyone");
  const [groupAddPermission, setGroupAddPermission] = useState("everyone");
  const [readReceipts, setReadReceipts] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data: blockedData, refetch } = useQuery({
    queryKey: ["blocked-users"],
    queryFn: () => apiRequest("/api/users/block"),
  });

  useEffect(() => {
    if (user?.privacy) {
      setLastSeen(user.privacy.lastSeen || "everyone");
      setProfilePhoto(user.privacy.profilePhoto || "everyone");
      setAbout(user.privacy.about || "everyone");
      setGroupAddPermission(user.privacy.groupAddPermission || "everyone");
      setReadReceipts(user.privacy.readReceipts !== false);
    }
  }, [user]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { user: updated } = await apiRequest("/api/users/privacy", {
        method: "PATCH",
        body: { lastSeen, profilePhoto, about, groupAddPermission, readReceipts },
      });
      setUser(updated);
      toast.success("Privacy settings updated");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const unblock = async (userId) => {
    try {
      await apiRequest(`/api/users/block?userId=${userId}`, { method: "DELETE" });
      toast.success("User unblocked");
      refetch();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const blocked = blockedData?.blocked || [];

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Shield className="h-6 w-6 text-accent" /> Privacy Settings
            </h1>
            <p className="text-sm text-fg-muted">Control who can see your activity and contact you</p>
          </div>

          <Card className="p-6 space-y-4">
            {[
              { label: "Last Seen & Online", value: lastSeen, setter: setLastSeen },
              { label: "Profile Photo", value: profilePhoto, setter: setProfilePhoto },
              { label: "About / Bio", value: about, setter: setAbout },
              { label: "Who Can Add Me to Groups", value: groupAddPermission, setter: setGroupAddPermission },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium">{item.label}</span>
                <select
                  value={item.value}
                  onChange={(e) => item.setter(e.target.value)}
                  className="h-9 rounded-xl border border-border bg-surface px-3 text-sm"
                >
                  <option value="everyone">Everyone</option>
                  <option value="contacts">My Contacts</option>
                  <option value="nobody">Nobody</option>
                </select>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <div>
                <p className="text-sm font-medium">Read Receipts</p>
                <p className="text-xs text-fg-muted">Show blue/white double check when you read messages</p>
              </div>
              <Switch checked={readReceipts} onCheckedChange={setReadReceipts} />
            </div>

            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Privacy"}
            </Button>
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-fg-muted">
              Blocked Users ({blocked.length})
            </h2>
            {blocked.length === 0 ? (
              <p className="text-sm text-fg-muted">You haven&apos;t blocked anyone.</p>
            ) : (
              <div className="space-y-2">
                {blocked.map((b) => (
                  <div key={b._id} className="flex items-center justify-between rounded-xl border border-border p-3">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar src={b.blocked?.avatar} name={b.blocked?.name} size="sm" />
                      <div>
                        <p className="text-sm font-semibold">{b.blocked?.name}</p>
                        <p className="text-xs text-fg-muted">@{b.blocked?.username}</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => unblock(b.blocked?._id)}>
                      <UserCheck className="h-3.5 w-3.5" /> Unblock
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

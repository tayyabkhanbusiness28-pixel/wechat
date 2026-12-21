"use client";

import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Camera, Save, CheckCircle2, AlertCircle } from "lucide-react";
import { apiRequest, uploadWithProgress } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import AppShell from "@/components/layout/AppShell";
import { Card, Badge } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const fileRef = useRef(null);

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [avatar, setAvatar] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setBio(user.bio || "");
      setPhone(user.phone || "");
      setAvatar(user.avatar || "");
    }
  }, [user]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadPct(1);
      const uploaded = await uploadWithProgress(file, setUploadPct);
      setAvatar(uploaded.url);
      toast.success("Profile photo uploaded! Click Save to apply.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadPct(0);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { user: updated } = await apiRequest("/api/users/profile", {
        method: "PATCH",
        body: { name, bio, phone, avatar },
      });
      setUser(updated);
      toast.success("Profile updated!");
    } catch (err) {
      toast.error(err.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">User Profile</h1>
            <p className="text-sm text-fg-muted">Manage your ChatWave identity and photo</p>
          </div>

          <Card className="p-6 space-y-6">
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative">
                <UserAvatar src={avatar} name={name || user?.name} size="xl" online />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute bottom-0 right-0 h-8 w-8 rounded-full bg-accent text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-accent-hover"
                >
                  <Camera className="h-4 w-4" />
                </button>
                <input ref={fileRef} type="file" hidden accept="image/*" onChange={handleAvatarUpload} />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-bold">{user?.name}</p>
                <p className="text-xs text-fg-muted">@{user?.username} • {user?.email}</p>
                {user?.isVerified ? (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Email Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1">
                    <AlertCircle className="h-3 w-3" /> Pending Verification
                  </Badge>
                )}
                {uploadPct > 0 && <p className="text-xs text-accent">Uploading {uploadPct}%...</p>}
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-fg-muted">Display Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-fg-muted">Bio / About</label>
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-fg-muted">Phone Number</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 0100" />
              </div>
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

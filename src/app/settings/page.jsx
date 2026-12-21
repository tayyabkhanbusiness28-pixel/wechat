"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Moon, Sun, Monitor, Save } from "lucide-react";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import AppShell from "@/components/layout/AppShell";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const { user, theme, setUser, setTheme } = useAuthStore();
  const [notifications, setNotifications] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [enterToSend, setEnterToSend] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.settings) {
      setNotifications(user.settings.notifications !== false);
      setSoundEnabled(user.settings.soundEnabled !== false);
      setEnterToSend(user.settings.enterToSend !== false);
    }
  }, [user]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { user: updated } = await apiRequest("/api/users/profile", {
        method: "PATCH",
        body: {
          settings: { theme, notifications, soundEnabled, enterToSend },
        },
      });
      setUser(updated);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
            <p className="text-sm text-fg-muted">Customize appearance, chat behavior, and alerts</p>
          </div>

          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-fg-muted">Appearance</h2>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
                { id: "system", label: "System", icon: Monitor },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-medium transition-all cursor-pointer ${
                    theme === id
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-surface text-fg-muted hover:bg-elevated"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-fg-muted">Messaging &amp; Alerts</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Push / Toast Notifications</p>
                <p className="text-xs text-fg-muted">Show real-time alerts for new messages</p>
              </div>
              <Switch checked={notifications} onCheckedChange={setNotifications} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Sound Effects</p>
                <p className="text-xs text-fg-muted">Play chime on incoming messages &amp; calls</p>
              </div>
              <Switch checked={soundEnabled} onCheckedChange={setSoundEnabled} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Enter to Send</p>
                <p className="text-xs text-fg-muted">Press Enter to send (Shift+Enter for new line)</p>
              </div>
              <Switch checked={enterToSend} onCheckedChange={setEnterToSend} />
            </div>
          </Card>

          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

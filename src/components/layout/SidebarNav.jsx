"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  MessageSquare,
  Users,
  Contact,
  CircleDot,
  Phone,
  Video,
  History,
  Bell,
  UserCircle,
  Settings,
  Shield,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/services/apiClient";
import { useAuthStore } from "@/store/useAuthStore";
import { useSocket } from "@/hooks/useSocket";
import { UserAvatar } from "@/components/ui/avatar";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chats", label: "Chats", icon: MessageSquare, badgeKey: "chats" },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/contacts", label: "Contacts", icon: Contact },
  { href: "/status", label: "Status", icon: CircleDot },
  { href: "/calls/audio", label: "Audio Call", icon: Phone },
  { href: "/calls/video", label: "Video Call", icon: Video },
  { href: "/calls/history", label: "Call History", icon: History },
  { href: "/notifications", label: "Alerts", icon: Bell, badgeKey: "notifications" },
  { href: "/profile", label: "Profile", icon: UserCircle },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/privacy", label: "Privacy", icon: Shield },
];

export default function SidebarNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, theme, setTheme, clearUser } = useAuthStore();
  const { isConnected } = useSocket() || {};

  const { data: convData } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => apiRequest("/api/conversations"),
    enabled: Boolean(user?._id),
  });

  const { data: notifData } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => apiRequest("/api/notifications"),
    enabled: Boolean(user?._id),
  });

  const unreadChats = (convData?.conversations || []).reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0
  );
  const unreadNotifs = notifData?.unreadCount || 0;

  const toggleTheme = async () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    try {
      await apiRequest("/api/users/profile", {
        method: "PATCH",
        body: { settings: { theme: nextTheme } },
      });
    } catch {
      // Theme still updates locally
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      clearUser();
      router.replace("/login");
      toast.success("Signed out");
    } catch {
      toast.error("Failed to sign out");
    }
  };

  return (
    <>
      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col justify-between border-r border-border bg-surface p-3">
        <div className="space-y-3 overflow-y-auto">
          <Link href="/dashboard" className="flex items-center justify-between px-2 py-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white font-bold shadow-sm">
                CW
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight text-fg-primary">ChatWave</p>
                <p className="text-[11px] text-fg-muted flex items-center gap-1">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full inline-block",
                      isConnected ? "bg-success" : "bg-warning"
                    )}
                  />
                  {isConnected ? "Connected" : "Connecting"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg p-1.5 text-fg-muted hover:bg-elevated hover:text-fg-primary cursor-pointer"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </Link>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const badge =
                item.badgeKey === "chats"
                  ? unreadChats
                  : item.badgeKey === "notifications"
                  ? unreadNotifs
                  : 0;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-accent text-white shadow-sm"
                      : "text-fg-muted hover:bg-elevated hover:text-fg-primary"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {badge > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                        active ? "bg-white text-accent" : "bg-accent text-white"
                      )}
                    >
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border pt-3 flex items-center justify-between gap-2">
          <Link href="/profile" className="flex items-center gap-2.5 min-w-0">
            <UserAvatar src={user?.avatar} name={user?.name} online={isConnected} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-fg-primary">{user?.name || "User"}</p>
              <p className="truncate text-[11px] text-fg-muted">@{user?.username || "chatwave"}</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-fg-muted hover:bg-elevated hover:text-danger cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-surface px-2 py-1.5">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px]",
                active ? "text-accent font-semibold" : "text-fg-muted"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <Link
          href="/settings"
          className={cn(
            "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px]",
            pathname === "/settings" ? "text-accent font-semibold" : "text-fg-muted"
          )}
        >
          <Settings className="h-4 w-4" />
          <span>More</span>
        </Link>
      </nav>
    </>
  );
}

"use client";

import Link from "next/link";
import { MessageSquare, Shield, Video, Sparkles } from "lucide-react";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-canvas text-fg-primary flex">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex w-1/2 bg-accent text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="flex items-center gap-3 z-10">
          <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center font-bold text-lg">
            CW
          </div>
          <span className="text-2xl font-bold tracking-tight">ChatWave</span>
        </div>

        <div className="space-y-6 max-w-md z-10">
          <h1 className="text-4xl font-bold leading-tight">
            Connect instantly. Talk freely. Stay private.
          </h1>
          <p className="text-white/85 text-base leading-relaxed">
            Real-time 1-on-1 & group messaging, crystal-clear WebRTC voice & video calls, 24-hour stories, and secure media sharing — all in one sleek purple & white workspace.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { icon: MessageSquare, label: "Instant Socket.IO Chat" },
              { icon: Video, label: "HD Audio & Video Calls" },
              { icon: Sparkles, label: "24h Status & Stories" },
              { icon: Shield, label: "Privacy & Security First" },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-medium backdrop-blur-xs"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-white/70 z-10">
          ChatWave Real-Time Communication Platform
        </p>

        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-secondary/40 blur-3xl" />
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex lg:hidden items-center gap-2.5 justify-center">
            <div className="h-10 w-10 rounded-xl bg-accent text-white flex items-center justify-center font-bold">
              CW
            </div>
            <span className="text-xl font-bold tracking-tight">ChatWave</span>
          </div>

          <div className="rounded-3xl border border-border bg-surface p-7 shadow-sm space-y-5">
            <div className="space-y-1">
              <h2 className="text-2xl font-bold tracking-tight text-fg-primary">{title}</h2>
              {subtitle && <p className="text-sm text-fg-muted">{subtitle}</p>}
            </div>
            {children}
          </div>

          {footer && <div className="text-center text-sm text-fg-muted">{footer}</div>}

          <div className="text-center text-xs text-fg-muted">
            <Link href="/login" className="hover:text-accent">Sign In</Link>
            {" • "}
            <Link href="/register" className="hover:text-accent">Register</Link>
            {" • "}
            <Link href="/forgot-password" className="hover:text-accent">Reset Password</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

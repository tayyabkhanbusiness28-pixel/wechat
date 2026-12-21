import { NextResponse } from "next/server";
import { AUTH_COOKIE, getCurrentUser } from "@/lib/auth";
import User from "@/models/User";

export async function POST(req) {
  try {
    const user = await getCurrentUser(req);
    if (user) {
      await User.findByIdAndUpdate(user._id, { status: "offline", lastSeen: new Date() });
    }
  } catch {
    // Still clear auth cookie even if DB update fails
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

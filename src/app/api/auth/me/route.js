import { NextResponse } from "next/server";
import { getCurrentUser, sanitizeUser } from "@/lib/auth";

export async function GET(req) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ user: sanitizeUser(user) });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Session check failed" }, { status: 500 });
  }
}

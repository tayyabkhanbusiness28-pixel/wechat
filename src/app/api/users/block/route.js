import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import BlockedUser from "@/models/BlockedUser";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const blocked = await BlockedUser.find({ blocker: me._id })
      .populate("blocked", "name username avatar")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ blocked });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to fetch blocked users" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { userId, reason = "" } = await req.json();
    if (!userId || String(userId) === String(me._id)) {
      return NextResponse.json({ error: "Invalid target user" }, { status: 400 });
    }

    await connectDB();
    await BlockedUser.findOneAndUpdate(
      { blocker: me._id, blocked: userId },
      { $set: { reason } },
      { upsert: true, new: true }
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to block user" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    if (!userId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

    await connectDB();
    await BlockedUser.deleteOne({ blocker: me._id, blocked: userId });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to unblock user" }, { status: 500 });
  }
}

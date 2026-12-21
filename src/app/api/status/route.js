import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { statusCreateSchema } from "@/lib/validators";
import Status from "@/models/Status";
import BlockedUser from "@/models/BlockedUser";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const blocks = await BlockedUser.find({
      $or: [{ blocker: me._id }, { blocked: me._id }],
    }).lean();
    const blockedSet = new Set(
      blocks.map((b) =>
        String(b.blocker) === String(me._id) ? String(b.blocked) : String(b.blocker)
      )
    );

    const activeStatuses = await Status.find({
      expiresAt: { $gt: new Date() },
    })
      .populate("user", "name username avatar contacts")
      .populate("viewers.user", "name username avatar")
      .sort({ createdAt: -1 })
      .lean();

    const visible = activeStatuses.filter((s) => {
      const ownerId = String(s.user?._id);
      if (ownerId === String(me._id)) return true;
      if (blockedSet.has(ownerId)) return false;
      if (s.privacy === "everyone") return true;
      if (s.privacy === "contacts") {
        return (s.user?.contacts || []).some((c) => String(c) === String(me._id));
      }
      if (s.privacy === "selected") {
        return (s.allowedUsers || []).some((u) => String(u) === String(me._id));
      }
      if (s.privacy === "except") {
        return !(s.excludedUsers || []).some((u) => String(u) === String(me._id));
      }
      return false;
    });

    const sanitized = visible.map((s) => {
      const isMine = String(s.user?._id) === String(me._id);
      return {
        ...s,
        user: s.user
          ? { _id: s.user._id, name: s.user.name, username: s.user.username, avatar: s.user.avatar }
          : null,
        viewCount: (s.viewers || []).length,
        viewers: isMine ? s.viewers : [],
        viewedByMe: (s.viewers || []).some((v) => String(v.user?._id || v.user) === String(me._id)),
      };
    });

    return NextResponse.json({ statuses: sanitized });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to load statuses" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = statusCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status data" },
        { status: 400 }
      );
    }

    if (parsed.data.type === "text" && !parsed.data.text.trim()) {
      return NextResponse.json({ error: "Text is required for text status" }, { status: 400 });
    }
    if ((parsed.data.type === "image" || parsed.data.type === "video") && !parsed.data.mediaUrl) {
      return NextResponse.json({ error: "Media URL is required" }, { status: 400 });
    }

    await connectDB();
    const created = await Status.create({
      user: me._id,
      ...parsed.data,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const status = await Status.findById(created._id)
      .populate("user", "name username avatar")
      .lean();

    return NextResponse.json({ status }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to publish status" }, { status: 500 });
  }
}

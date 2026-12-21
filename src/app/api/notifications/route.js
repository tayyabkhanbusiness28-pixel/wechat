import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Notification from "@/models/Notification";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const notifications = await Notification.find({ recipient: me._id })
      .populate("sender", "name username avatar")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = await Notification.countDocuments({ recipient: me._id, isRead: false });
    return NextResponse.json({ notifications, unreadCount });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to load notifications" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { notificationId, markAll = false } = await req.json();
    await connectDB();

    if (markAll) {
      await Notification.updateMany({ recipient: me._id, isRead: false }, { $set: { isRead: true } });
    } else if (notificationId) {
      await Notification.updateOne({ _id: notificationId, recipient: me._id }, { $set: { isRead: true } });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to update notifications" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    await Notification.deleteMany({ recipient: me._id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to clear notifications" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";

export async function GET(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    await connectDB();

    const conversation = await Conversation.findOne({
      _id: id,
      participants: me._id,
    })
      .populate("participants", "name username avatar status lastSeen bio")
      .populate("group", "name description avatar creator permissions announcements")
      .populate({
        path: "pinnedMessages",
        populate: { path: "sender", select: "name username avatar" },
      })
      .lean();

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    return NextResponse.json({ conversation });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to load conversation" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { action } = await req.json();
    await connectDB();

    const conversation = await Conversation.findOne({ _id: id, participants: me._id });
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    if (action === "read") {
      conversation.unreadCounts.set(String(me._id), 0);
      await conversation.save();
      await Message.updateMany(
        { conversation: id, sender: { $ne: me._id }, readBy: { $ne: me._id } },
        { $addToSet: { readBy: me._id, deliveredTo: me._id } }
      );
    } else if (action === "mute") {
      const isMuted = conversation.mutedBy.some((u) => String(u) === String(me._id));
      if (isMuted) {
        conversation.mutedBy.pull(me._id);
      } else {
        conversation.mutedBy.addToSet(me._id);
      }
      await conversation.save();
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to update conversation" }, { status: 500 });
  }
}

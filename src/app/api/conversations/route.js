import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Conversation from "@/models/Conversation";
import BlockedUser from "@/models/BlockedUser";
import "@/models/Group";
import "@/models/Message";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");

    const filter = { participants: me._id };
    if (type === "direct" || type === "group") filter.type = type;

    const conversations = await Conversation.find(filter)
      .populate("participants", "name username avatar status lastSeen bio privacy")
      .populate("group", "name description avatar creator permissions announcements")
      .populate({
        path: "lastMessage",
        populate: { path: "sender", select: "name username avatar" },
      })
      .sort({ lastMessageAt: -1 })
      .lean();

    const formatted = conversations.map((c) => {
      const unreadMap = c.unreadCounts || {};
      const unread =
        typeof unreadMap.get === "function"
          ? unreadMap.get(String(me._id)) || 0
          : unreadMap[String(me._id)] || 0;
      return { ...c, unreadCount: unread };
    });

    return NextResponse.json({ conversations: formatted });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to fetch conversations" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { participantId } = await req.json();
    if (!participantId || String(participantId) === String(me._id)) {
      return NextResponse.json({ error: "Valid participantId is required" }, { status: 400 });
    }

    await connectDB();
    const blocked = await BlockedUser.findOne({
      $or: [
        { blocker: me._id, blocked: participantId },
        { blocker: participantId, blocked: me._id },
      ],
    }).lean();

    if (blocked) {
      return NextResponse.json({ error: "Cannot start conversation with a blocked user" }, { status: 403 });
    }

    let conversation = await Conversation.findOne({
      type: "direct",
      participants: { $all: [me._id, participantId], $size: 2 },
    })
      .populate("participants", "name username avatar status lastSeen bio")
      .lean();

    if (!conversation) {
      const created = await Conversation.create({
        type: "direct",
        participants: [me._id, participantId],
      });
      conversation = await Conversation.findById(created._id)
        .populate("participants", "name username avatar status lastSeen bio")
        .lean();
    }

    return NextResponse.json({ conversation });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to create conversation" }, { status: 500 });
  }
}

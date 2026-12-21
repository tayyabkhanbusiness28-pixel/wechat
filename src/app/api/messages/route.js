import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { messageCreateSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rateLimit";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Group from "@/models/Group";
import GroupMember from "@/models/GroupMember";
import Notification from "@/models/Notification";
import BlockedUser from "@/models/BlockedUser";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId");
    const cursor = searchParams.get("cursor");
    const q = (searchParams.get("q") || "").trim();
    const limit = Math.min(50, Math.max(10, Number(searchParams.get("limit") || 30)));

    if (!conversationId) {
      return NextResponse.json({ error: "conversationId is required" }, { status: 400 });
    }

    await connectDB();
    const conv = await Conversation.findOne({ _id: conversationId, participants: me._id }).lean();
    if (!conv) {
      return NextResponse.json({ error: "Forbidden or conversation not found" }, { status: 403 });
    }

    const query = {
      conversation: conversationId,
      deletedFor: { $ne: me._id },
    };
    if (cursor) {
      query.createdAt = { $lt: new Date(cursor) };
    }
    if (q) {
      query.content = { $regex: q, $options: "i" };
      query.isDeleted = false;
    }

    const messages = await Message.find(query)
      .populate("sender", "name username avatar")
      .populate("forwardedFrom", "name username")
      .populate({
        path: "replyTo",
        select: "content type sender isDeleted attachment",
        populate: { path: "sender", select: "name username" },
      })
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = messages.length > limit;
    const sliced = hasMore ? messages.slice(0, limit) : messages;
    const ordered = sliced.reverse();

    return NextResponse.json({
      messages: ordered,
      hasMore,
      nextCursor: hasMore ? ordered[0]?.createdAt : null,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rl = checkRateLimit(req, "messages:send", 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    const body = await req.json();
    const parsed = messageCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message payload" },
        { status: 400 }
      );
    }

    const { conversationId, type, content, replyTo, attachment } = parsed.data;
    if (!content.trim() && !attachment?.url) {
      return NextResponse.json({ error: "Message content or attachment is required" }, { status: 400 });
    }

    await connectDB();
    const conv = await Conversation.findOne({ _id: conversationId, participants: me._id });
    if (!conv) {
      return NextResponse.json({ error: "Conversation access denied" }, { status: 403 });
    }

    if (conv.type === "direct") {
      const otherId = conv.participants.find((id) => String(id) !== String(me._id));
      if (otherId) {
        const blocked = await BlockedUser.findOne({
          $or: [
            { blocker: me._id, blocked: otherId },
            { blocker: otherId, blocked: me._id },
          ],
        }).lean();
        if (blocked) {
          return NextResponse.json({ error: "Messaging is blocked between these users" }, { status: 403 });
        }
      }
    } else if (conv.type === "group" && conv.group) {
      const group = await Group.findById(conv.group).lean();
      if (group?.permissions?.onlyAdminsCanMessage) {
        const member = await GroupMember.findOne({ group: conv.group, user: me._id }).lean();
        if (!member || member.role === "member") {
          return NextResponse.json({ error: "Only group admins can send messages right now" }, { status: 403 });
        }
      }
    }

    const created = await Message.create({
      conversation: conversationId,
      sender: me._id,
      type,
      content: content.trim(),
      attachment: attachment || null,
      replyTo: replyTo || null,
      deliveredTo: [me._id],
      readBy: [me._id],
    });

    conv.lastMessage = created._id;
    conv.lastMessageAt = created.createdAt;
    for (const pid of conv.participants) {
      const key = String(pid);
      if (key !== String(me._id)) {
        conv.unreadCounts.set(key, (conv.unreadCounts.get(key) || 0) + 1);
      }
    }
    await conv.save();

    const otherParticipants = conv.participants.filter((pid) => String(pid) !== String(me._id));
    if (otherParticipants.length > 0 && type !== "system") {
      const mutedSet = new Set((conv.mutedBy || []).map(String));
      const notifyTargets = otherParticipants.filter((pid) => !mutedSet.has(String(pid)));
      if (notifyTargets.length > 0) {
        await Notification.insertMany(
          notifyTargets.map((recipient) => ({
            recipient,
            sender: me._id,
            type: "message",
            title: `New message from ${me.name}`,
            body: content.trim() || `Sent a ${type}`,
            link: conv.type === "group" ? `/groups?id=${conv._id}` : `/chats?id=${conv._id}`,
          }))
        );
      }
    }

    const message = await Message.findById(created._id)
      .populate("sender", "name username avatar")
      .populate({
        path: "replyTo",
        select: "content type sender isDeleted attachment",
        populate: { path: "sender", select: "name username" },
      })
      .lean();

    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to send message" }, { status: 500 });
  }
}

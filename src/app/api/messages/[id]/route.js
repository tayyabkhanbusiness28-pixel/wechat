import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";

export async function PATCH(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const body = await req.json();
    const { action } = body;

    await connectDB();
    const message = await Message.findById(id);
    if (!message) return NextResponse.json({ error: "Message not found" }, { status: 404 });

    const conv = await Conversation.findOne({ _id: message.conversation, participants: me._id });
    if (!conv) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    if (action === "edit") {
      if (String(message.sender) !== String(me._id)) {
        return NextResponse.json({ error: "Only the sender can edit this message" }, { status: 403 });
      }
      const nextContent = String(body.content || "").trim();
      if (!nextContent) {
        return NextResponse.json({ error: "Message content cannot be empty" }, { status: 400 });
      }
      message.content = nextContent;
      message.isEdited = true;
      message.editedAt = new Date();
      await message.save();
    } else if (action === "react") {
      const emoji = String(body.emoji || "").trim();
      if (!emoji) return NextResponse.json({ error: "Emoji is required" }, { status: 400 });
      const idx = message.reactions.findIndex(
        (r) => String(r.user) === String(me._id) && r.emoji === emoji
      );
      if (idx >= 0) {
        message.reactions.splice(idx, 1);
      } else {
        message.reactions.push({ emoji, user: me._id });
      }
      await message.save();
    } else if (action === "pin") {
      message.isPinned = !message.isPinned;
      await message.save();
      if (message.isPinned) {
        conv.pinnedMessages.addToSet(message._id);
      } else {
        conv.pinnedMessages.pull(message._id);
      }
      await conv.save();
    } else if (action === "forward") {
      const targetConversationIds = Array.isArray(body.targetConversationIds)
        ? body.targetConversationIds
        : [];
      if (!targetConversationIds.length) {
        return NextResponse.json({ error: "Select at least one target chat" }, { status: 400 });
      }
      const targetConvs = await Conversation.find({
        _id: { $in: targetConversationIds },
        participants: me._id,
      });

      const forwardedMessages = [];
      for (const target of targetConvs) {
        const fwd = await Message.create({
          conversation: target._id,
          sender: me._id,
          type: message.type,
          content: message.content,
          attachment: message.attachment,
          forwardedFrom: message.sender,
          isForwarded: true,
          deliveredTo: [me._id],
          readBy: [me._id],
        });
        target.lastMessage = fwd._id;
        target.lastMessageAt = fwd.createdAt;
        for (const pid of target.participants) {
          const key = String(pid);
          if (key !== String(me._id)) {
            target.unreadCounts.set(key, (target.unreadCounts.get(key) || 0) + 1);
          }
        }
        await target.save();
        const populatedFwd = await Message.findById(fwd._id)
          .populate("sender", "name username avatar")
          .populate("forwardedFrom", "name username")
          .lean();
        forwardedMessages.push(populatedFwd);
      }
      return NextResponse.json({ ok: true, forwardedMessages });
    }

    const updated = await Message.findById(message._id)
      .populate("sender", "name username avatar")
      .populate("forwardedFrom", "name username")
      .populate({
        path: "replyTo",
        select: "content type sender isDeleted attachment",
        populate: { path: "sender", select: "name username" },
      })
      .lean();

    return NextResponse.json({ message: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Message update failed" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") || "everyone";

    await connectDB();
    const message = await Message.findById(id);
    if (!message) return NextResponse.json({ error: "Message not found" }, { status: 404 });

    const conv = await Conversation.findOne({ _id: message.conversation, participants: me._id });
    if (!conv) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    if (scope === "me") {
      message.deletedFor.addToSet(me._id);
      await message.save();
      return NextResponse.json({ ok: true, scope: "me", messageId: id });
    }

    if (String(message.sender) !== String(me._id)) {
      return NextResponse.json({ error: "Only the sender can delete for everyone" }, { status: 403 });
    }

    message.isDeleted = true;
    message.content = "This message was deleted";
    message.attachment = null;
    await message.save();

    return NextResponse.json({ ok: true, scope: "everyone", messageId: id });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Delete failed" }, { status: 500 });
  }
}

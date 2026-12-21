import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Group from "@/models/Group";
import GroupMember from "@/models/GroupMember";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";

export async function GET(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    await connectDB();

    const membership = await GroupMember.findOne({ group: id, user: me._id }).lean();
    if (!membership) return NextResponse.json({ error: "Access denied" }, { status: 403 });

    const group = await Group.findById(id)
      .populate("creator", "name username avatar")
      .populate("announcements.author", "name username avatar")
      .lean();
    if (!group) return NextResponse.json({ error: "Group not found" }, { status: 404 });

    const members = await GroupMember.find({ group: id })
      .populate("user", "name username avatar status lastSeen")
      .lean();

    return NextResponse.json({ group, members, myRole: membership.role });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to load group" }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const body = await req.json();
    const { action } = body;

    await connectDB();
    const group = await Group.findById(id);
    if (!group) return NextResponse.json({ error: "Group not found" }, { status: 404 });

    const meMember = await GroupMember.findOne({ group: id, user: me._id });
    if (!meMember) return NextResponse.json({ error: "Not a group member" }, { status: 403 });
    const isAdmin = meMember.role === "owner" || meMember.role === "admin";

    if (action === "updateInfo") {
      if (group.permissions?.onlyAdminsCanEditInfo && !isAdmin) {
        return NextResponse.json({ error: "Only admins can edit group info" }, { status: 403 });
      }
      if (body.name) group.name = String(body.name).trim();
      if (body.description !== undefined) group.description = String(body.description).trim();
      if (body.avatar !== undefined) group.avatar = String(body.avatar);
      await group.save();
    } else if (action === "permissions") {
      if (!isAdmin) return NextResponse.json({ error: "Admins only" }, { status: 403 });
      group.permissions = { ...group.permissions.toObject(), ...(body.permissions || {}) };
      await group.save();
    } else if (action === "addMember") {
      if (group.permissions?.onlyAdminsCanAddMembers && !isAdmin) {
        return NextResponse.json({ error: "Only admins can add members" }, { status: 403 });
      }
      const targetUserId = body.userId;
      if (!targetUserId) return NextResponse.json({ error: "userId required" }, { status: 400 });
      await GroupMember.findOneAndUpdate(
        { group: id, user: targetUserId },
        { $setOnInsert: { role: "member", addedBy: me._id } },
        { upsert: true }
      );
      await Conversation.findByIdAndUpdate(group.conversation, {
        $addToSet: { participants: targetUserId },
      });
    } else if (action === "removeMember") {
      if (!isAdmin) return NextResponse.json({ error: "Admins only" }, { status: 403 });
      const targetUserId = body.userId;
      const target = await GroupMember.findOne({ group: id, user: targetUserId });
      if (!target) return NextResponse.json({ error: "Member not found" }, { status: 404 });
      if (target.role === "owner") {
        return NextResponse.json({ error: "Cannot remove the group owner" }, { status: 403 });
      }
      await GroupMember.deleteOne({ _id: target._id });
      await Conversation.findByIdAndUpdate(group.conversation, {
        $pull: { participants: targetUserId },
      });
    } else if (action === "setRole") {
      if (!isAdmin) return NextResponse.json({ error: "Admins only" }, { status: 403 });
      const { userId, role } = body;
      if (!["admin", "member"].includes(role)) {
        return NextResponse.json({ error: "Invalid role" }, { status: 400 });
      }
      const target = await GroupMember.findOne({ group: id, user: userId });
      if (!target || target.role === "owner") {
        return NextResponse.json({ error: "Cannot modify owner role" }, { status: 400 });
      }
      target.role = role;
      await target.save();
    } else if (action === "announcement") {
      if (!isAdmin) return NextResponse.json({ error: "Admins only" }, { status: 403 });
      const title = String(body.title || "").trim();
      const text = String(body.body || "").trim();
      if (!title || !text) {
        return NextResponse.json({ error: "Title and announcement body required" }, { status: 400 });
      }
      group.announcements.unshift({ title, body: text, author: me._id });
      await group.save();

      const members = await GroupMember.find({ group: id, user: { $ne: me._id } }).lean();
      if (members.length > 0) {
        await Notification.insertMany(
          members.map((m) => ({
            recipient: m.user,
            sender: me._id,
            type: "group_announcement",
            title: `${group.name}: ${title}`,
            body: text,
            link: `/groups?id=${group.conversation}`,
          }))
        );
      }
    } else if (action === "leave") {
      if (meMember.role === "owner") {
        const nextMember = await GroupMember.findOne({ group: id, user: { $ne: me._id } });
        if (nextMember) {
          nextMember.role = "owner";
          await nextMember.save();
          group.creator = nextMember.user;
          await group.save();
        }
      }
      await GroupMember.deleteOne({ _id: meMember._id });
      await Conversation.findByIdAndUpdate(group.conversation, {
        $pull: { participants: me._id },
      });
      return NextResponse.json({ ok: true, left: true });
    }

    const members = await GroupMember.find({ group: id })
      .populate("user", "name username avatar status lastSeen")
      .lean();

    return NextResponse.json({ group, members });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Group action failed" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    await connectDB();
    const meMember = await GroupMember.findOne({ group: id, user: me._id }).lean();
    if (!meMember || meMember.role !== "owner") {
      return NextResponse.json({ error: "Only the group owner can delete the group" }, { status: 403 });
    }

    const group = await Group.findById(id);
    if (group?.conversation) {
      await Message.deleteMany({ conversation: group.conversation });
      await Conversation.deleteOne({ _id: group.conversation });
    }
    await GroupMember.deleteMany({ group: id });
    await Group.deleteOne({ _id: id });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to delete group" }, { status: 500 });
  }
}

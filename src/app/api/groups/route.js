import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { groupCreateSchema } from "@/lib/validators";
import Group from "@/models/Group";
import GroupMember from "@/models/GroupMember";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const memberships = await GroupMember.find({ user: me._id }).lean();
    const groupIds = memberships.map((m) => m.group);

    const groups = await Group.find({ _id: { $in: groupIds } })
      .populate("creator", "name username avatar")
      .sort({ updatedAt: -1 })
      .lean();

    const membersAll = await GroupMember.find({ group: { $in: groupIds } })
      .populate("user", "name username avatar status lastSeen")
      .lean();

    const enriched = groups.map((g) => ({
      ...g,
      myRole: memberships.find((m) => String(m.group) === String(g._id))?.role || "member",
      members: membersAll.filter((m) => String(m.group) === String(g._id)),
    }));

    return NextResponse.json({ groups: enriched });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to load groups" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = groupCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid group details" },
        { status: 400 }
      );
    }

    await connectDB();
    const uniqueMemberIds = [...new Set([String(me._id), ...parsed.data.memberIds.map(String)])];

    const group = await Group.create({
      name: parsed.data.name,
      description: parsed.data.description,
      avatar: parsed.data.avatar,
      creator: me._id,
    });

    const conversation = await Conversation.create({
      type: "group",
      participants: uniqueMemberIds,
      group: group._id,
    });

    group.conversation = conversation._id;
    await group.save();

    await GroupMember.insertMany(
      uniqueMemberIds.map((uid) => ({
        group: group._id,
        user: uid,
        role: uid === String(me._id) ? "owner" : "member",
        addedBy: me._id,
      }))
    );

    const sysMsg = await Message.create({
      conversation: conversation._id,
      sender: me._id,
      type: "system",
      content: `${me.name} created the group "${group.name}"`,
    });
    conversation.lastMessage = sysMsg._id;
    conversation.lastMessageAt = sysMsg.createdAt;
    await conversation.save();

    const invitedIds = uniqueMemberIds.filter((uid) => uid !== String(me._id));
    if (invitedIds.length > 0) {
      await Notification.insertMany(
        invitedIds.map((recipient) => ({
          recipient,
          sender: me._id,
          type: "group_invite",
          title: `Added to ${group.name}`,
          body: `${me.name} added you to the group.`,
          link: `/groups?id=${conversation._id}`,
        }))
      );
    }

    return NextResponse.json({ group, conversationId: conversation._id }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to create group" }, { status: 500 });
  }
}

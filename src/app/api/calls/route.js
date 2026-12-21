import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Call from "@/models/Call";

export async function GET(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const calls = await Call.find({ participants: me._id })
      .populate("caller", "name username avatar")
      .populate("participants", "name username avatar")
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    return NextResponse.json({ calls });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to fetch call history" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { participantIds = [], conversationId = null, type = "video", isGroup = false } = await req.json();
    const allParticipants = [...new Set([String(me._id), ...participantIds.map(String)])];
    if (allParticipants.length < 2) {
      return NextResponse.json({ error: "At least one recipient is required" }, { status: 400 });
    }

    await connectDB();
    const call = await Call.create({
      caller: me._id,
      participants: allParticipants,
      conversation: conversationId,
      type,
      isGroup,
      status: "ringing",
      startedAt: new Date(),
    });

    const populated = await Call.findById(call._id)
      .populate("caller", "name username avatar")
      .populate("participants", "name username avatar")
      .lean();

    return NextResponse.json({ call: populated }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to create call log" }, { status: 500 });
  }
}

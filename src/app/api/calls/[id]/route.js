import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Call from "@/models/Call";
import Notification from "@/models/Notification";

export async function PATCH(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { status, durationSeconds } = await req.json();

    await connectDB();
    const call = await Call.findOne({ _id: id, participants: me._id });
    if (!call) return NextResponse.json({ error: "Call not found" }, { status: 404 });

    if (status) call.status = status;
    if (status === "ongoing" && !call.answeredAt) {
      call.answeredAt = new Date();
    }
    if (["completed", "missed", "rejected", "failed"].includes(status)) {
      call.endedAt = new Date();
      if (typeof durationSeconds === "number") {
        call.durationSeconds = Math.max(0, Math.round(durationSeconds));
      } else if (call.answeredAt) {
        call.durationSeconds = Math.max(0, Math.round((Date.now() - call.answeredAt.getTime()) / 1000));
      }
    }
    await call.save();

    if (status === "missed") {
      const recipients = call.participants.filter((p) => String(p) !== String(call.caller));
      if (recipients.length > 0) {
        await Notification.insertMany(
          recipients.map((recipient) => ({
            recipient,
            sender: call.caller,
            type: "missed_call",
            title: `Missed ${call.type} call`,
            body: `You missed a ${call.type} call.`,
            link: "/calls/history",
          }))
        );
      }
    }

    return NextResponse.json({ call });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to update call" }, { status: 500 });
  }
}

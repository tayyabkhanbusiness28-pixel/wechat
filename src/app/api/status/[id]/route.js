import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import Status from "@/models/Status";

export async function POST(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    await connectDB();

    const status = await Status.findById(id);
    if (!status) return NextResponse.json({ error: "Status not found" }, { status: 404 });

    if (String(status.user) !== String(me._id)) {
      const alreadyViewed = status.viewers.some((v) => String(v.user) === String(me._id));
      if (!alreadyViewed) {
        status.viewers.push({ user: me._id, viewedAt: new Date() });
        await status.save();
      }
    }

    return NextResponse.json({ ok: true, viewCount: status.viewers.length });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to record view" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    await connectDB();

    const deleted = await Status.findOneAndDelete({ _id: id, user: me._id });
    if (!deleted) return NextResponse.json({ error: "Status not found" }, { status: 404 });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Failed to delete status" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getCurrentUser, sanitizeUser } from "@/lib/auth";
import { profileUpdateSchema } from "@/lib/validators";
import User from "@/models/User";

export async function PATCH(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data" },
        { status: 400 }
      );
    }

    const update = {};
    if (parsed.data.name !== undefined) update.name = parsed.data.name;
    if (parsed.data.bio !== undefined) update.bio = parsed.data.bio;
    if (parsed.data.phone !== undefined) update.phone = parsed.data.phone;
    if (parsed.data.avatar !== undefined) update.avatar = parsed.data.avatar;
    if (parsed.data.settings) {
      update.settings = { ...(me.settings || {}), ...parsed.data.settings };
    }

    const updated = await User.findByIdAndUpdate(me._id, { $set: update }, { new: true }).lean();
    return NextResponse.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Profile update failed" }, { status: 500 });
  }
}

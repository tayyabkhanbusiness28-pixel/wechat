import { NextResponse } from "next/server";
import { getCurrentUser, sanitizeUser } from "@/lib/auth";
import { privacyUpdateSchema } from "@/lib/validators";
import User from "@/models/User";

export async function PATCH(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const parsed = privacyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid privacy settings" },
        { status: 400 }
      );
    }

    const updated = await User.findByIdAndUpdate(
      me._id,
      { $set: { privacy: { ...(me.privacy || {}), ...parsed.data } } },
      { new: true }
    ).lean();

    return NextResponse.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Privacy update failed" }, { status: 500 });
  }
}

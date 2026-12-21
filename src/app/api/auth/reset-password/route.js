import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { resetPasswordSchema } from "@/lib/validators";
import { hashPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(req) {
  try {
    const rl = checkRateLimit(req, "auth:reset", 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid reset payload" },
        { status: 400 }
      );
    }

    await connectDB();
    const user = await User.findOne({
      resetToken: parsed.data.token,
      resetExpires: { $gt: new Date() },
    }).select("+resetToken +resetExpires +passwordHash");

    if (!user) {
      return NextResponse.json({ error: "Reset token is invalid or expired" }, { status: 400 });
    }

    user.passwordHash = await hashPassword(parsed.data.password);
    user.resetToken = undefined;
    user.resetExpires = undefined;
    await user.save();

    return NextResponse.json({ ok: true, message: "Password updated successfully" });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Reset failed" }, { status: 500 });
  }
}

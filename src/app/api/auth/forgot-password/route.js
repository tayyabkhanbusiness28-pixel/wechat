import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { forgotPasswordSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rateLimit";
import { sendMail } from "@/lib/mailer";

export async function POST(req) {
  try {
    const rl = checkRateLimit(req, "auth:forgot", 8, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid email" }, { status: 400 });
    }

    await connectDB();
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() });
    if (!user) {
      return NextResponse.json({
        ok: true,
        message: "If an account exists with that email, a reset link has been sent.",
      });
    }

    const resetToken = crypto.randomBytes(24).toString("hex");
    user.resetToken = resetToken;
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const resetUrl = `${appUrl}/reset-password?token=${resetToken}`;

    const mailResult = await sendMail({
      to: user.email,
      subject: "Reset your ChatWave password",
      text: `Reset your ChatWave password: ${resetUrl}`,
      html: `<p>Click below to reset your ChatWave password (valid for 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
    });

    return NextResponse.json({
      ok: true,
      message: "If an account exists with that email, a reset link has been sent.",
      ...(mailResult.fallbackMode ? { devResetUrl: resetUrl } : {}),
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Request failed" }, { status: 500 });
  }
}

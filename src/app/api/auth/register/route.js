import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { registerSchema } from "@/lib/validators";
import { AUTH_COOKIE, cookieOptions, hashPassword, sanitizeUser, signToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { sendMail } from "@/lib/mailer";

export async function POST(req) {
  try {
    const rl = checkRateLimit(req, "auth:register", 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many registration attempts. Please wait." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    await connectDB();
    const { name, username, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const normalizedUsername = username.toLowerCase();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    }).lean();

    if (existing) {
      return NextResponse.json(
        { error: existing.email === normalizedEmail ? "Email already registered" : "Username already taken" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const verificationToken = crypto.randomBytes(24).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await User.create({
      name,
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      verificationToken,
      verificationExpires,
      status: "online",
      lastSeen: new Date(),
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const verifyUrl = `${appUrl}/verify-email?token=${verificationToken}`;

    const mailResult = await sendMail({
      to: normalizedEmail,
      subject: "Verify your ChatWave account",
      text: `Welcome to ChatWave! Verify your email: ${verifyUrl}`,
      html: `<p>Welcome to <strong>ChatWave</strong>!</p><p><a href="${verifyUrl}">Click here to verify your email</a>.</p>`,
    });

    const token = await signToken({ userId: String(user._id), email: user.email });
    const res = NextResponse.json(
      {
        user: sanitizeUser(user),
        verificationSent: mailResult.sent,
        ...(mailResult.fallbackMode ? { devVerifyUrl: verifyUrl } : {}),
      },
      { status: 201 }
    );
    res.cookies.set(AUTH_COOKIE, token, cookieOptions());
    return res;
  } catch (err) {
    return NextResponse.json({ error: err.message || "Registration failed" }, { status: 500 });
  }
}

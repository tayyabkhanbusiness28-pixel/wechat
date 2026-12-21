import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { connectDB } from "./db";
import User from "@/models/User";

export const AUTH_COOKIE = "cw_token";

function getSecretKey() {
  const secret = process.env.JWT_SECRET || "chatwave-dev-fallback-secret-change-in-production-64ch";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export async function signToken(payload, expiresIn = "7d") {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecretKey());
}

export async function verifyToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload;
  } catch {
    return null;
  }
}

export function cookieOptions(maxAgeSeconds = 60 * 60 * 24 * 7) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function getTokenFromRequest(req) {
  if (req) {
    const header = req.headers.get("authorization");
    if (header?.startsWith("Bearer ")) {
      return header.slice(7);
    }
    const cookieVal = req.cookies?.get?.(AUTH_COOKIE)?.value;
    if (cookieVal) return cookieVal;
  }
  const store = await cookies();
  return store.get(AUTH_COOKIE)?.value || null;
}

export async function getCurrentUser(req = null) {
  const token = await getTokenFromRequest(req);
  const payload = await verifyToken(token);
  if (!payload?.userId) return null;

  await connectDB();
  const user = await User.findById(payload.userId).lean();
  return user || null;
}

export function sanitizeUser(user) {
  if (!user) return null;
  const obj = typeof user.toObject === "function" ? user.toObject() : { ...user };
  delete obj.passwordHash;
  delete obj.verificationToken;
  delete obj.verificationExpires;
  delete obj.resetToken;
  delete obj.resetExpires;
  return obj;
}

import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "ChatWave",
    dbConfigured: Boolean(process.env.MONGODB_URI),
    cloudinaryConfigured: Boolean(process.env.CLOUDINARY_CLOUD_NAME),
    ts: new Date().toISOString(),
  });
}

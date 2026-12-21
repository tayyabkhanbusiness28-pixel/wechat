import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { classifyFile, isCloudinaryConfigured, uploadToCloudinary } from "@/lib/cloudinary";

const EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/webm": ".webm",
  "audio/mp4": ".m4a",
  "audio/aac": ".aac",
  "audio/m4a": ".m4a",
  "audio/x-m4a": ".m4a",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "text/plain": ".txt",
};

export async function POST(req) {
  try {
    const me = await getCurrentUser(req);
    if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const rl = checkRateLimit(req, "upload:media", 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Upload rate limit exceeded" }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const validation = classifyFile(file.type, file.size);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Primary connector: Cloudinary
    if (isCloudinaryConfigured()) {
      const resourceType =
        validation.category === "document"
          ? "raw"
          : validation.category === "audio"
          ? "video"
          : validation.category;

      const uploaded = await uploadToCloudinary(buffer, {
        folder: `chatwave/${String(me._id)}`,
        resourceType,
        filename: file.name,
      });

      return NextResponse.json({
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        name: file.name,
        mimeType: validation.mimeType,
        size: file.size,
        messageType: validation.messageType,
        duration: uploaded.duration || 0,
        storage: "cloudinary",
      });
    }

    // Fallback connector: secure local disk storage (served via authenticated /api/media route)
    const userId = String(me._id);
    const ext = EXT_BY_MIME[validation.mimeType] || ".bin";
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const targetDir = path.join(process.cwd(), "uploads", userId);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, safeName), buffer);

    return NextResponse.json({
      url: `/api/media/${userId}/${safeName}`,
      publicId: `local:${userId}/${safeName}`,
      name: file.name,
      mimeType: validation.mimeType,
      size: file.size,
      messageType: validation.messageType,
      duration: 0,
      storage: "local",
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || "Media upload failed" }, { status: 500 });
  }
}

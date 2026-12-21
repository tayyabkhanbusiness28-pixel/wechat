import { v2 as cloudinary } from "cloudinary";

const ALLOWED_MIME_PREFIXES = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  video: ["video/mp4", "video/webm", "video/quicktime"],
  audio: [
    "audio/mpeg",
    "audio/wav",
    "audio/ogg",
    "audio/webm",
    "audio/mp4",
    "audio/aac",
    "audio/m4a",
    "audio/x-m4a",
  ],
  document: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
  ],
};

const MAX_BYTES = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  audio: 15 * 1024 * 1024,
  document: 20 * 1024 * 1024,
};

export function normalizeMimeType(mimeType = "") {
  return String(mimeType || "").split(";")[0].trim().toLowerCase();
}

export function classifyFile(mimeType, size) {
  const baseMime = normalizeMimeType(mimeType);
  for (const [category, mimes] of Object.entries(ALLOWED_MIME_PREFIXES)) {
    if (mimes.includes(baseMime)) {
      if (size > MAX_BYTES[category]) {
        return {
          valid: false,
          error: `File exceeds ${Math.round(MAX_BYTES[category] / (1024 * 1024))} MB limit for ${category}.`,
        };
      }
      const messageType =
        category === "document" && baseMime === "application/pdf" ? "pdf" : category;
      return { valid: true, category, messageType, mimeType: baseMime };
    }
  }
  return { valid: false, error: `Unsupported file type: ${mimeType || "unknown"}` };
}

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export async function uploadToCloudinary(buffer, { folder = "chatwave", resourceType = "auto", filename }) {
  if (!isCloudinaryConfigured()) {
    throw new Error("Cloudinary credentials are not configured in environment variables.");
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        use_filename: true,
        unique_filename: true,
        filename_override: filename,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

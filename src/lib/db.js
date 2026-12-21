import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import mongoose from "mongoose";

const cached = globalThis.__chatwaveMongoose || (globalThis.__chatwaveMongoose = { conn: null, promise: null });

function resolveMongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  try {
    const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
    nextEnv.loadEnvConfig(appDir);
    if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  } catch {
    // Ignore env reload errors in bundled runtimes
  }
  if (process.env.NODE_ENV !== "production") {
    return "mongodb://127.0.0.1:27017/chatwave";
  }
  return "";
}

export async function connectDB() {
  const uri = resolveMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not configured.");
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
      })
      .then((m) => m);
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

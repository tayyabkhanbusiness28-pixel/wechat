import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import next from "next";
import { Server } from "socket.io";
import { jwtVerify } from "jose";
import { registerSocketHandlers } from "./src/socket/handlers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadEnvConfig } = nextEnv;
loadEnvConfig(__dirname);

const dev = !process.argv.includes("--prod") && process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number(process.env.PORT || 3000);

const app = next({ dev, dir: __dirname, hostname, port });
const handle = app.getRequestHandler();

function parseCookieToken(cookieHeader = "") {
  const parts = cookieHeader.split(";").map((s) => s.trim());
  for (const part of parts) {
    if (part.startsWith("cw_token=")) {
      return decodeURIComponent(part.slice("cw_token=".length));
    }
  }
  return null;
}

async function verifySocketJwt(token) {
  if (!token) return null;
  try {
    const secret = process.env.JWT_SECRET || "chatwave-dev-fallback-secret-change-in-production-64ch";
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, key);
    return payload;
  } catch {
    return null;
  }
}

app.prepare().then(() => {
  const httpServer = http.createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server(httpServer, {
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL || true,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  io.use(async (socket, nextMiddleware) => {
    const token =
      socket.handshake.auth?.token ||
      parseCookieToken(socket.handshake.headers?.cookie || "");
    const payload = await verifySocketJwt(token);
    if (!payload?.userId) {
      return nextMiddleware(new Error("Unauthorized socket connection"));
    }
    socket.userId = String(payload.userId);
    nextMiddleware();
  });

  const onlineSockets = new Map();

  io.on("connection", (socket) => {
    registerSocketHandlers(io, socket, onlineSockets);
  });

  httpServer.listen(port, hostname, () => {
    process.stdout.write(`> ChatWave ready on http://${hostname}:${port} (${dev ? "dev" : "prod"})\n`);
  });
});

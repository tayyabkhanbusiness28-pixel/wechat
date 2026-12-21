import { connectDB } from "../lib/db.js";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";

export async function registerSocketHandlers(io, socket, onlineSockets) {
  const userId = socket.userId;
  socket.join(`user:${userId}`);

  if (!onlineSockets.has(userId)) {
    onlineSockets.set(userId, new Set());
  }
  onlineSockets.get(userId).add(socket.id);

  try {
    await connectDB();
    await User.findByIdAndUpdate(userId, { status: "online", lastSeen: new Date() });
    socket.emit("presence:list", Array.from(onlineSockets.keys()));
    socket.broadcast.emit("user:online", { userId });
  } catch {
    // Allow socket to stay alive even if DB temporarily reconnects
  }

  socket.on("conversation:join", async ({ conversationId }) => {
    if (!conversationId) return;
    try {
      await connectDB();
      const conv = await Conversation.findOne({ _id: conversationId, participants: userId }).lean();
      if (conv) {
        socket.join(`conv:${conversationId}`);
      }
    } catch {
      // Ignore unauthorized join
    }
  });

  socket.on("conversation:leave", ({ conversationId }) => {
    if (conversationId) socket.leave(`conv:${conversationId}`);
  });

  socket.on("message:send", async ({ conversationId, message }) => {
    if (!conversationId || !message) return;
    try {
      await connectDB();
      const conv = await Conversation.findOne({ _id: conversationId, participants: userId }).lean();
      if (!conv) return;

      io.to(`conv:${conversationId}`).emit("message:new", { conversationId, message });
      for (const pid of conv.participants) {
        const targetId = String(pid);
        if (targetId !== userId) {
          io.to(`user:${targetId}`).emit("conversation:updated", { conversationId, message });
        }
      }
    } catch {
      // Ignore failed broadcast
    }
  });

  socket.on("message:delivered", async ({ conversationId, messageId }) => {
    if (!conversationId || !messageId) return;
    try {
      await connectDB();
      const conv = await Conversation.findOne({ _id: conversationId, participants: userId }).lean();
      if (!conv) return;
      await Message.updateOne({ _id: messageId }, { $addToSet: { deliveredTo: userId } });
      io.to(`conv:${conversationId}`).emit("message:receipt", {
        conversationId,
        messageId,
        userId,
        status: "delivered",
      });
    } catch {
      // Ignore
    }
  });

  socket.on("message:read", async ({ conversationId }) => {
    if (!conversationId) return;
    try {
      await connectDB();
      const conv = await Conversation.findOne({ _id: conversationId, participants: userId });
      if (!conv) return;
      conv.unreadCounts.set(userId, 0);
      await conv.save();
      await Message.updateMany(
        { conversation: conversationId, sender: { $ne: userId }, readBy: { $ne: userId } },
        { $addToSet: { readBy: userId, deliveredTo: userId } }
      );
      io.to(`conv:${conversationId}`).emit("conversation:read", { conversationId, userId });
    } catch {
      // Ignore
    }
  });

  socket.on("message:updated", ({ conversationId, message }) => {
    if (conversationId && message) {
      io.to(`conv:${conversationId}`).emit("message:updated", { conversationId, message });
    }
  });

  socket.on("message:deleted", ({ conversationId, messageId, scope }) => {
    if (conversationId && messageId && scope === "everyone") {
      io.to(`conv:${conversationId}`).emit("message:deleted", { conversationId, messageId });
    }
  });

  socket.on("typing:start", ({ conversationId, userName }) => {
    if (conversationId) {
      socket.to(`conv:${conversationId}`).emit("typing:start", { conversationId, userId, userName });
    }
  });

  socket.on("typing:stop", ({ conversationId }) => {
    if (conversationId) {
      socket.to(`conv:${conversationId}`).emit("typing:stop", { conversationId, userId });
    }
  });

  // WebRTC Call Signaling
  socket.on("call:initiate", ({ callId, targetUserIds = [], callType, isGroup, caller, conversationId }) => {
    for (const targetId of targetUserIds) {
      if (String(targetId) !== userId) {
        io.to(`user:${targetId}`).emit("call:incoming", {
          callId,
          callType,
          isGroup,
          caller,
          conversationId,
          participants: targetUserIds,
        });
      }
    }
  });

  socket.on("call:accept", ({ callId, targetUserIds = [], acceptor }) => {
    for (const targetId of targetUserIds) {
      if (String(targetId) !== userId) {
        io.to(`user:${targetId}`).emit("call:accepted", {
          callId,
          userId,
          acceptor,
        });
      }
    }
  });

  socket.on("call:reject", ({ callId, targetUserIds = [] }) => {
    for (const targetId of targetUserIds) {
      if (String(targetId) !== userId) {
        io.to(`user:${targetId}`).emit("call:rejected", { callId, userId });
      }
    }
  });

  socket.on("call:end", ({ callId, targetUserIds = [] }) => {
    for (const targetId of targetUserIds) {
      if (String(targetId) !== userId) {
        io.to(`user:${targetId}`).emit("call:ended", { callId, userId });
      }
    }
  });

  socket.on("webrtc:signal", ({ callId, targetUserId, signal }) => {
    if (!targetUserId || !signal) return;
    io.to(`user:${targetUserId}`).emit("webrtc:signal", {
      callId,
      fromUserId: userId,
      signal,
    });
  });

  socket.on("call:media-toggle", ({ targetUserIds = [], muted, cameraOff, screenSharing }) => {
    for (const targetId of targetUserIds) {
      if (String(targetId) !== userId) {
        io.to(`user:${targetId}`).emit("call:media-toggle", {
          userId,
          muted,
          cameraOff,
          screenSharing,
        });
      }
    }
  });

  socket.on("disconnect", async () => {
    const set = onlineSockets.get(userId);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        onlineSockets.delete(userId);
        const lastSeen = new Date();
        try {
          await connectDB();
          await User.findByIdAndUpdate(userId, { status: "offline", lastSeen });
        } catch {
          // Ignore DB update error on disconnect
        }
        io.emit("user:offline", { userId, lastSeen });
      }
    }
  });
}

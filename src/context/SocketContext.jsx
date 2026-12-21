"use client";

import { createContext, useEffect, useState, useRef } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatStore } from "@/store/useChatStore";
import { useCallStore } from "@/store/useCallStore";
import { useWebRTC } from "@/hooks/useWebRTC";

export const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const webrtc = useWebRTC(socket, user);
  const webrtcRef = useRef(webrtc);
  webrtcRef.current = webrtc;

  useEffect(() => {
    if (!user?._id) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    const s = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    s.on("connect", () => setIsConnected(true));
    s.on("disconnect", () => setIsConnected(false));

    s.on("presence:list", (ids) => {
      useChatStore.getState().setOnlineList(ids);
    });
    s.on("user:online", ({ userId }) => {
      useChatStore.getState().setUserOnline(userId, true);
    });
    s.on("user:offline", ({ userId }) => {
      useChatStore.getState().setUserOnline(userId, false);
    });

    s.on("message:new", ({ conversationId, message }) => {
      queryClient.setQueryData(["messages", conversationId], (old) => {
        if (!old) return old;
        const exists = old.messages?.some((m) => m._id === message._id);
        if (exists) return old;
        return { ...old, messages: [...(old.messages || []), message] };
      });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (String(message.sender?._id || message.sender) !== String(user._id)) {
        s.emit("message:delivered", { conversationId, messageId: message._id });
      }
    });

    s.on("conversation:updated", ({ conversationId, message }) => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      const activeId = useChatStore.getState().activeConversationId;
      if (activeId !== conversationId && user?.settings?.notifications !== false) {
        toast.info(`${message.sender?.name || "New message"}: ${message.content || message.type}`);
      }
    });

    s.on("message:updated", ({ conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });

    s.on("message:deleted", ({ conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
    });

    s.on("message:receipt", ({ conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
    });

    s.on("conversation:read", ({ conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });

    s.on("typing:start", ({ conversationId, userId, userName }) => {
      useChatStore.getState().setTyping(conversationId, userId, userName, true);
    });

    s.on("typing:stop", ({ conversationId, userId }) => {
      useChatStore.getState().setTyping(conversationId, userId, "", false);
    });

    // Call signaling events
    s.on("call:incoming", ({ callId, callType, isGroup, caller, conversationId, participants }) => {
      if (useCallStore.getState().callState !== "idle") {
        s.emit("call:reject", { callId, targetUserIds: [caller._id] });
        return;
      }
      useCallStore.getState().setCallMeta({
        callState: "incoming",
        callId,
        callType,
        isGroup,
        caller,
        conversationId,
        targetUsers: participants.map((id) => ({ _id: id })),
      });
    });

    s.on("call:accepted", (payload) => {
      webrtcRef.current.handleCallAccepted(payload);
    });

    s.on("call:rejected", () => {
      toast.info("Call was declined.");
      webrtcRef.current.destroyPeers();
      useCallStore.getState().resetCall();
    });

    s.on("call:ended", () => {
      toast.info("Call ended.");
      webrtcRef.current.destroyPeers();
      useCallStore.getState().resetCall();
      queryClient.invalidateQueries({ queryKey: ["calls"] });
    });

    s.on("webrtc:signal", (payload) => {
      webrtcRef.current.handleIncomingSignal(payload);
    });

    s.on("call:media-toggle", ({ userId, muted, cameraOff, screenSharing }) => {
      useCallStore.getState().setRemoteMedia(userId, { muted, cameraOff, screenSharing });
    });

    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setIsConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  return (
    <SocketContext.Provider value={{ socket, isConnected, ...webrtc }}>
      {children}
    </SocketContext.Provider>
  );
}

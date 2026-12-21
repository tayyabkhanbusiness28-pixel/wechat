"use client";

import { useRef, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { useCallStore } from "@/store/useCallStore";
import { apiRequest } from "@/services/apiClient";

function getIceServers() {
  try {
    if (process.env.NEXT_PUBLIC_ICE_SERVERS) {
      return JSON.parse(process.env.NEXT_PUBLIC_ICE_SERVERS);
    }
  } catch {
    // Fallback to public STUN
  }
  return [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
}

export function useWebRTC(socket, currentUser) {
  const peersRef = useRef(new Map());
  const screenStreamRef = useRef(null);
  const timerRef = useRef(null);
  const ringTimeoutRef = useRef(null);

  const destroyPeers = useCallback(() => {
    clearInterval(timerRef.current);
    clearTimeout(ringTimeoutRef.current);
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    for (const peer of peersRef.current.values()) {
      try {
        peer.destroy();
      } catch {
        // Ignore cleanup errors
      }
    }
    peersRef.current.clear();
  }, []);

  const acquireMedia = useCallback(async (callType, facingMode = "user") => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      throw new Error("WebRTC media devices are unavailable in this browser.");
    }
    const constraints =
      callType === "audio"
        ? { audio: true, video: false }
        : { audio: true, video: { facingMode } };
    return navigator.mediaDevices.getUserMedia(constraints);
  }, []);

  const startDurationTimer = useCallback(() => {
    clearInterval(timerRef.current);
    const startedAt = Date.now();
    useCallStore.getState().setCallMeta({ startedAt, durationSeconds: 0 });
    timerRef.current = setInterval(() => {
      useCallStore.getState().setCallMeta({
        durationSeconds: Math.floor((Date.now() - startedAt) / 1000),
      });
    }, 1000);
  }, []);

  const createPeer = useCallback(
    async ({ targetUserId, initiator, stream, callId }) => {
      const { default: Peer } = await import("simple-peer");
      const peer = new Peer({
        initiator,
        trickle: true,
        stream,
        config: { iceServers: getIceServers() },
      });

      peer.on("signal", (signal) => {
        socket?.emit("webrtc:signal", { callId, targetUserId, signal });
      });

      peer.on("stream", (remoteStream) => {
        useCallStore.getState().addRemoteStream(targetUserId, remoteStream);
        useCallStore.getState().setCallMeta({ callState: "connected" });
        if (!useCallStore.getState().startedAt) {
          startDurationTimer();
        }
      });

      peer.on("connect", () => {
        useCallStore.getState().setCallMeta({ callState: "connected" });
      });

      peer.on("iceStateChange", (state) => {
        if (state === "disconnected") {
          useCallStore.getState().setCallMeta({ callState: "reconnecting" });
        } else if (state === "connected" || state === "completed") {
          useCallStore.getState().setCallMeta({ callState: "connected" });
        }
      });

      peer.on("close", () => {
        useCallStore.getState().removeRemoteStream(targetUserId);
        peersRef.current.delete(String(targetUserId));
      });

      peer.on("error", () => {
        useCallStore.getState().removeRemoteStream(targetUserId);
      });

      peersRef.current.set(String(targetUserId), peer);
      return peer;
    },
    [socket, startDurationTimer]
  );

  const endCall = useCallback(
    async (statusOverride = "completed") => {
      const state = useCallStore.getState();
      const targetUserIds = state.targetUsers.map((u) => String(u._id || u));
      if (socket && state.callId && targetUserIds.length > 0) {
        socket.emit("call:end", { callId: state.callId, targetUserIds });
      }
      if (state.callId) {
        const finalStatus =
          state.callState === "calling" && statusOverride === "completed"
            ? "missed"
            : statusOverride;
        apiRequest(`/api/calls/${state.callId}`, {
          method: "PATCH",
          body: { status: finalStatus, durationSeconds: state.durationSeconds },
        }).catch(() => {});
      }
      destroyPeers();
      useCallStore.getState().resetCall();
    },
    [socket, destroyPeers]
  );

  const startCall = useCallback(
    async ({ targetUsers, callType = "video", isGroup = false, conversationId = null }) => {
      if (!currentUser || !socket) {
        toast.error("Real-time connection is not ready yet.");
        return;
      }
      if (useCallStore.getState().callState !== "idle") {
        toast.error("You are already in a call.");
        return;
      }

      try {
        const stream = await acquireMedia(callType);
        const targetIds = targetUsers.map((u) => String(u._id || u));
        const { call } = await apiRequest("/api/calls", {
          method: "POST",
          body: { participantIds: targetIds, conversationId, type: callType, isGroup },
        });

        useCallStore.getState().setCallMeta({
          callState: "calling",
          callId: call._id,
          callType,
          isGroup,
          conversationId,
          caller: currentUser,
          targetUsers,
          localStream: stream,
        });

        socket.emit("call:initiate", {
          callId: call._id,
          targetUserIds: targetIds,
          callType,
          isGroup,
          conversationId,
          caller: {
            _id: currentUser._id,
            name: currentUser.name,
            username: currentUser.username,
            avatar: currentUser.avatar,
          },
        });

        ringTimeoutRef.current = setTimeout(() => {
          if (useCallStore.getState().callState === "calling") {
            toast.info("No answer — call marked as missed.");
            endCall("missed");
          }
        }, 35_000);
      } catch (err) {
        toast.error(err.message || "Could not access microphone or camera");
        destroyPeers();
        useCallStore.getState().resetCall();
      }
    },
    [currentUser, socket, acquireMedia, destroyPeers, endCall]
  );

  const acceptCall = useCallback(async () => {
    const state = useCallStore.getState();
    if (!socket || state.callState !== "incoming") return;
    try {
      const stream = await acquireMedia(state.callType);
      useCallStore.getState().setCallMeta({
        callState: "connecting",
        localStream: stream,
      });

      const targetIds = [
        String(state.caller?._id),
        ...state.targetUsers.map((u) => String(u._id || u)),
      ].filter((id) => id && id !== String(currentUser?._id));

      await apiRequest(`/api/calls/${state.callId}`, {
        method: "PATCH",
        body: { status: "ongoing" },
      }).catch(() => {});

      socket.emit("call:accept", {
        callId: state.callId,
        targetUserIds: [...new Set(targetIds)],
        acceptor: {
          _id: currentUser._id,
          name: currentUser.name,
          avatar: currentUser.avatar,
        },
      });
    } catch (err) {
      toast.error(err.message || "Permission denied for microphone/camera");
      endCall("failed");
    }
  }, [socket, currentUser, acquireMedia, endCall]);

  const rejectCall = useCallback(() => {
    const state = useCallStore.getState();
    if (socket && state.callId) {
      const targets = [String(state.caller?._id)].filter(Boolean);
      socket.emit("call:reject", { callId: state.callId, targetUserIds: targets });
      apiRequest(`/api/calls/${state.callId}`, {
        method: "PATCH",
        body: { status: "rejected" },
      }).catch(() => {});
    }
    destroyPeers();
    useCallStore.getState().resetCall();
  }, [socket, destroyPeers]);

  const handleIncomingSignal = useCallback(
    async ({ callId, fromUserId, signal }) => {
      const state = useCallStore.getState();
      if (!state.localStream) return;
      let peer = peersRef.current.get(String(fromUserId));
      if (!peer) {
        peer = await createPeer({
          targetUserId: fromUserId,
          initiator: false,
          stream: state.localStream,
          callId,
        });
      }
      peer.signal(signal);
    },
    [createPeer]
  );

  const handleCallAccepted = useCallback(
    async ({ callId, userId }) => {
      clearTimeout(ringTimeoutRef.current);
      const state = useCallStore.getState();
      if (!state.localStream) return;
      useCallStore.getState().setCallMeta({ callState: "connecting" });
      await createPeer({
        targetUserId: userId,
        initiator: true,
        stream: state.localStream,
        callId,
      });
    },
    [createPeer]
  );

  const broadcastMediaState = useCallback(
    (patch) => {
      const state = useCallStore.getState();
      const targetUserIds = state.targetUsers.map((u) => String(u._id || u));
      socket?.emit("call:media-toggle", {
        targetUserIds,
        muted: patch.isMuted ?? state.isMuted,
        cameraOff: patch.isCameraOff ?? state.isCameraOff,
        screenSharing: patch.isScreenSharing ?? state.isScreenSharing,
      });
    },
    [socket]
  );

  const toggleMute = useCallback(() => {
    const state = useCallStore.getState();
    const nextMuted = !state.isMuted;
    state.localStream?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    useCallStore.getState().setCallMeta({ isMuted: nextMuted });
    broadcastMediaState({ isMuted: nextMuted });
  }, [broadcastMediaState]);

  const toggleCamera = useCallback(() => {
    const state = useCallStore.getState();
    const nextOff = !state.isCameraOff;
    state.localStream?.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    useCallStore.getState().setCallMeta({ isCameraOff: nextOff });
    broadcastMediaState({ isCameraOff: nextOff });
  }, [broadcastMediaState]);

  const switchCamera = useCallback(async () => {
    const state = useCallStore.getState();
    if (state.callType !== "video" || !state.localStream) return;
    const nextFacing = state.facingMode === "user" ? "environment" : "user";
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing },
      });
      const newTrack = newStream.getVideoTracks()[0];
      const oldTrack = state.localStream.getVideoTracks()[0];
      if (oldTrack && newTrack) {
        for (const peer of peersRef.current.values()) {
          peer.replaceTrack(oldTrack, newTrack, state.localStream);
        }
        state.localStream.removeTrack(oldTrack);
        oldTrack.stop();
        state.localStream.addTrack(newTrack);
      }
      useCallStore.getState().setCallMeta({ facingMode: nextFacing });
    } catch {
      toast.error("Unable to switch camera on this device.");
    }
  }, []);

  const toggleScreenShare = useCallback(async () => {
    const state = useCallStore.getState();
    if (!state.localStream) return;

    if (!state.isScreenSharing) {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = displayStream;
        const screenTrack = displayStream.getVideoTracks()[0];
        const camTrack = state.localStream.getVideoTracks()[0];
        if (camTrack && screenTrack) {
          for (const peer of peersRef.current.values()) {
            peer.replaceTrack(camTrack, screenTrack, state.localStream);
          }
          state.localStream.removeTrack(camTrack);
          camTrack.stop();
          state.localStream.addTrack(screenTrack);
        }
        screenTrack.onended = () => {
          toggleScreenShare();
        };
        useCallStore.getState().setCallMeta({ isScreenSharing: true, isCameraOff: false });
        broadcastMediaState({ isScreenSharing: true, isCameraOff: false });
      } catch {
        toast.error("Screen sharing canceled or unsupported.");
      }
    } else {
      try {
        if (screenStreamRef.current) {
          screenStreamRef.current.getTracks().forEach((t) => t.stop());
          screenStreamRef.current = null;
        }
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: state.facingMode },
        });
        const newCamTrack = camStream.getVideoTracks()[0];
        const oldTrack = state.localStream.getVideoTracks()[0];
        if (oldTrack && newCamTrack) {
          for (const peer of peersRef.current.values()) {
            peer.replaceTrack(oldTrack, newCamTrack, state.localStream);
          }
          state.localStream.removeTrack(oldTrack);
          oldTrack.stop();
          state.localStream.addTrack(newCamTrack);
        }
        useCallStore.getState().setCallMeta({ isScreenSharing: false });
        broadcastMediaState({ isScreenSharing: false });
      } catch {
        useCallStore.getState().setCallMeta({ isScreenSharing: false });
      }
    }
  }, [broadcastMediaState]);

  useEffect(() => {
    return () => {
      destroyPeers();
    };
  }, [destroyPeers]);

  return {
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    handleIncomingSignal,
    handleCallAccepted,
    destroyPeers,
    toggleMute,
    toggleCamera,
    switchCamera,
    toggleScreenShare,
  };
}

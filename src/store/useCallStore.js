import { create } from "zustand";

export const useCallStore = create((set, get) => ({
  callState: "idle", // idle | calling | incoming | connecting | connected | reconnecting
  callId: null,
  callType: "video", // audio | video
  isGroup: false,
  conversationId: null,
  caller: null,
  targetUsers: [],
  localStream: null,
  remoteStreams: {}, // userId -> MediaStream
  remoteMediaState: {}, // userId -> { muted, cameraOff, screenSharing }
  isMuted: false,
  isCameraOff: false,
  isScreenSharing: false,
  facingMode: "user",
  startedAt: null,
  durationSeconds: 0,

  setCallMeta: (patch) => set((s) => ({ ...s, ...patch })),
  setLocalStream: (localStream) => set({ localStream }),
  addRemoteStream: (userId, stream) =>
    set((s) => ({ remoteStreams: { ...s.remoteStreams, [String(userId)]: stream } })),
  removeRemoteStream: (userId) =>
    set((s) => {
      const next = { ...s.remoteStreams };
      delete next[String(userId)];
      return { remoteStreams: next };
    }),
  setRemoteMedia: (userId, mediaState) =>
    set((s) => ({
      remoteMediaState: { ...s.remoteMediaState, [String(userId)]: mediaState },
    })),
  resetCall: () => {
    const { localStream } = get();
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
    }
    set({
      callState: "idle",
      callId: null,
      callType: "video",
      isGroup: false,
      conversationId: null,
      caller: null,
      targetUsers: [],
      localStream: null,
      remoteStreams: {},
      remoteMediaState: {},
      isMuted: false,
      isCameraOff: false,
      isScreenSharing: false,
      facingMode: "user",
      startedAt: null,
      durationSeconds: 0,
    });
  },
}));

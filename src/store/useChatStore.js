import { create } from "zustand";

export const useChatStore = create((set) => ({
  activeConversationId: null,
  onlineUserIds: {},
  typingByConversation: {},
  replyingTo: null,
  editingMessage: null,
  forwardingMessage: null,
  setActiveConversationId: (id) => set({ activeConversationId: id, replyingTo: null, editingMessage: null }),
  setOnlineList: (ids) =>
    set({
      onlineUserIds: Object.fromEntries(ids.map((id) => [String(id), true])),
    }),
  setUserOnline: (userId, isOnline) =>
    set((state) => {
      const next = { ...state.onlineUserIds };
      if (isOnline) next[String(userId)] = true;
      else delete next[String(userId)];
      return { onlineUserIds: next };
    }),
  setTyping: (conversationId, userId, userName, isTyping) =>
    set((state) => {
      const current = { ...(state.typingByConversation[conversationId] || {}) };
      if (isTyping) current[String(userId)] = userName || "Someone";
      else delete current[String(userId)];
      return {
        typingByConversation: {
          ...state.typingByConversation,
          [conversationId]: current,
        },
      };
    }),
  setReplyingTo: (message) => set({ replyingTo: message, editingMessage: null }),
  setEditingMessage: (message) => set({ editingMessage: message, replyingTo: null }),
  setForwardingMessage: (message) => set({ forwardingMessage: message }),
}));

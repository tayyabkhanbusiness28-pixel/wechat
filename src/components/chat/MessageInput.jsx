"use client";

import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { Paperclip, Send, Smile, Mic, Square, X, Image as ImageIcon, FileText, Video } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/useAuthStore";
import { useChatStore } from "@/store/useChatStore";
import { useSocket } from "@/hooks/useSocket";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { apiRequest, uploadWithProgress } from "@/services/apiClient";
import { formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EmojiPicker = dynamic(() => import("./EmojiPicker"), { ssr: false });

export default function MessageInput({ conversationId, onMessageSent }) {
  const me = useAuthStore((s) => s.user);
  const { replyingTo, editingMessage, setReplyingTo, setEditingMessage } = useChatStore();
  const { socket } = useSocket() || {};
  const { isRecording, duration, startRecording, stopRecording, cancelRecording } = useVoiceRecorder();

  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttach, setShowAttach] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [sending, setSending] = useState(false);

  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.content || "");
    }
  }, [editingMessage]);

  const emitTyping = (isTyping) => {
    if (!socket || !conversationId) return;
    socket.emit(isTyping ? "typing:start" : "typing:stop", {
      conversationId,
      userName: me?.name,
    });
  };

  const handleTextChange = (val) => {
    setText(val);
    emitTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emitTyping(false), 1800);
  };

  const sendPayload = async (payload) => {
    setSending(true);
    try {
      const { message } = await apiRequest("/api/messages", {
        method: "POST",
        body: payload,
      });
      socket?.emit("message:send", { conversationId, message });
      emitTyping(false);
      onMessageSent?.(message);
    } catch (err) {
      toast.error(err.message || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    if (editingMessage) {
      setSending(true);
      try {
        const { message } = await apiRequest(`/api/messages/${editingMessage._id}`, {
          method: "PATCH",
          body: { action: "edit", content: trimmed },
        });
        socket?.emit("message:updated", { conversationId, message });
        setEditingMessage(null);
        setText("");
        onMessageSent?.(message);
      } catch (err) {
        toast.error(err.message || "Edit failed");
      } finally {
        setSending(false);
      }
      return;
    }

    setText("");
    const replyId = replyingTo?._id || null;
    setReplyingTo(null);
    await sendPayload({
      conversationId,
      type: "text",
      content: trimmed,
      replyTo: replyId,
    });
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setShowAttach(false);
    if (!file) return;

    try {
      setUploadProgress(1);
      const uploaded = await uploadWithProgress(file, setUploadProgress);
      await sendPayload({
        conversationId,
        type: uploaded.messageType || "document",
        content: text.trim(),
        replyTo: replyingTo?._id || null,
        attachment: {
          url: uploaded.url,
          publicId: uploaded.publicId,
          name: uploaded.name,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
          duration: uploaded.duration || 0,
        },
      });
      setText("");
      setReplyingTo(null);
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploadProgress(0);
    }
  };

  const handleVoiceStopAndSend = async () => {
    const file = await stopRecording();
    if (!file) return;
    try {
      setUploadProgress(1);
      const uploaded = await uploadWithProgress(file, setUploadProgress);
      await sendPayload({
        conversationId,
        type: "voice",
        content: "",
        attachment: {
          url: uploaded.url,
          publicId: uploaded.publicId,
          name: uploaded.name,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
          duration,
        },
      });
    } catch (err) {
      toast.error(err.message || "Voice upload failed");
    } finally {
      setUploadProgress(0);
    }
  };

  return (
    <div className="relative border-t border-border bg-surface p-3 space-y-2">
      {/* Reply / Edit Banner */}
      {(replyingTo || editingMessage) && (
        <div className="flex items-center justify-between rounded-xl bg-elevated px-3 py-2 text-xs border border-border">
          <div className="min-w-0">
            <p className="font-semibold text-accent">
              {editingMessage ? "Editing message" : `Replying to ${replyingTo?.sender?.name || "message"}`}
            </p>
            <p className="truncate text-fg-muted">
              {(editingMessage || replyingTo)?.content || "Attachment"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setReplyingTo(null);
              setEditingMessage(null);
              if (editingMessage) setText("");
            }}
            className="p-1 text-fg-muted hover:text-fg-primary cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upload Progress */}
      {uploadProgress > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-fg-muted">
            <span>Uploading media...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
            <div className="h-full bg-accent transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {showEmoji && (
        <div className="absolute bottom-16 left-3 z-30">
          <EmojiPicker
            onSelect={(emoji) => {
              handleTextChange(text + emoji);
              setShowEmoji(false);
            }}
          />
        </div>
      )}

      {showAttach && (
        <div className="absolute bottom-16 left-12 z-30 flex flex-col gap-1 rounded-2xl border border-border bg-surface p-2 shadow-xl w-48">
          <button
            type="button"
            onClick={() => {
              fileInputRef.current.accept = "image/*";
              fileInputRef.current.click();
            }}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-elevated cursor-pointer"
          >
            <ImageIcon className="h-4 w-4 text-accent" /> Image
          </button>
          <button
            type="button"
            onClick={() => {
              fileInputRef.current.accept = "video/*";
              fileInputRef.current.click();
            }}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-elevated cursor-pointer"
          >
            <Video className="h-4 w-4 text-accent" /> Video
          </button>
          <button
            type="button"
            onClick={() => {
              fileInputRef.current.accept = ".pdf,.doc,.docx,.xls,.xlsx,.txt,audio/*";
              fileInputRef.current.click();
            }}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-elevated cursor-pointer"
          >
            <FileText className="h-4 w-4 text-accent" /> PDF / Document / Audio
          </button>
        </div>
      )}

      <input ref={fileInputRef} type="file" hidden onChange={handleFileSelect} />

      {isRecording ? (
        <div className="flex items-center justify-between rounded-xl bg-accent-soft px-4 py-2">
          <div className="flex items-center gap-2 text-sm font-medium text-accent">
            <span className="h-2.5 w-2.5 rounded-full bg-danger animate-ping" />
            Recording voice note • {formatDuration(duration)}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={cancelRecording}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleVoiceStopAndSend}>
              <Square className="h-3.5 w-3.5" /> Send Voice
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setShowEmoji((v) => !v);
              setShowAttach(false);
            }}
          >
            <Smile className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              setShowAttach((v) => !v);
              setShowEmoji(false);
            }}
          >
            <Paperclip className="h-5 w-5" />
          </Button>
          <Input
            placeholder="Type a message..."
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && me?.settings?.enterToSend !== false) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            className="flex-1 bg-elevated/60"
          />
          {text.trim() ? (
            <Button type="submit" size="icon" disabled={sending}>
              <Send className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              title="Record Voice Message"
              onClick={() =>
                startRecording().catch((err) => toast.error(err.message || "Microphone unavailable"))
              }
            >
              <Mic className="h-4 w-4 text-accent" />
            </Button>
          )}
        </form>
      )}
    </div>
  );
}

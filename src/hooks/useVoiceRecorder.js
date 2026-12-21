"use client";

import { useState, useRef, useEffect, useCallback } from "react";

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      stopTracks();
    };
  }, []);

  const startRecording = useCallback(async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      throw new Error("Microphone recording is not supported in this browser");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    chunksRef.current = [];

    const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
      ? "audio/webm"
      : MediaRecorder.isTypeSupported("audio/ogg")
      ? "audio/ogg"
      : "";
    const recorder = preferredMime
      ? new MediaRecorder(stream, { mimeType: preferredMime })
      : new MediaRecorder(stream);
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.start(200);
    setDuration(0);
    setIsRecording(true);
    timerRef.current = setInterval(() => {
      setDuration((d) => d + 1);
    }, 1000);
  }, []);

  const stopRecording = useCallback(() => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      clearInterval(timerRef.current);
      setIsRecording(false);

      if (!recorder || recorder.state === "inactive") {
        stopTracks();
        resolve(null);
        return;
      }

      recorder.onstop = () => {
        const rawMime = recorder.mimeType || "audio/webm";
        const baseMime = rawMime.split(";")[0].trim().toLowerCase() || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: baseMime });
        const ext = baseMime.includes("ogg")
          ? "ogg"
          : baseMime.includes("mp4") || baseMime.includes("m4a")
          ? "m4a"
          : "webm";
        const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: baseMime });
        stopTracks();
        resolve(file);
      };

      recorder.stop();
    });
  }, []);

  const cancelRecording = useCallback(() => {
    clearInterval(timerRef.current);
    setIsRecording(false);
    setDuration(0);
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    stopTracks();
  }, []);

  return { isRecording, duration, startRecording, stopRecording, cancelRecording };
}

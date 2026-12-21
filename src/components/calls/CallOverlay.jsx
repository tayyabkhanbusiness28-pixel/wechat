"use client";

import { useEffect, useRef } from "react";
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  RefreshCw,
} from "lucide-react";
import { useCallStore } from "@/store/useCallStore";
import { useSocket } from "@/hooks/useSocket";
import { formatDuration } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

function StreamPlayer({ stream, muted = false, label, isAudioOnly = false }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  if (isAudioOnly) {
    return <audio ref={ref} autoPlay muted={muted} />;
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-elevated aspect-video flex items-center justify-center">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={muted}
        className="h-full w-full object-cover"
      />
      {label && (
        <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white">
          {label}
        </span>
      )}
    </div>
  );
}

export default function CallOverlay() {
  const {
    callState,
    callType,
    caller,
    targetUsers,
    localStream,
    remoteStreams,
    isMuted,
    isCameraOff,
    isScreenSharing,
    durationSeconds,
  } = useCallStore();

  const {
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    switchCamera,
    toggleScreenShare,
  } = useSocket() || {};

  if (callState === "idle") return null;

  const remoteEntries = Object.entries(remoteStreams);
  const peerTitle =
    callState === "incoming"
      ? caller?.name || "Incoming Call"
      : targetUsers.map((u) => u.name || "Peer").join(", ") || "Active Call";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl rounded-3xl border border-border bg-surface p-6 text-fg-primary shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserAvatar src={caller?.avatar} name={peerTitle} size="md" online />
            <div>
              <h2 className="text-lg font-bold">{peerTitle}</h2>
              <p className="text-xs text-fg-muted capitalize">
                {callType} call •{" "}
                {callState === "connected" ? formatDuration(durationSeconds) : callState}
              </p>
            </div>
          </div>
          {callState === "reconnecting" && (
            <span className="rounded-full bg-warning/20 px-3 py-1 text-xs font-medium text-warning">
              Reconnecting ICE...
            </span>
          )}
        </div>

        {/* Video / Audio Grid */}
        {callType === "video" ? (
          <div
            className={`grid gap-3 ${
              remoteEntries.length > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {remoteEntries.map(([uid, stream]) => (
              <StreamPlayer key={uid} stream={stream} label={`Participant ${uid.slice(-4)}`} />
            ))}
            {localStream && (
              <div className={remoteEntries.length > 0 ? "max-w-xs" : ""}>
                <StreamPlayer stream={localStream} muted label="You" />
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <UserAvatar src={caller?.avatar} name={peerTitle} size="xl" online />
            <p className="text-sm text-fg-muted">
              {callState === "connected"
                ? `Connected • ${formatDuration(durationSeconds)}`
                : "Audio stream active"}
            </p>
            {remoteEntries.map(([uid, stream]) => (
              <StreamPlayer key={uid} stream={stream} isAudioOnly />
            ))}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {callState === "incoming" ? (
            <>
              <Button onClick={acceptCall} className="bg-success hover:opacity-90 rounded-full px-6">
                <Phone className="h-4 w-4" /> Accept
              </Button>
              <Button variant="destructive" onClick={rejectCall} className="rounded-full px-6">
                <PhoneOff className="h-4 w-4" /> Decline
              </Button>
            </>
          ) : (
            <>
              <Button
                variant={isMuted ? "destructive" : "secondary"}
                size="icon"
                onClick={toggleMute}
                title={isMuted ? "Unmute" : "Mute"}
                className="rounded-full h-11 w-11"
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>

              {callType === "video" && (
                <>
                  <Button
                    variant={isCameraOff ? "destructive" : "secondary"}
                    size="icon"
                    onClick={toggleCamera}
                    title={isCameraOff ? "Turn Camera On" : "Turn Camera Off"}
                    className="rounded-full h-11 w-11"
                  >
                    {isCameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    onClick={switchCamera}
                    title="Switch Camera"
                    className="rounded-full h-11 w-11"
                  >
                    <RefreshCw className="h-5 w-5" />
                  </Button>
                  <Button
                    variant={isScreenSharing ? "default" : "secondary"}
                    size="icon"
                    onClick={toggleScreenShare}
                    title="Share Screen"
                    className="rounded-full h-11 w-11"
                  >
                    <MonitorUp className="h-5 w-5" />
                  </Button>
                </>
              )}

              <Button
                variant="destructive"
                onClick={() => endCall("completed")}
                className="rounded-full px-6 h-11"
              >
                <PhoneOff className="h-5 w-5" /> End Call
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

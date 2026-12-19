import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Hand,
  Mic,
  MicOff,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import { BrandLockup } from './BrandMark';
import { Avatar } from './Avatar';
import { getContrastTextColor } from '../services/config';
import {
  type CallParticipantPresence,
  joinCallPresence,
  leaveCallPresence,
  sendCallSignal,
  subscribeCallParticipants,
  subscribeCallSignals,
  updateCallPresence,
} from '../services/firebaseService';
import {
  requestAudioOnlyStream,
  requestScreenShareStream,
  requestVideoOnlyStream,
  stopMediaStream,
} from '../services/webrtcProvider';
import type { Language, UserAccount, VideoCallRoom } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface VideoCallViewProps {
  language: Language;
  room: VideoCallRoom;
  user: UserAccount;
  onHangUp: () => void;
  onNotify: (message: string) => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const ScreenShareLaptopIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active = false,
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.5" y="4" width="19" height="13" rx="2" />
    <path d="M8 20h8" />
    <path d="M12 17v3" />
    {active ? (
      <>
        <path d="M9.5 10.5l2.5-2.5 2.5 2.5" />
        <path d="M12 8v5.5" />
      </>
    ) : (
      <>
        <path d="M12 7.5v5.5" />
        <path d="M9.5 10.5L12 13l2.5-2.5" />
      </>
    )}
  </svg>
);

const RemoteParticipantTile: React.FC<{
  participant: CallParticipantPresence;
  stream: MediaStream | null;
}> = ({ participant, stream }) => {
  const ref = useRef<HTMLVideoElement | null>(null);
  const bg = participant.avatar.color || '#14008F';
  const fg = getContrastTextColor(bg);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream]);

  const showVideo = Boolean(stream && (participant.camOn || participant.screenSharing));

  return (
    <div
      style={{ backgroundColor: bg, color: fg }}
      className="relative w-full aspect-[4/3] rounded-[28px] overflow-hidden shadow-2xl flex flex-col items-center justify-center p-4"
    >
      <video
        ref={ref}
        autoPlay
        playsInline
        className={`absolute inset-0 w-full h-full object-cover ${
          showVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />
      {!showVideo && (
        <div className="relative z-10 flex flex-col items-center text-center gap-3">
          <Avatar
            name={participant.displayName}
            avatar={participant.avatar}
            size="xl"
            className="shadow-xl ring-4 ring-black/10"
          />
          <p className="font-display font-bold text-base truncate max-w-full">
            {participant.displayName}
          </p>
        </div>
      )}
      <div className="absolute bottom-3 start-3 z-20 px-3 py-1 rounded-full bg-[#0D0052]/85 text-[#F5F2EF] text-[11px] font-semibold flex items-center gap-1.5">
        <span className="truncate max-w-[130px]">{participant.displayName}</span>
        {!participant.micOn && <MicOff className="w-3 h-3 text-[#FFB5B5]" />}
      </div>
      {participant.handRaised && (
        <div className="absolute top-3 end-3 z-20 px-2.5 py-1 rounded-full bg-[#0D0052]/90 text-[#E6B84D] text-[11px] font-semibold inline-flex items-center gap-1">
          <Hand className="w-3.5 h-3.5" />
        </div>
      )}
    </div>
  );
};

export const VideoCallView: React.FC<VideoCallViewProps> = ({
  language,
  room,
  user,
  onHangUp,
  onNotify,
}) => {
  const t = TRANSLATIONS[language];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Active WebRTC peer connections keyed by remote user ID
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [handRaised, setHandRaised] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [participants, setParticipants] = useState<CallParticipantPresence[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          setMicLevel(Math.min(1, sum / data.length / 55));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Ignore AudioContext restriction
      }
    },
    [stopAudioMeter],
  );

  const syncVideoElement = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (screenStreamRef.current) {
      el.srcObject = screenStreamRef.current;
      el.play().catch(() => {});
      return;
    }
    if (videoStreamRef.current) {
      el.srcObject = videoStreamRef.current;
      el.play().catch(() => {});
      return;
    }
    el.srcObject = null;
  }, []);

  const getActiveVideoTrack = () =>
    screenStreamRef.current?.getVideoTracks()[0] ||
    videoStreamRef.current?.getVideoTracks()[0] ||
    null;

  const getActiveAudioTrack = () =>
    audioStreamRef.current?.getAudioTracks()[0] || null;

  // Replace or attach local tracks on all existing RTCPeerConnections
  const syncTracksToPeers = useCallback(async () => {
    const vTrack = getActiveVideoTrack();
    const aTrack = getActiveAudioTrack();

    for (const [remoteUid, pc] of pcsRef.current.entries()) {
      let renegotiate = false;
      const senders = pc.getSenders();
      const vSender = senders.find((s) => s.track?.kind === 'video');
      const aSender = senders.find((s) => s.track?.kind === 'audio');

      if (vTrack) {
        if (vSender) {
          await vSender.replaceTrack(vTrack).catch(() => {});
        } else {
          pc.addTrack(vTrack, screenStreamRef.current || videoStreamRef.current!);
          renegotiate = true;
        }
      } else if (vSender) {
        pc.removeTrack(vSender);
        renegotiate = true;
      }

      if (aTrack) {
        if (aSender) {
          await aSender.replaceTrack(aTrack).catch(() => {});
        } else {
          pc.addTrack(aTrack, audioStreamRef.current!);
          renegotiate = true;
        }
      } else if (aSender) {
        pc.removeTrack(aSender);
        renegotiate = true;
      }

      if (renegotiate && user.id < remoteUid && pc.signalingState === 'stable') {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendCallSignal(room.code, remoteUid, user.id, 'offer', offer);
        } catch {
          // Ignore transient renegotiation failure
        }
      }
    }
  }, [room.code, user.id]);

  const createPeerConnection = useCallback(
    (remoteUid: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(remoteUid);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);

      const vTrack = getActiveVideoTrack();
      if (vTrack) {
        pc.addTrack(vTrack, screenStreamRef.current || videoStreamRef.current!);
      }
      const aTrack = getActiveAudioTrack();
      if (aTrack) {
        pc.addTrack(aTrack, audioStreamRef.current!);
      }

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          void sendCallSignal(room.code, remoteUid, user.id, 'candidate', e.candidate.toJSON());
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0] || new MediaStream([e.track]);
        remoteStreamsRef.current.set(remoteUid, stream);
        setRemoteStreams((prev) => ({ ...prev, [remoteUid]: stream }));
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'closed' || pc.connectionState === 'failed') {
          remoteStreamsRef.current.delete(remoteUid);
          setRemoteStreams((prev) => {
            const copy = { ...prev };
            delete copy[remoteUid];
            return copy;
          });
        }
      };

      pcsRef.current.set(remoteUid, pc);
      return pc;
    },
    [room.code, user.id],
  );

  const describeMediaError = useCallback(
    (kind: 'camera' | 'mic' | 'screen', code: string) => {
      if (code === 'cancelled') return null;
      if (code === 'policy-blocked') {
        return kind === 'screen'
          ? 'Screen sharing is blocked by this preview frame. Open the app in its own tab to share your screen.'
          : 'Device access is blocked by this browser frame. Allow permission or open the app in its own tab.';
      }
      if (code === 'unsupported') {
        return kind === 'screen'
          ? 'Screen sharing is not supported in this browser or device.'
          : t.unsupportedMediaMsg;
      }
      if (code === 'not-found') {
        return kind === 'camera'
          ? 'No camera was found on this device.'
          : kind === 'mic'
            ? 'No microphone was found on this device.'
            : t.noDeviceMsg;
      }
      if (code === 'permission-denied') {
        return kind === 'camera'
          ? 'Camera permission was denied. Allow camera access in your browser settings and try again.'
          : kind === 'mic'
            ? 'Microphone permission was denied. Allow microphone access in your browser settings and try again.'
            : 'Screen sharing permission was denied or cancelled.';
      }
      return t.genericMediaErrMsg;
    },
    [t],
  );

  const cleanupAllMedia = useCallback(() => {
    stopAudioMeter();
    stopMediaStream(videoStreamRef.current);
    stopMediaStream(audioStreamRef.current);
    stopMediaStream(screenStreamRef.current);
    videoStreamRef.current = null;
    audioStreamRef.current = null;
    screenStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;

    for (const pc of pcsRef.current.values()) {
      pc.close();
    }
    pcsRef.current.clear();
    remoteStreamsRef.current.clear();
    pendingIceRef.current.clear();
  }, [stopAudioMeter]);

  // Acquire local media + join Firestore room presence & WebRTC signaling
  useEffect(() => {
    let cancelled = false;
    let unsubParticipants: (() => void) | null = null;
    let unsubSignals: (() => void) | null = null;

    (async () => {
      const [camRes, micRes] = await Promise.all([
        requestVideoOnlyStream(),
        requestAudioOnlyStream(),
      ]);
      if (cancelled) {
        stopMediaStream(camRes.stream);
        stopMediaStream(micRes.stream);
        return;
      }

      const initCam = Boolean(camRes.stream);
      const initMic = Boolean(micRes.stream);
      const notices: string[] = [];

      if (camRes.stream) {
        videoStreamRef.current = camRes.stream;
        setCameraOn(true);
      } else {
        const msg = describeMediaError('camera', camRes.errorCode);
        if (msg) notices.push(msg);
      }

      if (micRes.stream) {
        audioStreamRef.current = micRes.stream;
        setMicOn(true);
        startAudioMeter(micRes.stream);
      } else {
        const msg = describeMediaError('mic', micRes.errorCode);
        if (msg) notices.push(msg);
      }

      syncVideoElement();
      if (notices.length > 0 && !initCam && !initMic) {
        setStatusNotice(notices[0]);
      }

      // Register presence in Firestore room
      try {
        await joinCallPresence(room.code, user, {
          micOn: initMic,
          camOn: initCam,
          screenSharing: false,
          handRaised: false,
        });
      } catch {
        // Non-fatal if running offline
      }
      if (cancelled) {
        void leaveCallPresence(room.code, user.id);
        return;
      }

      unsubParticipants = subscribeCallParticipants(room.code, async (list) => {
        if (cancelled) return;
        setParticipants(list);
        const remoteIds = new Set(list.filter((p) => p.userId !== user.id).map((p) => p.userId));

        // Clean up peers who left
        for (const [uid, pc] of pcsRef.current.entries()) {
          if (!remoteIds.has(uid)) {
            pc.close();
            pcsRef.current.delete(uid);
            remoteStreamsRef.current.delete(uid);
            setRemoteStreams((prev) => {
              const copy = { ...prev };
              delete copy[uid];
              return copy;
            });
          }
        }

        // Connect to new peers (smaller UID initiates the WebRTC offer)
        for (const remoteUid of remoteIds) {
          if (!pcsRef.current.has(remoteUid)) {
            const pc = createPeerConnection(remoteUid);
            if (user.id < remoteUid) {
              try {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await sendCallSignal(room.code, remoteUid, user.id, 'offer', offer);
              } catch {
                // Ignore transient offer errors
              }
            }
          }
        }
      });

      unsubSignals = subscribeCallSignals(room.code, user.id, async (sig) => {
        if (cancelled) return;
        try {
          const pc = createPeerConnection(sig.fromUid);
          const data = JSON.parse(sig.payload);
          if (sig.type === 'offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(data));
            const queued = pendingIceRef.current.get(sig.fromUid) || [];
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            pendingIceRef.current.delete(sig.fromUid);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendCallSignal(room.code, sig.fromUid, user.id, 'answer', answer);
          } else if (sig.type === 'answer') {
            await pc.setRemoteDescription(new RTCSessionDescription(data));
            const queued = pendingIceRef.current.get(sig.fromUid) || [];
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            pendingIceRef.current.delete(sig.fromUid);
          } else if (sig.type === 'candidate') {
            if (pc.remoteDescription) {
              await pc.addIceCandidate(new RTCIceCandidate(data)).catch(() => {});
            } else {
              const list = pendingIceRef.current.get(sig.fromUid) || [];
              list.push(data);
              pendingIceRef.current.set(sig.fromUid, list);
            }
          }
        } catch {
          // Ignore malformed/stale signal
        }
      });
    })();

    return () => {
      cancelled = true;
      unsubParticipants?.();
      unsubSignals?.();
      void leaveCallPresence(room.code, user.id);
      cleanupAllMedia();
    };
  }, [cleanupAllMedia, createPeerConnection, describeMediaError, room.code, startAudioMeter, syncVideoElement, user]);

  // Sync local media flags to Firestore presence
  useEffect(() => {
    void updateCallPresence(room.code, user.id, {
      micOn,
      camOn: cameraOn,
      screenSharing,
      handRaised,
    });
  }, [room.code, user.id, micOn, cameraOn, screenSharing, handRaised]);

  useEffect(() => {
    syncVideoElement();
  }, [cameraOn, screenSharing, syncVideoElement]);

  const handleToggleCamera = async () => {
    setStatusNotice(null);
    if (cameraOn || videoStreamRef.current) {
      stopMediaStream(videoStreamRef.current);
      videoStreamRef.current = null;
      setCameraOn(false);
      syncVideoElement();
      await syncTracksToPeers();
      return;
    }
    const res = await requestVideoOnlyStream();
    if (res.stream) {
      videoStreamRef.current = res.stream;
      setCameraOn(true);
      syncVideoElement();
      await syncTracksToPeers();
      res.stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        videoStreamRef.current = null;
        setCameraOn(false);
        syncVideoElement();
        void syncTracksToPeers();
      });
    } else {
      const msg = describeMediaError('camera', res.errorCode);
      if (msg) {
        setStatusNotice(msg);
        onNotify(msg);
      }
    }
  };

  const handleToggleMic = async () => {
    setStatusNotice(null);
    if (micOn || audioStreamRef.current) {
      stopAudioMeter();
      stopMediaStream(audioStreamRef.current);
      audioStreamRef.current = null;
      setMicOn(false);
      await syncTracksToPeers();
      return;
    }
    const res = await requestAudioOnlyStream();
    if (res.stream) {
      audioStreamRef.current = res.stream;
      setMicOn(true);
      startAudioMeter(res.stream);
      await syncTracksToPeers();
      res.stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        stopAudioMeter();
        audioStreamRef.current = null;
        setMicOn(false);
        void syncTracksToPeers();
      });
    } else {
      const msg = describeMediaError('mic', res.errorCode);
      if (msg) {
        setStatusNotice(msg);
        onNotify(msg);
      }
    }
  };

  const handleToggleScreenShare = async () => {
    setStatusNotice(null);
    if (screenSharing || screenStreamRef.current) {
      stopMediaStream(screenStreamRef.current);
      screenStreamRef.current = null;
      setScreenSharing(false);
      syncVideoElement();
      await syncTracksToPeers();
      return;
    }
    const res = await requestScreenShareStream();
    if (res.stream) {
      screenStreamRef.current = res.stream;
      setScreenSharing(true);
      syncVideoElement();
      await syncTracksToPeers();
      res.stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        screenStreamRef.current = null;
        setScreenSharing(false);
        syncVideoElement();
        void syncTracksToPeers();
      });
    } else {
      const msg = describeMediaError('screen', res.errorCode);
      if (msg) {
        setStatusNotice(msg);
        onNotify(msg);
      }
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(room.link);
      setCopied(true);
      onNotify(t.linkCopied);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(room.link);
    }
  };

  const handleHangUpClick = () => {
    void leaveCallPresence(room.code, user.id);
    cleanupAllMedia();
    onHangUp();
  };

  const remoteParticipants = participants.filter((p) => p.userId !== user.id);
  const showLiveVideo = screenSharing || cameraOn;
  const stageBg = user.avatar.color || '#F5F2EF';
  const stageFg = getContrastTextColor(stageBg);
  const micRingScale = micOn ? 1 + micLevel * 0.22 : 1;

  return (
    <div className="min-h-dvh kemet-canvas flex flex-col px-4 py-5 sm:px-6">
      <header className="max-w-4xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandLockup language={language} size="sm" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0C004D] text-[#F5F2EF] text-xs font-semibold tabular-nums">
            <Users className="w-3.5 h-3.5 text-[#E6B84D]" />
            {Math.max(1, participants.length)}
          </span>
        </div>

        <div className="flex items-stretch rounded-full overflow-hidden bg-[#F5F2EF] text-[#0D0052] shadow-lg max-w-full sm:max-w-[340px] w-full sm:w-auto">
          <div dir="ltr" className="flex-1 min-w-0 px-4 py-2.5 text-xs font-medium text-[#0D0052]/85 truncate">
            {room.link}
          </div>
          <button
            type="button"
            onClick={handleCopyLink}
            className="px-4 bg-[#DCE0F0] hover:bg-[#CFD5EC] text-[#0D0052] font-display font-bold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.copied : t.copyLink}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center py-6 max-w-4xl w-full mx-auto gap-4">
        <div
          className={`w-full grid gap-4 ${
            remoteParticipants.length === 0
              ? 'max-w-2xl grid-cols-1'
              : remoteParticipants.length === 1
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {/* Local participant tile */}
          <div
            style={{ backgroundColor: stageBg, color: stageFg }}
            className="relative w-full aspect-[4/3] rounded-[32px] overflow-hidden shadow-2xl flex flex-col items-center justify-center p-6"
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover ${
                screenSharing ? '' : '-scale-x-100'
              } ${showLiveVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            />

            {!showLiveVideo && (
              <div className="relative z-10 flex flex-col items-center text-center gap-4">
                <div className="relative flex items-center justify-center">
                  {micOn && (
                    <span
                      style={{
                        transform: `scale(${micRingScale})`,
                        opacity: Math.max(0.18, micLevel * 0.75),
                      }}
                      className="absolute inset-[-10px] rounded-full border-4 border-[#0E0059] transition-transform duration-75 pointer-events-none"
                    />
                  )}
                  <Avatar
                    name={user.name}
                    avatar={user.avatar}
                    size="2xl"
                    className="shadow-xl ring-4 ring-black/10"
                  />
                </div>
                <div>
                  <p className="font-display font-bold text-xl">{user.name}</p>
                  <p className="text-xs opacity-75 mt-1">
                    {micOn ? 'Microphone active · Camera off' : t.cameraOffTitle}
                  </p>
                </div>
              </div>
            )}

            {screenSharing && (
              <div className="absolute top-4 start-4 z-20 px-3.5 py-1.5 rounded-full bg-[#0D0052]/90 text-[#F5F2EF] text-xs font-semibold shadow-lg">
                Sharing screen
              </div>
            )}

            {handRaised && (
              <div className="absolute top-4 end-4 z-20 px-3.5 py-1.5 rounded-full bg-[#0D0052]/90 text-[#F5F2EF] text-xs font-semibold inline-flex items-center gap-1.5 shadow-lg">
                <Hand className="w-4 h-4 text-[#E6B84D]" />
                <span>{t.handRaised}</span>
              </div>
            )}

            {remoteParticipants.length > 0 && (
              <div className="absolute bottom-3 start-3 z-20 px-3 py-1 rounded-full bg-[#0D0052]/85 text-[#F5F2EF] text-[11px] font-semibold">
                You
              </div>
            )}
          </div>

          {/* Live remote participants connected via WebRTC + Firestore signaling */}
          {remoteParticipants.map((p) => (
            <RemoteParticipantTile
              key={p.userId}
              participant={p}
              stream={remoteStreams[p.userId] || null}
            />
          ))}
        </div>

        {statusNotice && (
          <div className="w-full max-w-2xl rounded-2xl bg-[#0C004D] px-4 py-3 text-xs text-[#F5F2EF]/90 text-center leading-relaxed shadow-md">
            {statusNotice}
          </div>
        )}
      </main>

      <footer className="pb-2 flex justify-center">
        <div
          dir="ltr"
          className="rounded-full kemet-pill-surface px-4 sm:px-6 py-3 flex items-center gap-3 sm:gap-5"
        >
          <button
            type="button"
            onClick={handleToggleScreenShare}
            aria-label={screenSharing ? t.stopSharing : t.shareScreen}
            title={screenSharing ? t.stopSharing : t.shareScreen}
            aria-pressed={screenSharing}
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              screenSharing
                ? 'bg-[#F5F2EF] text-[#0D0052] shadow-md'
                : 'bg-[#0A0042] hover:bg-[#070030] text-white'
            }`}
          >
            <ScreenShareLaptopIcon active={screenSharing} className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => setHandRaised((v) => !v)}
            aria-label={handRaised ? t.handRaised : t.raiseHand}
            title={handRaised ? t.handRaised : t.raiseHand}
            aria-pressed={handRaised}
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              handRaised
                ? 'bg-[#E6B84D] text-[#0D0052] shadow-md'
                : 'bg-[#0A0042] hover:bg-[#070030] text-white'
            }`}
          >
            <Hand className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={handleHangUpClick}
            aria-label={t.hangUp}
            title={t.hangUp}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#BA0606] hover:bg-[#9C0505] text-white inline-flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
          >
            <PhoneOff className="w-7 h-7" />
          </button>

          <button
            type="button"
            onClick={handleToggleCamera}
            aria-label={cameraOn ? t.cameraOff : t.cameraOn}
            title={cameraOn ? t.cameraOff : t.cameraOn}
            aria-pressed={cameraOn}
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              cameraOn
                ? 'bg-[#0A0042] hover:bg-[#070030] text-white'
                : 'bg-[#F5F2EF] text-[#0D0052] shadow-md'
            }`}
          >
            {cameraOn ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
          </button>

          <button
            type="button"
            onClick={handleToggleMic}
            aria-label={micOn ? t.micOff : t.micOn}
            title={micOn ? t.micOff : t.micOn}
            aria-pressed={micOn}
            className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
              micOn
                ? 'bg-[#0A0042] hover:bg-[#070030] text-white'
                : 'bg-[#F5F2EF] text-[#0D0052] shadow-md'
            }`}
          >
            {micOn && micLevel > 0.08 && (
              <span
                style={{ transform: `scale(${1 + micLevel * 0.25})` }}
                className="absolute inset-0 rounded-full border-2 border-[#E6B84D] pointer-events-none transition-transform duration-75"
              />
            )}
            {micOn ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6" />}
          </button>
        </div>
      </footer>
    </div>
  );
};

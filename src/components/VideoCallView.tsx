import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Hand,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { BrandLockup } from './BrandMark';
import { Avatar } from './Avatar';
import { getContrastTextColor } from '../services/config';
import {
  getWebRTCProviderConfig,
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

/**
 * Custom monitor/laptop with arrow icon matching PDF Page 11's Screen Share button.
 */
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

/**
 * Video Call Preview & Room screen matching PDF Page 11 identically:
 * - Top bar: exact SMKE lockup + crisp cream link pill with "Copy link"
 * - Center rounded card matching user's avatar background color (shows live camera, live shared screen, or circular avatar with live mic level ring)
 * - Bottom floating #0E0059 dock in exact PDF order:
 *   [Screen Share laptop+arrow] [Raise Hand] [Red #BA0606 Hang Up] [Camera] [Mic]
 */
export const VideoCallView: React.FC<VideoCallViewProps> = ({
  language,
  room,
  user,
  onHangUp,
  onNotify,
}) => {
  const t = TRANSLATIONS[language];
  const providerConfig = getWebRTCProviderConfig();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Live microphone audio level monitoring
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [handRaised, setHandRaised] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
          const avg = sum / data.length;
          setMicLevel(Math.min(1, avg / 55));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Ignore if AudioContext is restricted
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

  const describeMediaError = useCallback(
    (kind: 'camera' | 'mic' | 'screen', code: string) => {
      if (code === 'cancelled') return null;
      if (code === 'policy-blocked') {
        return kind === 'screen'
          ? 'Screen sharing is blocked by this preview frame permissions. Open the app in a standalone tab to share your screen.'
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

  // Stop every active track on unmount / hang up
  const cleanupAllMedia = useCallback(() => {
    stopAudioMeter();
    stopMediaStream(videoStreamRef.current);
    stopMediaStream(audioStreamRef.current);
    stopMediaStream(screenStreamRef.current);
    videoStreamRef.current = null;
    audioStreamRef.current = null;
    screenStreamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stopAudioMeter]);

  // Attempt camera and mic independently on mount so one missing device never breaks the other
  useEffect(() => {
    let cancelled = false;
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
      if (notices.length > 0 && !camRes.stream && !micRes.stream) {
        setStatusNotice(notices[0]);
      }
    })();

    return () => {
      cancelled = true;
      cleanupAllMedia();
    };
  }, [cleanupAllMedia, describeMediaError, startAudioMeter, syncVideoElement]);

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
      return;
    }
    const res = await requestVideoOnlyStream();
    if (res.stream) {
      videoStreamRef.current = res.stream;
      setCameraOn(true);
      syncVideoElement();
      res.stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        videoStreamRef.current = null;
        setCameraOn(false);
        syncVideoElement();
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
      return;
    }
    const res = await requestAudioOnlyStream();
    if (res.stream) {
      audioStreamRef.current = res.stream;
      setMicOn(true);
      startAudioMeter(res.stream);
      res.stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        stopAudioMeter();
        audioStreamRef.current = null;
        setMicOn(false);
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
      return;
    }
    const res = await requestScreenShareStream();
    if (res.stream) {
      screenStreamRef.current = res.stream;
      setScreenSharing(true);
      syncVideoElement();
      res.stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        screenStreamRef.current = null;
        setScreenSharing(false);
        syncVideoElement();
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
    cleanupAllMedia();
    onHangUp();
  };

  const showLiveVideo = screenSharing || cameraOn;
  const stageBg = user.avatar.color || '#F5F2EF';
  const stageFg = getContrastTextColor(stageBg);
  const micRingScale = micOn ? 1 + micLevel * 0.22 : 1;

  return (
    <div className="min-h-dvh kemet-canvas flex flex-col px-4 py-5 sm:px-6">
      {/* Top bar matching PDF Page 11 */}
      <header className="max-w-4xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <BrandLockup language={language} size="sm" />

        <div className="flex items-stretch rounded-full overflow-hidden bg-[#F5F2EF] text-[#0D0052] shadow-lg max-w-full sm:max-w-[330px] w-full sm:w-auto">
          <div className="flex-1 min-w-0 px-4 py-2.5 text-xs font-medium text-[#0D0052]/85 truncate">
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

      {/* Center stage card matching PDF Page 11 */}
      <main className="flex-1 flex flex-col items-center justify-center py-6 max-w-2xl w-full mx-auto gap-4">
        <div
          style={{ backgroundColor: stageBg, color: stageFg }}
          className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[480px] rounded-[32px] overflow-hidden shadow-2xl flex flex-col items-center justify-center p-6"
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

          {/* Small unobtrusive screen-share / hand-raised state overlays */}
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
        </div>

        {statusNotice && (
          <div className="w-full rounded-2xl bg-[#0C004D] px-4 py-3 text-xs text-[#F5F2EF]/90 text-center leading-relaxed shadow-md">
            {statusNotice}
          </div>
        )}

        <p className="text-[11px] text-[#F5F2EF]/52 text-center max-w-md leading-relaxed">
          {providerConfig.isExternalSfuConfigured
            ? `${t.webrtcExternalNote} ${providerConfig.provider}`
            : t.webrtcLocalNote}
        </p>
      </main>

      {/* Exact PDF Page 11 bottom rounded control dock */}
      <footer className="pb-2 flex justify-center">
        <div
          dir="ltr"
          className="rounded-full kemet-pill-surface px-4 sm:px-6 py-3 flex items-center gap-3 sm:gap-5"
        >
          {/* 1. Screen Share (Laptop/Monitor with arrow icon matching PDF Page 11) */}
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

          {/* 2. Raise Hand */}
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

          {/* 3. Hang Up (#BA0606 matching PDF Page 11) */}
          <button
            type="button"
            onClick={handleHangUpClick}
            aria-label={t.hangUp}
            title={t.hangUp}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#BA0606] hover:bg-[#9C0505] text-white inline-flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
          >
            <PhoneOff className="w-7 h-7" />
          </button>

          {/* 4. Camera Toggle */}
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

          {/* 5. Microphone Toggle with live volume halo */}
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

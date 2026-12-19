import { ENV_CONFIG } from './config';

export type WebRTCProviderId = 'local-preview' | 'livekit' | 'daily' | 'jitsi';

export interface WebRTCProviderConfig {
  provider: WebRTCProviderId;
  serverUrl: string;
  isExternalSfuConfigured: boolean;
}

/**
 * Integration hook for connecting a real multi-user WebRTC/SFU provider
 * (LiveKit, Daily, or Jitsi). In local-preview mode, camera, microphone,
 * and screen-share tracks run directly via navigator.mediaDevices.
 */
export function getWebRTCProviderConfig(): WebRTCProviderConfig {
  const raw = ENV_CONFIG.webrtcProvider;
  const serverUrl = ENV_CONFIG.webrtcServerUrl;

  if ((raw === 'livekit' || raw === 'daily' || raw === 'jitsi') && serverUrl) {
    return {
      provider: raw,
      serverUrl,
      isExternalSfuConfigured: true,
    };
  }

  return {
    provider: 'local-preview',
    serverUrl: '',
    isExternalSfuConfigured: false,
  };
}

export type MediaErrorCode =
  | 'none'
  | 'unsupported'
  | 'permission-denied'
  | 'not-found'
  | 'cancelled'
  | 'policy-blocked'
  | 'failed';

export interface MediaAcquireResult {
  stream: MediaStream | null;
  errorCode: MediaErrorCode;
  errorMessage?: string;
}

function classifyMediaError(err: unknown): { code: MediaErrorCode; message?: string } {
  const domErr = err as { name?: string; message?: string };
  const name = domErr?.name || '';
  const msg = domErr?.message || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    if (/display-capture|permissions policy|disallowed by/i.test(msg)) {
      return { code: 'policy-blocked', message: msg };
    }
    return { code: 'permission-denied', message: msg };
  }
  if (name === 'AbortError') {
    return { code: 'cancelled', message: msg };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return { code: 'not-found', message: msg };
  }
  if (name === 'NotSupportedError' || name === 'TypeError') {
    return { code: 'unsupported', message: msg };
  }
  return { code: 'failed', message: msg };
}

export async function requestVideoOnlyStream(): Promise<MediaAcquireResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { stream: null, errorCode: 'unsupported' };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    return { stream, errorCode: 'none' };
  } catch (err) {
    const { code, message } = classifyMediaError(err);
    return { stream: null, errorCode: code, errorMessage: message };
  }
}

export async function requestAudioOnlyStream(): Promise<MediaAcquireResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { stream: null, errorCode: 'unsupported' };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    return { stream, errorCode: 'none' };
  } catch (err) {
    const { code, message } = classifyMediaError(err);
    return { stream: null, errorCode: code, errorMessage: message };
  }
}

export async function requestScreenShareStream(): Promise<MediaAcquireResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
    return { stream: null, errorCode: 'unsupported' };
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 30 } },
      audio: false,
    });
    return { stream, errorCode: 'none' };
  } catch (err) {
    const { code, message } = classifyMediaError(err);
    return { stream: null, errorCode: code, errorMessage: message };
  }
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track errors
    }
  });
}

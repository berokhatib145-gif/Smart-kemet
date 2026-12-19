import type { BackendMode, BackendStatus } from './types';

function readEnv(key: string): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (env[key] || '').trim();
}

export const ENV_CONFIG = {
  backendProvider: readEnv('VITE_BACKEND_PROVIDER').toLowerCase(),
  firebaseApiKey: readEnv('VITE_FIREBASE_API_KEY'),
  firebaseProjectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
  firebaseAuthDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
  firebaseStorageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
  supabaseUrl: readEnv('VITE_SUPABASE_URL'),
  supabaseAnonKey: readEnv('VITE_SUPABASE_ANON_KEY'),
  webrtcProvider: readEnv('VITE_WEBRTC_PROVIDER').toLowerCase(),
  webrtcServerUrl: readEnv('VITE_WEBRTC_SERVER_URL'),
};

export function getBackendStatus(): BackendStatus {
  const hasFirebase = Boolean(ENV_CONFIG.firebaseApiKey && ENV_CONFIG.firebaseProjectId);
  const hasSupabase = Boolean(ENV_CONFIG.supabaseUrl && ENV_CONFIG.supabaseAnonKey);

  if (ENV_CONFIG.backendProvider === 'firebase' && hasFirebase) {
    return {
      mode: 'firebase',
      isCloudConfigured: true,
      labelEn: 'Firebase connected',
      labelAr: 'متصل بـ Firebase',
      missingEnvVars: [],
    };
  }

  if (ENV_CONFIG.backendProvider === 'supabase' && hasSupabase) {
    return {
      mode: 'supabase',
      isCloudConfigured: true,
      labelEn: 'Supabase connected',
      labelAr: 'متصل بـ Supabase',
      missingEnvVars: [],
    };
  }

  const missingEnvVars: string[] = [];
  if (ENV_CONFIG.backendProvider === 'firebase') {
    if (!ENV_CONFIG.firebaseApiKey) missingEnvVars.push('VITE_FIREBASE_API_KEY');
    if (!ENV_CONFIG.firebaseProjectId) missingEnvVars.push('VITE_FIREBASE_PROJECT_ID');
  } else if (ENV_CONFIG.backendProvider === 'supabase') {
    if (!ENV_CONFIG.supabaseUrl) missingEnvVars.push('VITE_SUPABASE_URL');
    if (!ENV_CONFIG.supabaseAnonKey) missingEnvVars.push('VITE_SUPABASE_ANON_KEY');
  } else {
    missingEnvVars.push(
      'VITE_BACKEND_PROVIDER',
      'VITE_FIREBASE_API_KEY / VITE_SUPABASE_URL',
    );
  }

  const mode: BackendMode = 'local';
  return {
    mode,
    isCloudConfigured: false,
    labelEn: 'Local-only storage',
    labelAr: 'تخزين محلي فقط',
    missingEnvVars,
  };
}

export const AVATAR_COLOR_SWATCHES = [
  '#F5F2EF',
  '#E6B84D',
  '#C97A40',
  '#8C2D19',
  '#14008F',
  '#2E5A6B',
  '#2E6F5E',
  '#4B4E8A',
  '#6E3B6E',
  '#2C2523',
];

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'S';
  const parts = trimmed.split(/\s+/);
  const first = Array.from(parts[0])[0] || 'S';
  return first.toUpperCase();
}

export function getContrastTextColor(hexColor: string): string {
  const clean = hexColor.replace('#', '');
  if (clean.length !== 6) return '#0D0052';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0D0052' : '#F5F2EF';
}

export function buildInviteLink(prefix: 'group' | 'call', code: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://smartkemet.app';
  return `${origin}/?join=${prefix}&code=${encodeURIComponent(code)}`;
}

export interface ParsedInviteTarget {
  type: 'group' | 'call';
  code: string;
}

export function extractInviteTarget(rawInput: string): ParsedInviteTarget | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    const maybeUrl = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://placeholder.local${trimmed.startsWith('/') ? '' : '/'}${trimmed}`,
    );
    const joinType = maybeUrl.searchParams.get('join')?.toLowerCase();
    const joinCode = maybeUrl.searchParams.get('code');
    if ((joinType === 'group' || joinType === 'call') && joinCode) {
      return { type: joinType, code: joinCode.replace(/[^A-Za-z0-9_-]/g, '') };
    }
    const groupParam = maybeUrl.searchParams.get('group');
    if (groupParam) {
      return { type: 'group', code: groupParam.replace(/[^A-Za-z0-9_-]/g, '') };
    }
    const callParam = maybeUrl.searchParams.get('call');
    if (callParam) {
      return { type: 'call', code: callParam.replace(/[^A-Za-z0-9_-]/g, '') };
    }
  } catch {
    // Fall through to regex parsing
  }

  const hashMatch = trimmed.match(/#\/(group|call)\/([A-Za-z0-9_-]+)/i);
  if (hashMatch) {
    return {
      type: hashMatch[1].toLowerCase() as 'group' | 'call',
      code: hashMatch[2],
    };
  }
  const pathMatch = trimmed.match(/\/(group|call)\/([A-Za-z0-9_-]+)/i);
  if (pathMatch) {
    return {
      type: pathMatch[1].toLowerCase() as 'group' | 'call',
      code: pathMatch[2],
    };
  }
  return null;
}

export function extractInviteCode(rawInput: string): string {
  const parsed = extractInviteTarget(rawInput);
  if (parsed?.code) return parsed.code;
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  return trimmed.replace(/[^A-Za-z0-9_-]/g, '');
}

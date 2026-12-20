import React, { useState } from 'react';
import { Eye, EyeOff, Palette } from 'lucide-react';
import { SmkeMark } from './BrandMark';
import { Avatar } from './Avatar';
import { AvatarCustomizer } from './AvatarCustomizer';
import type { AvatarConfig, BackendStatus, Language } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface AuthScreenProps {
  mode: 'signin' | 'signup';
  language: Language;
  backendStatus: BackendStatus;
  onSwitchMode: (mode: 'signin' | 'signup') => void;
  onGoogleSignIn: () => Promise<void>;
  onPasswordAuth: (input: {
    mode: 'signin' | 'signup';
    name?: string;
    email: string;
    password: string;
    avatar?: AvatarConfig;
  }) => Promise<void>;
}

const GoogleIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
  mode,
  language,
  onSwitchMode,
  onGoogleSignIn,
  onPasswordAuth,
}) => {
  const t = TRANSLATIONS[language];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatar, setAvatar] = useState<AvatarConfig>({ color: '#F5F2EF', imageUrl: null });
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [googleErrorMsg, setGoogleErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const resolveErrorFromUnknown = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : 'ERR_GENERIC';
    if (raw === 'ERR_UNAUTHORIZED_DOMAIN') {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return host
        ? `This domain (${host}) is not authorized yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
        : t.errors.ERR_UNAUTHORIZED_DOMAIN;
    }
    if (raw === 'ERR_EMAIL_AUTH_DISABLED') {
      return 'Enable Email/Password in Firebase Console → Authentication → Sign-in method, or use Google above.';
    }
    if (raw.startsWith('ERR_FIREBASE:')) {
      return `Sign-in failed (${raw.slice('ERR_FIREBASE:'.length)}). Please try again.`;
    }
    return t.errors[raw] || t.errors.ERR_GENERIC;
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setGoogleErrorMsg(null);
    setGoogleLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setGoogleErrorMsg(resolveErrorFromUnknown(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setGoogleErrorMsg(null);
    setSubmitting(true);
    try {
      await onPasswordAuth({
        mode,
        name,
        email,
        password,
        avatar: mode === 'signup' ? avatar : undefined,
      });
    } catch (err) {
      setErrorMsg(resolveErrorFromUnknown(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh kemet-canvas flex flex-col items-center justify-center px-5 py-8 relative">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-[390px] flex flex-col items-center animate-smke-fade-up"
      >
        <div className="mb-7">
          <SmkeMark size={92} />
        </div>

        <div className="w-full rounded-[38px] kemet-card px-6 py-8 sm:px-7 sm:py-8">
          <h1 className="font-display font-bold text-[30px] leading-tight text-center text-white mb-6">
            {mode === 'signin' ? t.signIn : t.signUp}
          </h1>

          {/* Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleLoading || submitting}
            className="w-full h-[52px] rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm inline-flex items-center justify-center gap-3 shadow-md transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer mb-2"
          >
            <GoogleIcon />
            <span>{googleLoading ? 'Opening Google...' : t.continueWithGoogle}</span>
          </button>

          {googleErrorMsg && (
            <p
              role="alert"
              className="mb-4 mt-1.5 rounded-2xl bg-[#BA0606]/25 border border-[#FFBABA]/35 px-3.5 py-2.5 text-xs text-[#FFD6D6] text-center leading-relaxed"
            >
              {googleErrorMsg}
            </p>
          )}

          <div className="flex items-center gap-3 mt-3 mb-5">
            <span className="h-px flex-1 bg-[#F5F2EF]/15" />
            <span className="text-[11px] uppercase tracking-wider text-[#F5F2EF]/50">
              {t.orDivider}
            </span>
            <span className="h-px flex-1 bg-[#F5F2EF]/15" />
          </div>

          {mode === 'signup' ? (
            <div className="flex items-end gap-3.5 mb-4">
              <div className="relative shrink-0">
                <Avatar
                  name={name || 'S'}
                  avatar={avatar}
                  size="xl"
                  onClick={() => setCustomizerOpen(true)}
                  ariaLabel={t.avatarCustomizerTitle}
                  className="shadow-md"
                />
                <button
                  type="button"
                  onClick={() => setCustomizerOpen(true)}
                  aria-label={t.avatarCustomizerTitle}
                  className="absolute -bottom-0.5 -end-0.5 w-7 h-7 rounded-full bg-[#0D0052] border-2 border-[#F5F2EF] text-[#F5F2EF] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 min-w-0">
                <label
                  htmlFor="auth-name"
                  className="block font-display font-bold text-base text-white mb-2 px-1"
                >
                  {t.name}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="kemet-input w-full h-[52px] rounded-[22px] px-4 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="mb-4">
              <label
                htmlFor="auth-name"
                className="block font-display font-bold text-base text-white mb-2 px-1"
              >
                {t.name}
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.namePlaceholder}
                className="kemet-input w-full h-[52px] rounded-[22px] px-4 text-sm"
              />
            </div>
          )}

          <div className="mb-4">
            <label
              htmlFor="auth-email"
              className="block font-display font-bold text-base text-white mb-2 px-1"
            >
              {t.email}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.emailPlaceholder}
              className="kemet-input w-full h-[52px] rounded-[22px] px-4 text-sm text-start"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block font-display font-bold text-base text-white mb-2 px-1"
            >
              {mode === 'signup' ? 'Create password' : t.password}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'signup'
                    ? 'Create a password (min. 6 chars)'
                    : 'Your Smart kemet password'
                }
                className="kemet-input w-full h-[52px] rounded-[22px] ps-4 pe-12 text-sm text-start"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 -translate-y-1/2 end-3 w-8 h-8 rounded-full flex items-center justify-center text-[#0D0052]/65 hover:text-[#0D0052] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {mode === 'signup' && (
              <p className="mt-2 px-1 text-[11px] leading-snug text-[#F5F2EF]/65">
                Choose a new password just for Smart kemet — not your email password.
              </p>
            )}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="mt-4 rounded-2xl bg-[#BA0606]/25 border border-[#FFBABA]/35 px-3.5 py-2.5 text-xs text-[#FFD6D6] text-center leading-relaxed"
            >
              {errorMsg}
            </p>
          )}
        </div>

        <p className="mt-4 text-sm text-[#F5F2EF]/90 text-center">
          {mode === 'signin' ? t.noAccountPrompt : t.haveAccountPrompt}{' '}
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setGoogleErrorMsg(null);
              onSwitchMode(mode === 'signin' ? 'signup' : 'signin');
            }}
            className="text-[#E6B84D] hover:underline font-semibold cursor-pointer"
          >
            {mode === 'signin' ? t.signUp : t.signIn}
          </button>
        </p>

        <div className="w-full mt-5 flex items-center justify-end gap-4">
          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="min-h-[48px] px-8 rounded-full bg-[#0E0059] hover:bg-[#19008C] text-white font-display font-bold text-sm shadow-[0_10px_24px_-8px_rgba(2,0,18,0.75)] transition-all active:scale-[0.97] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {submitting ? '...' : mode === 'signin' ? t.signIn : t.signUp}
          </button>
        </div>
      </form>

      <AvatarCustomizer
        open={customizerOpen}
        language={language}
        name={name || 'S'}
        value={avatar}
        onClose={() => setCustomizerOpen(false)}
        onApply={(next) => setAvatar(next)}
      />
    </div>
  );
};

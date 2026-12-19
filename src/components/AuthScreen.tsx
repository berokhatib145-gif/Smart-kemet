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
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string, avatar: AvatarConfig) => Promise<void>;
}

/**
 * Auth screens faithfully matching PDF Pages 3 (Sign in), 4 (Sign up), and 5 (Avatar popover):
 * - Exact SMKE mark centered above rounded #0C004D card
 * - Recessed #0A0040 pill inputs
 * - "Don't have an account? Sign up" (gold link) centered below card
 * - Standalone rounded #0E0059 "Submit" pill button anchored bottom-right below card
 */
export const AuthScreen: React.FC<AuthScreenProps> = ({
  mode,
  language,
  backendStatus,
  onSwitchMode,
  onSignIn,
  onSignUp,
}) => {
  const t = TRANSLATIONS[language];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [avatar, setAvatar] = useState<AvatarConfig>({ color: '#F5F2EF', imageUrl: null });
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await onSignIn(email, password);
      } else {
        await onSignUp(name, email, password, avatar);
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setErrorKey(t.errors[code] ? code : 'ERR_GENERIC');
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
        {/* Top centered exact SMKE logo mark (PDF Pages 3 & 4) */}
        <div className="mb-8">
          <SmkeMark size={92} />
        </div>

        {/* Solid deep royal indigo rounded card */}
        <div className="w-full rounded-[38px] kemet-card px-6 py-8 sm:px-7 sm:py-9">
          <h1 className="font-display font-bold text-[34px] leading-tight text-center text-white mb-7">
            {mode === 'signin' ? t.signIn : t.signUp}
          </h1>

          {mode === 'signup' && (
            <div className="flex items-end gap-3.5 mb-5">
              {/* Large circular off-white avatar preview (PDF Page 4) */}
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
                  className="kemet-input w-full h-[54px] rounded-[22px] px-4 text-sm"
                />
              </div>
            </div>
          )}

          <div className="mb-5">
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
              className="kemet-input w-full h-[54px] rounded-[22px] px-4 text-sm text-start"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block font-display font-bold text-base text-white mb-2 px-1"
            >
              {t.password}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder}
                className="kemet-input w-full h-[54px] rounded-[22px] ps-4 pe-12 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 -translate-y-1/2 end-2 w-9 h-9 inline-flex items-center justify-center rounded-full text-[#F5F2EF]/60 hover:text-white transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorKey && (
            <p role="alert" className="mt-4 text-xs text-[#FFBABA] text-center leading-relaxed">
              {t.errors[errorKey]}
            </p>
          )}
        </div>

        {/* Switch prompt centered below card (PDF Page 3 exact position & gold link) */}
        <p className="mt-4 text-sm text-[#F5F2EF]/90 text-center">
          {mode === 'signin' ? t.noAccountPrompt : t.haveAccountPrompt}{' '}
          <button
            type="button"
            onClick={() => {
              setErrorKey(null);
              onSwitchMode(mode === 'signin' ? 'signup' : 'signin');
            }}
            className="text-[#E6B84D] hover:underline font-semibold cursor-pointer"
          >
            {mode === 'signin' ? t.signUp : t.signIn}
          </button>
        </p>

        {/* Standalone Submit pill button anchored bottom-end outside card (PDF Pages 3 & 4) */}
        <div className="w-full mt-5 flex items-center justify-between gap-4">
          <span className="text-[11px] text-[#F5F2EF]/48">
            {language === 'en' ? backendStatus.labelEn : backendStatus.labelAr}
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] px-8 rounded-full bg-[#0E0059] hover:bg-[#19008C] text-white font-display font-bold text-base shadow-[0_10px_24px_-8px_rgba(2,0,18,0.75)] transition-all active:scale-[0.97] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {submitting ? '...' : t.submit}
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

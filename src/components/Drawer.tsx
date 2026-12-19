import React from 'react';
import {
  Bookmark,
  Compass,
  Database,
  Home,
  Info,
  LayoutGrid,
  LogOut,
  MessageCircle,
  User,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import type { BackendStatus, Language, ScreenRoute, UserAccount } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface DrawerProps {
  open: boolean;
  language: Language;
  user: UserAccount;
  activeRoute: ScreenRoute;
  backendStatus: BackendStatus;
  layoutGuideEnabled: boolean;
  onClose: () => void;
  onNavigate: (route: ScreenRoute) => void;
  onToggleLayoutGuide: () => void;
  onSignOut: () => void;
}

/**
 * Slide-out drawer matching PDF Page 7:
 * User block (avatar, name, email) + primary Account & Chat buttons + clean secondary links.
 */
export const Drawer: React.FC<DrawerProps> = ({
  open,
  language,
  user,
  activeRoute,
  backendStatus,
  layoutGuideEnabled,
  onClose,
  onNavigate,
  onToggleLayoutGuide,
  onSignOut,
}) => {
  const t = TRANSLATIONS[language];
  const isRtl = language === 'ar';

  if (!open) return null;

  const go = (route: ScreenRoute) => {
    onNavigate(route);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel anchored to right edge (PDF Page 7 exact #0C004D tone) */}
      <aside
        className={`relative z-10 h-full w-[min(320px,86vw)] bg-[#0C004D] shadow-[-12px_0_40px_rgba(2,0,18,0.65)] flex flex-col justify-between overflow-y-auto px-5 py-7 ${
          isRtl ? 'rounded-e-[28px]' : 'rounded-s-[28px]'
        }`}
      >
        <div>
          {/* Top close + User account block */}
          <div className="flex items-start justify-between gap-2 mb-7">
            <button
              type="button"
              onClick={() => go('profile')}
              className="flex items-center gap-3 min-w-0 text-start group cursor-pointer"
            >
              <Avatar name={user.name} avatar={user.avatar} size="lg" />
              <div className="min-w-0">
                <p className="font-display font-bold text-lg text-white truncate group-hover:underline">
                  {user.name}
                </p>
                <p dir="ltr" className="text-xs text-[#F5F2EF]/75 truncate text-start">
                  {user.email}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="min-h-[40px] min-w-[40px] rounded-full text-[#F5F2EF]/80 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary rounded pill buttons matching PDF Page 7 */}
          <div className="flex flex-col gap-3.5 mb-8">
            <button
              type="button"
              onClick={() => go('profile')}
              className={`w-full min-h-[60px] rounded-[28px] px-5 flex items-center justify-center gap-2.5 font-display font-semibold text-lg transition-all cursor-pointer ${
                activeRoute === 'profile'
                  ? 'bg-[#F5F2EF] text-[#0D0052] shadow-md'
                  : 'bg-[#0A0040] hover:bg-[#080036] text-white'
              }`}
            >
              <User className="w-5 h-5" />
              <span>{t.menuAccount}</span>
            </button>

            <button
              type="button"
              onClick={() => go('chat')}
              className={`w-full min-h-[60px] rounded-[28px] px-5 flex items-center justify-center gap-2.5 font-display font-semibold text-lg transition-all cursor-pointer ${
                activeRoute === 'chat' || activeRoute === 'group'
                  ? 'bg-[#F5F2EF] text-[#0D0052] shadow-md'
                  : 'bg-[#0A0040] hover:bg-[#080036] text-white'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              <span>{t.menuChat}</span>
            </button>
          </div>

          {/* Clean secondary navigation links (no pills, no leader/founder labels) */}
          <nav className="flex flex-col border-t border-[#F5F2EF]/10 pt-4 gap-1">
            {[
              { route: 'feed' as ScreenRoute, label: t.menuHome, icon: Home },
              { route: 'about' as ScreenRoute, label: t.menuAbout, icon: Info },
              { route: 'activities' as ScreenRoute, label: t.menuActivities, icon: Compass },
              { route: 'saved' as ScreenRoute, label: t.menuSaved, icon: Bookmark },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => go(item.route)}
                  className={`min-h-[46px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F5F2EF]/12 text-[#F5F2EF]'
                      : 'text-[#F5F2EF]/82 hover:bg-[#F5F2EF]/8 hover:text-[#F5F2EF]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer utilities: storage mode info, optional dev layout guide toggle (OFF by default), Sign out */}
        <div className="pt-5 mt-6 border-t border-[#F5F2EF]/10 flex flex-col gap-2">
          <div className="px-3 py-2 flex items-center gap-2.5 text-xs text-[#F5F2EF]/65">
            <Database className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {t.menuStorage}:{' '}
              <span className="text-[#F5F2EF]/88">
                {language === 'en' ? backendStatus.labelEn : backendStatus.labelAr}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleLayoutGuide}
            aria-pressed={layoutGuideEnabled}
            className="min-h-[42px] px-3 rounded-xl flex items-center justify-between text-xs text-[#F5F2EF]/72 hover:bg-[#F5F2EF]/8 hover:text-[#F5F2EF] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5">
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>{t.menuLayoutGuide}</span>
            </span>
            <span
              className={`font-semibold ${
                layoutGuideEnabled ? 'text-[#E6B84D]' : 'text-[#F5F2EF]/50'
              }`}
            >
              {layoutGuideEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="mt-1 min-h-[46px] px-3 rounded-xl flex items-center gap-3 text-sm font-semibold text-[#FFB5B5] hover:bg-[#C61A1A]/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t.menuSignOut}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};

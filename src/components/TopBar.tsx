import React, { useState } from 'react';
import { Bell, CheckCheck, Heart, MessageSquare, UserPlus, Users, X } from 'lucide-react';
import { BrandLockup } from './BrandMark';
import { Avatar } from './Avatar';
import type { Language, NotificationItem } from '../services/types';
import { TRANSLATIONS, formatRelativeTime } from '../i18n/translations';

interface TopBarProps {
  language: Language;
  notifications?: NotificationItem[];
  onLogoClick: () => void;
  onOpenDrawer: () => void;
  onMarkAllRead?: () => void;
  onNotificationClick?: (item: NotificationItem) => void;
}

function getNotifText(item: NotificationItem): string {
  switch (item.type) {
    case 'like':
      return 'liked your post';
    case 'comment':
      return 'commented on your post';
    case 'follow':
      return 'started following you';
    case 'join_request':
      return 'requested to join smart kemet';
    case 'join_approved':
      return 'approved your request to join smart kemet';
    default:
      return 'interacted with you';
  }
}

function NotifTypeIcon({ type }: { type: NotificationItem['type'] }) {
  switch (type) {
    case 'like':
      return <Heart className="w-3 h-3 text-[#E6B84D] fill-current" />;
    case 'comment':
      return <MessageSquare className="w-3 h-3 text-[#8FA8FF]" />;
    case 'follow':
      return <UserPlus className="w-3 h-3 text-[#6FE7B7]" />;
    case 'join_request':
    case 'join_approved':
      return <Users className="w-3 h-3 text-[#E6B84D]" />;
    default:
      return <Bell className="w-3 h-3 text-white" />;
  }
}

/**
 * Exact frameless Top Bar matching PDF Pages 6, 8, and 9, plus live Notifications bell.
 */
export const TopBar: React.FC<TopBarProps> = ({
  language,
  notifications = [],
  onLogoClick,
  onOpenDrawer,
  onMarkAllRead,
  onNotificationClick,
}) => {
  const t = TRANSLATIONS[language];
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="relative z-30 w-full bg-transparent">
      <div className="max-w-3xl mx-auto px-5 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center cursor-pointer hover:opacity-95 transition-opacity shrink-0"
          aria-label="Smart kemet home"
        >
          <BrandLockup language={language} size="sm" />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {/* Live Notifications Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label="Notifications"
              className="relative min-h-[44px] min-w-[44px] rounded-full hover:bg-white/10 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Bell className="w-6 h-6" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E6B84D] text-[#0D0052] text-[10px] font-bold inline-flex items-center justify-center tabular-nums shadow">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {open && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
                <div className="absolute end-0 top-12 z-40 w-[300px] sm:w-[340px] rounded-[24px] bg-[#07002F] border border-[#F5F2EF]/15 shadow-2xl overflow-hidden animate-smke-pop">
                  <div className="px-4 py-3 border-b border-[#F5F2EF]/10 flex items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-sm text-[#F5F2EF]">
                      Notifications
                    </h2>
                    <div className="flex items-center gap-1">
                      {unreadCount > 0 && onMarkAllRead && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="h-7 px-2.5 rounded-full text-[11px] font-medium text-[#E6B84D] hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Mark all</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Close notifications"
                        className="w-7 h-7 rounded-full text-[#F5F2EF]/65 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-[340px] overflow-y-auto divide-y divide-[#F5F2EF]/8">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center space-y-1">
                        <Bell className="w-6 h-6 mx-auto text-[#F5F2EF]/35" />
                        <p className="text-xs font-medium text-[#F5F2EF]/70">
                          No notifications yet
                        </p>
                        <p className="text-[11px] text-[#F5F2EF]/45">
                          Likes, comments, follows, and group updates appear here.
                        </p>
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onNotificationClick?.(item);
                          }}
                          className={`w-full text-start px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer hover:bg-white/6 ${
                            item.read ? 'opacity-75' : 'bg-[#2C2066]/45'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <Avatar
                              name={item.actorName}
                              avatar={item.actorAvatar}
                              size="sm"
                            />
                            <span className="absolute -bottom-0.5 -end-0.5 w-4.5 h-4.5 rounded-full bg-[#07002F] border border-[#F5F2EF]/15 inline-flex items-center justify-center">
                              <NotifTypeIcon type={item.type} />
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-[#F5F2EF] leading-snug">
                              <span className="font-semibold">{item.actorName}</span>{' '}
                              <span className="text-[#F5F2EF]/78">{getNotifText(item)}</span>
                            </p>
                            {item.text && (
                              <p className="text-[11px] text-[#F5F2EF]/55 truncate mt-0.5">
                                {item.text}
                              </p>
                            )}
                            <p className="text-[10px] text-[#F5F2EF]/45 mt-1 tabular-nums">
                              {formatRelativeTime(item.createdAt, t)}
                            </p>
                          </div>
                          {!item.read && (
                            <span className="w-2 h-2 rounded-full bg-[#E6B84D] shrink-0 mt-1.5" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenDrawer}
            aria-label="Open menu"
            className="min-h-[44px] min-w-[44px] inline-flex flex-col items-end justify-center gap-[7px] rounded-full hover:opacity-80 transition-opacity cursor-pointer shrink-0 px-1"
          >
            <span className="block w-8 h-[3px] bg-white rounded-[1px]" />
            <span className="block w-8 h-[3px] bg-white rounded-[1px]" />
            <span className="block w-8 h-[3px] bg-white rounded-[1px]" />
          </button>
        </div>
      </div>
    </header>
  );
};


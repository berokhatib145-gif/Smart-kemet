import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  LogOut,
  MoreHorizontal,
  Plus,
  Send,
  Video,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { MediaAsset } from './MediaAsset';
import { uploadCloudMedia } from '../services/cloudMedia';
import type { ChatGroup, ChatMessage, Language, MediaKind, UserAccount } from '../services/types';
import { TRANSLATIONS, formatRelativeTime } from '../i18n/translations';

interface GroupRoomViewProps {
  language: Language;
  group: ChatGroup;
  messages: ChatMessage[];
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  onBack: () => void;
  onStartVideoCall: () => Promise<void>;
  onSendMessage: (input: {
    text: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => Promise<void>;
  onLeaveGroup: () => Promise<void>;
  onCopyInviteLink: (link: string) => void;
}

/**
 * Group Chat Room matching PDF Page 15:
 * Top header with Back arrow, video call button, 3-dot menu, group name, and avatar.
 * Rounded off-white message bubbles beside sender avatars.
 * Bottom pill composer bar with Send arrow, input, and + media button.
 */
export const GroupRoomView: React.FC<GroupRoomViewProps> = ({
  language,
  group,
  messages,
  currentUser,
  usersById,
  onBack,
  onStartVideoCall,
  onSendMessage,
  onLeaveGroup,
  onCopyInviteLink,
}) => {
  const t = TRANSLATIONS[language];
  const isRtl = language === 'ar';
  const [text, setText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftMedia, setDraftMedia] = useState<{
    kind: MediaKind;
    file: File;
    previewUrl: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const clearDraft = () => {
    if (draftMedia) URL.revokeObjectURL(draftMedia.previewUrl);
    setDraftMedia(null);
    setSendError(null);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) return;
    clearDraft();
    setDraftMedia({
      kind: isVideo ? 'video' : 'image',
      file,
      previewUrl: URL.createObjectURL(file),
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !draftMedia) return;
    setSending(true);
    setSendError(null);
    try {
      let mediaId: string | null = null;
      let mediaUrl: string | null = null;
      if (draftMedia) {
        const uploaded = await uploadCloudMedia(draftMedia.file, draftMedia.kind, 'chat');
        mediaId = uploaded.mediaId;
        mediaUrl = uploaded.mediaUrl;
      }
      await onSendMessage({
        text,
        mediaKind: draftMedia?.kind,
        mediaId,
        mediaUrl,
      });
      setText('');
      clearDraft();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setSendError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setSending(false);
    }
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="min-h-dvh kemet-canvas flex flex-col">
      {/* Top Group Header matching PDF Page 15 */}
      <header className="sticky top-0 z-30 bg-[#0B0047] shadow-md">
        <div className="max-w-3xl mx-auto px-4 h-[72px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="w-10 h-10 rounded-full text-[#F5F2EF] hover:bg-[#F5F2EF]/12 inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <BackIcon className="w-5 h-5" />
            </button>
            <Avatar name={group.name} avatar={group.avatar} size="sm" />
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base text-[#F5F2EF] truncate">
                {group.name}
              </h1>
              <p className="text-[11px] text-[#F5F2EF]/60 tabular-nums">
                {group.memberIds.length}{' '}
                {group.memberIds.length === 1 ? t.memberCountSingular : t.membersCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 relative">
            <button
              type="button"
              onClick={onStartVideoCall}
              aria-label={t.videoCallTitle}
              className="w-10 h-10 rounded-full text-[#F5F2EF] hover:bg-[#F5F2EF]/12 inline-flex items-center justify-center cursor-pointer"
            >
              <Video className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Group options"
              className="w-10 h-10 rounded-full text-[#F5F2EF] hover:bg-[#F5F2EF]/12 inline-flex items-center justify-center cursor-pointer"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                <div className="absolute end-0 top-11 z-30 w-48 rounded-2xl bg-[#07002F] border border-[#F5F2EF]/15 shadow-2xl p-1.5 flex flex-col gap-0.5 animate-smke-pop">
                  <button
                    type="button"
                    onClick={() => {
                      onCopyInviteLink(group.inviteLink);
                      setMenuOpen(false);
                    }}
                    className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#F5F2EF] hover:bg-[#F5F2EF]/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.groupInfo}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setMenuOpen(false);
                      await onLeaveGroup();
                    }}
                    className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#FFB5B5] hover:bg-[#C61A1A]/25 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.leaveGroup}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Messages */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 space-y-4 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-sm text-[#F5F2EF]/60">{t.noMessagesYet}</p>
          </div>
        ) : (
          messages.map((msg) => {
            const sender = usersById[msg.senderId] || currentUser;
            const isMine = msg.senderId === currentUser.id;

            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <Avatar name={sender.name} avatar={sender.avatar} size="sm" />
                <div
                  className={`max-w-[78%] rounded-[20px] p-3 shadow-md ${
                    isMine
                      ? 'bg-[#F5F2EF] text-[#0D0052]'
                      : 'bg-[#E6E9F5] text-[#080036]'
                  }`}
                >
                  {!isMine && (
                    <p className="text-[11px] font-bold text-[#14008F] mb-1">
                      {sender.name}
                    </p>
                  )}

                  {msg.mediaKind && (msg.mediaId || msg.mediaUrl) && (
                    <div className="rounded-xl overflow-hidden mb-2 bg-black/10">
                      <MediaAsset
                        kind={msg.mediaKind}
                        mediaId={msg.mediaId}
                        mediaUrl={msg.mediaUrl}
                        alt={msg.text || sender.name}
                        className="w-full max-h-64"
                      />
                    </div>
                  )}

                  {msg.text && (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                  )}

                  <p className="text-[10px] text-[#0D0052]/55 mt-1 text-end tabular-nums">
                    {formatRelativeTime(msg.createdAt, t)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </main>

      {/* Bottom Pill Composer Bar matching PDF Page 15 */}
      <footer className="sticky bottom-0 z-20 px-4 pb-6 pt-2">
        <div className="max-w-3xl mx-auto">
          {sendError && (
            <p role="alert" className="mb-2 text-xs text-[#FFBABA] text-center">
              {sendError}
            </p>
          )}
          {draftMedia && (
            <div className="relative mb-2 w-40 rounded-2xl overflow-hidden bg-black/40 border border-[#F5F2EF]/15">
              {draftMedia.kind === 'video' ? (
                <video src={draftMedia.previewUrl} muted className="w-full h-24 object-cover" />
              ) : (
                <img
                  src={draftMedia.previewUrl}
                  alt="Attachment preview"
                  className="w-full h-24 object-cover"
                />
              )}
              <button
                type="button"
                onClick={clearDraft}
                aria-label={t.removeMedia}
                className="absolute top-1.5 end-1.5 w-6 h-6 rounded-full bg-black/70 text-[#F5F2EF] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="rounded-full kemet-pill-surface p-2 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={`${t.photoLabel}/${t.videoLabel}`}
              className="w-11 h-11 rounded-full bg-[#080036] hover:bg-[#050023] border border-[#F5F2EF]/12 text-[#F5F2EF] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[2.3]" />
            </button>

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.typeMessage}
              className="kemet-input flex-1 min-w-0 h-11 rounded-full px-4 text-sm"
            />

            <button
              type="submit"
              disabled={sending || (!text.trim() && !draftMedia)}
              aria-label="Send"
              className="w-11 h-11 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] inline-flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleFile}
              className="hidden"
            />
          </form>
        </div>
      </footer>
    </div>
  );
};

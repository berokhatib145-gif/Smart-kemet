import React, { useState } from 'react';
import { Check, Copy, Palette, Plus, Video, X } from 'lucide-react';
import { BrandLockup } from './BrandMark';
import { Avatar } from './Avatar';
import { AvatarCustomizer } from './AvatarCustomizer';
import { buildInviteLink } from '../services/config';
import { generateInviteCode } from '../services/backendAdapter';
import type { AvatarConfig, ChatGroup, Language } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface ChatHubViewProps {
  language: Language;
  groups: ChatGroup[];
  layoutGuideEnabled: boolean;
  onJoinGroupByLink: (rawLink: string) => Promise<void>;
  onCreateGroup: (input: {
    name: string;
    inviteCode: string;
    avatar: AvatarConfig;
  }) => Promise<void>;
  onOpenGroup: (groupId: string) => void;
  onCreateCall: () => Promise<void>;
  onJoinCallByLink: (rawLink: string) => Promise<void>;
  onNotify: (message: string) => void;
}

/**
 * Chat Hub matching PDF Pages 9, 10, 12, 13, and 14:
 * - Action pill bar: Video icon | + Create Group | Enter group link | Enter button
 * - Empty state: large crisp SMKE | Smart kemet lockup matching Page 9
 * - Group list cards matching Page 14
 * - Create Group modal (Pages 12 & 13) with Avatar Customizer + invite link Copy
 * - Video Call modal (Page 10) with Create a call & Join by link
 */
export const ChatHubView: React.FC<ChatHubViewProps> = ({
  language,
  groups,
  layoutGuideEnabled,
  onJoinGroupByLink,
  onCreateGroup,
  onOpenGroup,
  onCreateCall,
  onJoinCallByLink,
  onNotify,
}) => {
  const t = TRANSLATIONS[language];

  const [groupLinkInput, setGroupLinkInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  // Video Call modal (PDF Page 10)
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [callLinkInput, setCallLinkInput] = useState('');
  const [callError, setCallError] = useState<string | null>(null);

  // Create Group modal (PDF Pages 12 & 13)
  const [createOpen, setCreateOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newInviteCode, setNewInviteCode] = useState('');
  const [newGroupAvatar, setNewGroupAvatar] = useState<AvatarConfig>({
    color: '#F5F2EF',
    imageUrl: null,
  });
  const [avatarCustomizerOpen, setAvatarCustomizerOpen] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const openCreateModal = () => {
    setNewGroupName('');
    setNewInviteCode(generateInviteCode(10));
    setNewGroupAvatar({ color: '#F5F2EF', imageUrl: null });
    setCopiedInvite(false);
    setCreateError(null);
    setCreateOpen(true);
  };

  const generatedInviteLink = newInviteCode ? buildInviteLink('group', newInviteCode) : '';

  const handleCopyInvite = async () => {
    if (!generatedInviteLink) return;
    try {
      await navigator.clipboard.writeText(generatedInviteLink);
      setCopiedInvite(true);
      onNotify(t.linkCopied);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      onNotify(generatedInviteLink);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    try {
      await onJoinGroupByLink(groupLinkInput);
      setGroupLinkInput('');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GROUP_NOT_FOUND';
      setJoinError(t.errors[code] || t.errors.ERR_GROUP_NOT_FOUND);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newGroupName.trim()) {
      setCreateError(t.errors.ERR_GROUP_NAME_REQUIRED);
      return;
    }
    setCreating(true);
    try {
      await onCreateGroup({
        name: newGroupName,
        inviteCode: newInviteCode,
        avatar: newGroupAvatar,
      });
      setCreateOpen(false);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setCreateError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinCallSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCallError(null);
    if (!callLinkInput.trim()) return;
    try {
      await onJoinCallByLink(callLinkInput);
      setCallModalOpen(false);
      setCallLinkInput('');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_CALL_NOT_FOUND';
      setCallError(t.errors[code] || t.errors.ERR_CALL_NOT_FOUND);
    }
  };

  return (
    <div className="space-y-6 animate-smke-fade-up">
      {/* Top rounded action bar matching PDF Page 9 */}
      <form
        onSubmit={handleJoinSubmit}
        className={`rounded-[30px] kemet-pill-surface p-2.5 flex items-center gap-2 ${
          layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setCallModalOpen(true)}
          aria-label={t.videoCallTitle}
          title={t.videoCallTitle}
          className="w-12 h-12 rounded-full bg-[#0A0042] hover:bg-[#070030] text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Video className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={openCreateModal}
          aria-label={t.createGroupTitle}
          title={t.createGroupTitle}
          className="w-12 h-12 rounded-full bg-[#0A0042] hover:bg-[#070030] text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Plus className="w-6 h-6 stroke-[2.2]" />
        </button>

        <input
          type="text"
          value={groupLinkInput}
          onChange={(e) => {
            setGroupLinkInput(e.target.value);
            if (joinError) setJoinError(null);
          }}
          placeholder={t.enterGroupLink}
          className="kemet-input flex-1 min-w-0 h-12 rounded-full px-4 text-xs sm:text-sm"
        />

        <button
          type="submit"
          className="w-12 h-12 sm:w-auto sm:px-5 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-xs sm:text-sm shrink-0 transition-colors cursor-pointer whitespace-nowrap"
        >
          {t.enterButton}
        </button>
      </form>

      {joinError && (
        <p role="alert" className="text-xs text-[#FFBABA] text-center -mt-3">
          {joinError}
        </p>
      )}

      {/* Groups list (PDF Page 14) or centered SMKE lockup empty state (PDF Page 9) */}
      {groups.length === 0 ? (
        <div className="py-16 sm:py-24 flex flex-col items-center justify-center gap-6 text-center">
          <BrandLockup language={language} size="md" className="opacity-95" />
          <p className="text-sm text-[#F5F2EF]/68 max-w-xs leading-relaxed">
            {t.noGroupsHint}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-6 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{t.createGroupTitle}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => {
            const count = group.memberIds.length;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => onOpenGroup(group.id)}
                className={`w-full rounded-[26px] kemet-card-solid hover:bg-[#14008F] transition-colors p-4 flex items-center justify-between gap-4 text-start cursor-pointer ${
                  layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <h3 className="font-display font-bold text-lg text-[#F5F2EF] truncate">
                    {group.name}
                  </h3>
                  <p className="text-xs text-[#F5F2EF]/62 mt-0.5 tabular-nums">
                    {count} {count === 1 ? t.memberCountSingular : t.membersCount}
                  </p>
                </div>
                <Avatar name={group.name} avatar={group.avatar} size="lg" />
              </button>
            );
          })}
        </div>
      )}

      {/* Video Call Modal matching PDF Page 10 */}
      {callModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t.videoCallTitle}
          onClick={() => setCallModalOpen(false)}
        >
          <form
            onSubmit={handleJoinCallSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-[28px] bg-[#0C004D] shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-5 space-y-4 animate-smke-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-white">
                {t.videoCallTitle}
              </h3>
              <button
                type="button"
                onClick={() => setCallModalOpen(false)}
                aria-label={t.close}
                className="w-9 h-9 rounded-full text-[#F5F2EF]/80 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              value={callLinkInput}
              onChange={(e) => {
                setCallLinkInput(e.target.value);
                if (callError) setCallError(null);
              }}
              placeholder={t.enterCallLink}
              className="kemet-input w-full h-12 rounded-[20px] px-4 text-sm"
            />

            {callError && (
              <p role="alert" className="text-xs text-[#FFBABA] text-center leading-relaxed">
                {callError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  setCallModalOpen(false);
                  await onCreateCall();
                }}
                className="min-h-[44px] px-3 rounded-full bg-[#0D0052] hover:bg-[#070030] text-white font-display font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                {t.createCall}
              </button>
              <button
                type="submit"
                disabled={!callLinkInput.trim()}
                className="min-h-[44px] px-3 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-xs disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                {t.enterButton}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Group Modal matching PDF Pages 12 & 13 */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={t.createGroupTitle}
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[30px] bg-[#0C004D] shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-5 space-y-4 animate-smke-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#F5F2EF]">
                {t.createGroupTitle}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label={t.close}
                className="w-9 h-9 rounded-full text-[#F5F2EF]/80 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Group name + circular customizable avatar */}
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => {
                  setNewGroupName(e.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder={t.groupNamePlaceholder}
                className="kemet-input flex-1 min-w-0 h-12 rounded-2xl px-4 text-sm"
              />
              <div className="relative shrink-0">
                <Avatar
                  name={newGroupName || 'G'}
                  avatar={newGroupAvatar}
                  size="lg"
                  onClick={() => setAvatarCustomizerOpen(true)}
                  ariaLabel={t.avatarCustomizerTitle}
                  className="ring-2 ring-[#F5F2EF]/20"
                />
                <button
                  type="button"
                  onClick={() => setAvatarCustomizerOpen(true)}
                  aria-label={t.avatarCustomizerTitle}
                  className="absolute -bottom-1 -end-1 w-6 h-6 rounded-full bg-[#0D0052] border border-[#F5F2EF] text-[#F5F2EF] inline-flex items-center justify-center cursor-pointer"
                >
                  <Palette className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Invite link + Copy link button matching PDF Page 12 */}
            <div className="flex items-stretch rounded-full overflow-hidden bg-[#F5F2EF] text-[#0D0052] shadow-inner">
              <div
                dir="ltr"
                className="flex-1 min-w-0 px-4 py-3 text-xs font-medium text-[#0D0052]/85 truncate text-start"
              >
                {generatedInviteLink || t.inviteLinkAppearHere}
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-4 bg-[#DCE0F0] hover:bg-[#CFD5EC] text-[#0D0052] font-display font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedInvite ? t.copied : t.copyLink}</span>
              </button>
            </div>

            {createError && (
              <p className="text-xs text-[#FFBABA] text-center">{createError}</p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[48px] rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {creating ? '...' : t.createButton}
            </button>
          </form>
        </div>
      )}

      <AvatarCustomizer
        open={avatarCustomizerOpen}
        language={language}
        name={newGroupName || 'G'}
        value={newGroupAvatar}
        onClose={() => setAvatarCustomizerOpen(false)}
        onApply={(next) => setNewGroupAvatar(next)}
      />
    </div>
  );
};

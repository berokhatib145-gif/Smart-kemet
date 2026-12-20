import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  ShieldCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { SmkeMark } from './BrandMark';
import { Avatar } from './Avatar';
import type { ChatGroup, GroupJoinRequest, GroupMember, Language } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface ChatHubViewProps {
  language: Language;
  officialGroup: ChatGroup | null;
  groupLoaded: boolean;
  myMembership: GroupMember | null;
  myJoinRequest: GroupJoinRequest | null;
  pendingRequestsCount: number;
  layoutGuideEnabled: boolean;
  onInitializeGroup: () => Promise<void>;
  onRequestToJoin: (note: string) => Promise<void>;
  onCancelJoinRequest: () => Promise<void>;
  onOpenGroup: () => void;
  onCreateCall: () => Promise<void>;
  onJoinCallByLink: (rawLink: string) => Promise<void>;
}

/**
 * Community Hub with one single official group (`smart kemet`).
 * No group invite links: every member sees the group and taps "Request to join"
 * so an admin can approve them into the WhatsApp-style room.
 */
export const ChatHubView: React.FC<ChatHubViewProps> = ({
  language,
  officialGroup,
  groupLoaded,
  myMembership,
  myJoinRequest,
  pendingRequestsCount,
  layoutGuideEnabled,
  onInitializeGroup,
  onRequestToJoin,
  onCancelJoinRequest,
  onOpenGroup,
  onCreateCall,
  onJoinCallByLink,
}) => {
  const t = TRANSLATIONS[language];

  const [joinNote, setJoinNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Video Call modal (unique call rooms)
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [callLinkInput, setCallLinkInput] = useState('');
  const [callError, setCallError] = useState<string | null>(null);

  const isMember = Boolean(myMembership);
  const isAdmin = myMembership?.role === 'admin';
  const memberCount = officialGroup?.memberCount ?? 0;

  const handleInit = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await onInitializeGroup();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setActionError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setActionError(null);
    try {
      await onRequestToJoin(joinNote);
      setJoinNote('');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setActionError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await onCancelJoinRequest();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setActionError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setBusy(false);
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
    <div className="space-y-5 animate-smke-fade-up">
      {/* Compact Header Bar */}
      <div
        className={`rounded-[28px] kemet-pill-surface px-4 py-3 flex items-center justify-between gap-3 ${
          layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#0A0042] text-[#E6B84D] inline-flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-lg text-white leading-tight truncate">
              Community Group
            </h1>
            <p className="text-[11px] text-[#F5F2EF]/60 truncate">
              One official group · Admin approved
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCallModalOpen(true)}
          aria-label={t.videoCallTitle}
          title={t.videoCallTitle}
          className="h-11 px-4 rounded-full bg-[#0A0042] hover:bg-[#070030] text-white font-display font-bold text-xs inline-flex items-center gap-2 shrink-0 transition-colors cursor-pointer"
        >
          <Video className="w-4 h-4" />
          <span>Call</span>
        </button>
      </div>

      {/* Single Official Group Card: smart kemet */}
      <section
        className={`rounded-[34px] kemet-card-solid p-6 sm:p-7 space-y-5 ${
          layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
        }`}
      >
        <div className="flex items-center gap-4">
          {officialGroup?.avatar?.imageUrl ? (
            <Avatar name="smart kemet" avatar={officialGroup.avatar} size="xl" />
          ) : (
            <SmkeMark size={64} className="shrink-0" />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display font-bold text-2xl text-white tracking-tight">
                {officialGroup?.name || 'smart kemet'}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6B84D]/18 border border-[#E6B84D]/35 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E6B84D]">
                <ShieldCheck className="w-3 h-3" />
                Official
              </span>
            </div>

            <p className="text-xs text-[#F5F2EF]/68 mt-1.5 leading-relaxed">
              {officialGroup?.description ||
                'Official Smart kemet community for raising archaeological awareness.'}
            </p>

            {officialGroup && (
              <div className="flex items-center gap-3 mt-2.5 text-xs text-[#F5F2EF]/60">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-[#E6B84D]" />
                  {memberCount} {memberCount === 1 ? t.memberCountSingular : t.membersCount}
                </span>
                {officialGroup.onlyAdminsCanSend && (
                  <span className="text-[11px] text-[#E6B84D]/90">
                    Admins only messages
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {actionError && (
          <p
            role="alert"
            className="rounded-2xl bg-[#BA0606]/25 border border-[#FFBABA]/35 px-3.5 py-2.5 text-xs text-[#FFD6D6] text-center"
          >
            {actionError}
          </p>
        )}

        {!groupLoaded ? (
          <div className="h-12 rounded-full bg-white/5 animate-pulse" />
        ) : !officialGroup ? (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-[#F5F2EF]/65 text-center leading-relaxed">
              The official <strong className="text-white">smart kemet</strong> group is ready to
              launch. Start it to become the first group admin and approve join requests.
            </p>
            <button
              type="button"
              onClick={handleInit}
              disabled={busy}
              className="w-full min-h-[50px] rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{busy ? 'Starting...' : 'Start smart kemet group'}</span>
            </button>
          </div>
        ) : isMember ? (
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenGroup}
              className="w-full min-h-[52px] rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Open group chat</span>
              {isAdmin && pendingRequestsCount > 0 && (
                <span className="ms-1 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#BA0606] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                  {pendingRequestsCount}
                </span>
              )}
            </button>
            {isAdmin && (
              <p className="text-[11px] text-[#E6B84D]/85 text-center">
                {pendingRequestsCount > 0
                  ? `${pendingRequestsCount} join request${pendingRequestsCount === 1 ? '' : 's'} waiting for your approval`
                  : 'You are an admin of smart kemet'}
              </p>
            )}
          </div>
        ) : myJoinRequest ? (
          <div className="rounded-3xl bg-[#07002F]/80 border border-[#E6B84D]/25 p-4 text-center space-y-3">
            <div className="inline-flex items-center gap-2 text-[#E6B84D] font-display font-bold text-sm">
              <Clock className="w-4 h-4" />
              <span>Request pending</span>
            </div>
            <p className="text-xs text-[#F5F2EF]/70 leading-relaxed">
              Your request to join <strong className="text-white">smart kemet</strong> was sent.
              You will enter automatically once an admin approves you.
            </p>
            <button
              type="button"
              onClick={handleCancel}
              disabled={busy}
              className="text-xs text-[#FFBABA] hover:underline font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? '...' : 'Cancel request'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleRequest} className="space-y-3 pt-1">
            <input
              type="text"
              value={joinNote}
              onChange={(e) => setJoinNote(e.target.value)}
              maxLength={200}
              placeholder="Optional short note for the admin..."
              className="kemet-input w-full h-12 rounded-2xl px-4 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[50px] rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{busy ? 'Sending...' : 'Request to join'}</span>
            </button>
          </form>
        )}
      </section>

      {/* Video Call Modal */}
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
    </div>
  );
};

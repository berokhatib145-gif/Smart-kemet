import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCheck,
  Crown,
  Info,
  LogOut,
  Mic,
  Pause,
  Pencil,
  Pin,
  PinOff,
  Play,
  Plus,
  Reply,
  Search,
  Send,
  Shield,
  Smile,
  Square,
  Trash2,
  UserMinus,
  Video,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { SmkeMark } from './BrandMark';
import { MediaAsset } from './MediaAsset';
import { resolveCloudMediaUrl, uploadCloudAudio, uploadCloudMedia } from '../services/cloudMedia';
import type {
  ChatGroup,
  ChatMessage,
  GroupJoinRequest,
  GroupMember,
  GroupRole,
  Language,
  MediaKind,
  UserAccount,
} from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏', '🔥'];
const COMPOSER_EMOJIS = ['😊', '😂', '❤️', '👍', '🙏', '🔥', '🎉', '✨', '🏛️', '🇪🇬', '📸', '👏'];
const SENDER_NAME_COLORS = [
  '#0D5C63',
  '#8C2D19',
  '#3A0CA3',
  '#1D4ED8',
  '#7E22CE',
  '#B45309',
  '#047857',
];

function getSenderColor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) | 0;
  }
  return SENDER_NAME_COLORS[Math.abs(hash) % SENDER_NAME_COLORS.length];
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

const VoiceNotePlayer: React.FC<{
  mediaId?: string | null;
  mediaUrl?: string | null;
  durationSec?: number;
  isMine: boolean;
}> = ({ mediaId, mediaUrl, durationSec = 0, isMine }) => {
  const [src, setSrc] = useState<string | null>(mediaUrl || null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDur, setTotalDur] = useState(durationSec);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    if (mediaUrl) {
      setSrc(mediaUrl);
      return;
    }
    if (mediaId) {
      resolveCloudMediaUrl(mediaId).then((url) => {
        if (active && url) setSrc(url);
      });
    }
    return () => {
      active = false;
    };
  }, [mediaId, mediaUrl]);

  const togglePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el || !src) return;
    if (playing) {
      el.pause();
    } else {
      try {
        await el.play();
      } catch {
        // Ignore playback rejection
      }
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex items-center gap-2.5 min-w-[190px] sm:min-w-[220px] py-1"
    >
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setProgress(0);
            setCurrentTime(0);
          }}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setTotalDur(d);
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : totalDur || 1;
            setCurrentTime(el.currentTime);
            setProgress(Math.min(100, (el.currentTime / d) * 100));
          }}
        />
      )}
      <button
        type="button"
        onClick={togglePlay}
        disabled={!src}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-40 ${
          isMine
            ? 'bg-[#0E5E3E] text-white hover:bg-[#0B4A31]'
            : 'bg-[#0E0059] text-white hover:bg-[#1A0875]'
        }`}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ms-0.5" />}
      </button>
      <div className="flex-1 min-w-0 space-y-1">
        <div className="h-1.5 rounded-full bg-black/15 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              isMine ? 'bg-[#0E5E3E]' : 'bg-[#0E0059]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] opacity-70 tabular-nums">
          <span>{playing || currentTime > 0 ? formatDuration(currentTime) : 'Voice note'}</span>
          <span>{formatDuration(totalDur || durationSec)}</span>
        </div>
      </div>
    </div>
  );
};

interface GroupRoomViewProps {
  language: Language;
  group: ChatGroup;
  members: GroupMember[];
  joinRequests: GroupJoinRequest[];
  messages: ChatMessage[];
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  isAdmin: boolean;
  onBack: () => void;
  onStartVideoCall: () => Promise<void>;
  onSendMessage: (input: {
    text: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
    audioDurationSec?: number;
    pollQuestion?: string;
    pollOptions?: string[];
    replyToId?: string | null;
    replyToSender?: string | null;
    replyToText?: string | null;
  }) => Promise<void>;
  onVotePoll?: (messageId: string, optionIndex: number) => Promise<void>;
  onToggleReaction: (messageId: string, emoji: string, currentEmoji?: string) => Promise<void>;
  onEditMessage: (messageId: string, text: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onPinMessage: (msg: ChatMessage | null) => Promise<void>;
  onApproveRequest: (req: GroupJoinRequest) => Promise<void>;
  onRejectRequest: (userId: string) => Promise<void>;
  onUpdateMemberRole: (userId: string, role: GroupRole) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
  onUpdateGroupSettings: (updates: {
    description?: string;
    onlyAdminsCanSend?: boolean;
  }) => Promise<void>;
  onLeaveGroup: () => Promise<void>;
  onOpenMember?: (userId: string) => void;
}

export const GroupRoomView: React.FC<GroupRoomViewProps> = ({
  language,
  group,
  members,
  joinRequests,
  messages,
  currentUser,
  usersById,
  isAdmin,
  onBack,
  onStartVideoCall,
  onSendMessage,
  onVotePoll,
  onToggleReaction,
  onEditMessage,
  onDeleteMessage,
  onPinMessage,
  onApproveRequest,
  onRejectRequest,
  onUpdateMemberRole,
  onRemoveMember,
  onUpdateGroupSettings,
  onLeaveGroup,
  onOpenMember,
}) => {
  const t = TRANSLATIONS[language];
  const isRtl = language === 'ar';

  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [activeActionMsgId, setActiveActionMsgId] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState(group.description || '');
  const [lightboxUrl, setLightboxUrl] = useState<{ kind: MediaKind; mediaId?: string | null; mediaUrl?: string | null } | null>(null);

  // Poll modal state
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);
  const recordCancelledRef = useRef<boolean>(false);

  const [draftMedia, setDraftMedia] = useState<{
    kind: 'image' | 'video';
    file: File;
    previewUrl: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        recordCancelledRef.current = true;
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const adminIdSet = useMemo(
    () => new Set(members.filter((m) => m.role === 'admin').map((m) => m.userId)),
    [members],
  );

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => {
      const sender = (usersById[m.senderId]?.name || '').toLowerCase();
      return m.text.toLowerCase().includes(q) || sender.includes(q);
    });
  }, [messages, searchQuery, usersById]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, searchQuery]);

  const canSend = isAdmin || !group.onlyAdminsCanSend;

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
    if (!canSend) return;

    if (editingMsg) {
      if (!text.trim()) return;
      setSending(true);
      setSendError(null);
      try {
        await onEditMessage(editingMsg.id, text);
        setEditingMsg(null);
        setText('');
      } catch (err) {
        const code = err instanceof Error ? err.message : 'ERR_GENERIC';
        setSendError(t.errors[code] || t.errors.ERR_GENERIC);
      } finally {
        setSending(false);
      }
      return;
    }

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
      const replySender = replyTo
        ? usersById[replyTo.senderId]?.name || 'Member'
        : null;
      await onSendMessage({
        text,
        mediaKind: draftMedia?.kind,
        mediaId,
        mediaUrl,
        replyToId: replyTo?.id || null,
        replyToSender: replySender,
        replyToText: replyTo ? (replyTo.text || replyTo.mediaKind || '') : null,
      });
      setText('');
      setReplyTo(null);
      setEmojiOpen(false);
      clearDraft();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setSendError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setSending(false);
    }
  };

  const scrollToMessage = (messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-[#E6B84D]');
      window.setTimeout(() => el.classList.remove('ring-2', 'ring-[#E6B84D]'), 1400);
    }
  };

  const startEdit = (msg: ChatMessage) => {
    setReplyTo(null);
    setEditingMsg(msg);
    setText(msg.text);
    setActiveActionMsgId(null);
    inputRef.current?.focus();
  };

  const startReply = (msg: ChatMessage) => {
    setEditingMsg(null);
    setReplyTo(msg);
    setActiveActionMsgId(null);
    inputRef.current?.focus();
  };

  const stopRecordingInternal = (cancel: boolean) => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    recordCancelledRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecording(false);
      setRecordingSec(0);
    }
  };

  const startVoiceRecording = async () => {
    if (!canSend || isRecording || sending) return;
    setSendError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setSendError(t.errors.ERR_MIC_UNAVAILABLE || 'Microphone unavailable.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((mime) =>
        MediaRecorder.isTypeSupported(mime),
      );
      const recorder = new MediaRecorder(
        stream,
        preferredMime ? { mimeType: preferredMime, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 },
      );
      recordChunksRef.current = [];
      recordCancelledRef.current = false;
      recordStartMsRef.current = Date.now();
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const cancelled = recordCancelledRef.current;
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000));
        setIsRecording(false);
        setRecordingSec(0);
        if (cancelled || recordChunksRef.current.length === 0) return;

        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordChunksRef.current, { type: mimeType });
        setSending(true);
        try {
          const uploaded = await uploadCloudAudio(blob);
          await onSendMessage({
            text: '',
            mediaKind: 'audio',
            mediaId: uploaded.mediaId,
            mediaUrl: uploaded.mediaUrl,
            audioDurationSec: durationSec,
            replyToId: replyTo?.id || null,
            replyToSender: replyTo ? usersById[replyTo.senderId]?.name || 'Member' : null,
            replyToText: replyTo ? replyTo.text || replyTo.mediaKind || '' : null,
          });
          setReplyTo(null);
        } catch (err) {
          const code = err instanceof Error ? err.message : 'ERR_GENERIC';
          setSendError(t.errors[code] || t.errors.ERR_GENERIC);
        } finally {
          setSending(false);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSec(0);
      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartMsRef.current) / 1000);
        setRecordingSec(elapsed);
        if (elapsed >= 25) {
          stopRecordingInternal(false);
        }
      }, 400);
    } catch {
      setSendError(t.errors.ERR_MIC_UNAVAILABLE || 'Microphone access denied.');
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = pollQuestion.trim();
    const opts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || opts.length < 2) return;
    setSending(true);
    setSendError(null);
    try {
      await onSendMessage({
        text: '',
        pollQuestion: q,
        pollOptions: opts.slice(0, 4),
      });
      setPollQuestion('');
      setPollOptions(['', '']);
      setPollModalOpen(false);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setSendError(t.errors[code] || t.errors.ERR_GENERIC);
    } finally {
      setSending(false);
    }
  };

  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  let lastDayLabel = '';

  return (
    <div className="min-h-dvh kemet-canvas flex flex-col">
      {/* WhatsApp-style Top Header */}
      <header className="sticky top-0 z-30 bg-[#0B0047] shadow-md">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 h-[70px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.back}
              className="w-10 h-10 rounded-full text-[#F5F2EF] hover:bg-[#F5F2EF]/12 inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <BackIcon className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDescDraft(group.description || '');
                setInfoOpen(true);
              }}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-start rounded-2xl py-1 pe-2 hover:bg-white/5 transition-colors cursor-pointer"
            >
              {group.avatar?.imageUrl ? (
                <Avatar name={group.name} avatar={group.avatar} size="sm" />
              ) : (
                <SmkeMark size={38} className="shrink-0" />
              )}
              <div className="min-w-0">
                <h1 className="font-display font-bold text-base text-[#F5F2EF] truncate leading-tight">
                  {group.name}
                </h1>
                <p className="text-[11px] text-[#F5F2EF]/60 truncate tabular-nums">
                  {members.length || group.memberCount}{' '}
                  {(members.length || group.memberCount) === 1
                    ? t.memberCountSingular
                    : t.membersCount}
                  {group.onlyAdminsCanSend ? ' · Admins only' : ''}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchQuery('');
              }}
              aria-label="Search messages"
              className="w-10 h-10 rounded-full text-[#F5F2EF] hover:bg-[#F5F2EF]/12 inline-flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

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
              onClick={() => {
                setDescDraft(group.description || '');
                setInfoOpen(true);
              }}
              aria-label="Group info"
              className="relative w-10 h-10 rounded-full text-[#F5F2EF] hover:bg-[#F5F2EF]/12 inline-flex items-center justify-center cursor-pointer"
            >
              <Info className="w-5 h-5" />
              {isAdmin && joinRequests.length > 0 && (
                <span className="absolute top-1 end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#BA0606] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                  {joinRequests.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Inline Message Search */}
        {searchOpen && (
          <div className="max-w-3xl mx-auto px-4 pb-3">
            <div className="flex items-center gap-2 rounded-full bg-[#07002F] border border-[#F5F2EF]/15 px-4 h-10">
              <Search className="w-4 h-4 text-[#F5F2EF]/50 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages or member names..."
                className="flex-1 bg-transparent text-xs text-white placeholder:text-[#F5F2EF]/45 outline-none"
              />
              {searchQuery && (
                <span className="text-[11px] text-[#E6B84D] tabular-nums">
                  {filteredMessages.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                aria-label="Close search"
                className="text-[#F5F2EF]/60 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* WhatsApp Pinned Message Banner */}
        {group.pinnedMessageId && group.pinnedMessageText && (
          <div className="bg-[#0E0059] border-t border-[#F5F2EF]/10">
            <div className="max-w-3xl mx-auto px-4 py-2 flex items-center gap-2.5">
              <Pin className="w-3.5 h-3.5 text-[#E6B84D] shrink-0" />
              <button
                type="button"
                onClick={() => group.pinnedMessageId && scrollToMessage(group.pinnedMessageId)}
                className="flex-1 min-w-0 text-start cursor-pointer"
              >
                <p className="text-[10px] font-bold text-[#E6B84D] leading-none mb-0.5">
                  Pinned by admin · {group.pinnedMessageSender}
                </p>
                <p className="text-xs text-[#F5F2EF]/90 truncate">
                  {group.pinnedMessageText}
                </p>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onPinMessage(null)}
                  aria-label="Unpin message"
                  className="w-7 h-7 rounded-full text-[#F5F2EF]/60 hover:text-white hover:bg-white/10 inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <PinOff className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Scrollable Chat Messages */}
      <main
        className="flex-1 w-full max-w-3xl mx-auto px-3 sm:px-4 py-5 space-y-3 overflow-y-auto"
        onClick={() => {
          if (activeActionMsgId) setActiveActionMsgId(null);
        }}
      >
        {filteredMessages.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-sm text-[#F5F2EF]/60">
              {searchQuery ? 'No matching messages found.' : t.noMessagesYet}
            </p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const sender = usersById[msg.senderId] || currentUser;
            const isMine = msg.senderId === currentUser.id;
            const senderIsAdmin = adminIdSet.has(msg.senderId);
            const dayLabel = formatDayLabel(msg.createdAt);
            const showDayDivider = dayLabel !== lastDayLabel;
            lastDayLabel = dayLabel;

            const reactions = msg.reactions || {};
            const myReaction = reactions[currentUser.id];
            const reactionSummary = Object.values(reactions).reduce<Record<string, number>>(
              (acc, emoji) => {
                acc[emoji] = (acc[emoji] || 0) + 1;
                return acc;
              },
              {},
            );
            const isPinned = group.pinnedMessageId === msg.id;
            const actionsOpen = activeActionMsgId === msg.id;

            return (
              <React.Fragment key={msg.id}>
                {showDayDivider && (
                  <div className="flex justify-center py-2">
                    <span className="rounded-full bg-[#07002F]/85 border border-[#F5F2EF]/12 px-3.5 py-1 text-[11px] font-medium text-[#F5F2EF]/75 shadow-sm">
                      {dayLabel}
                    </span>
                  </div>
                )}

                <div
                  id={`msg-${msg.id}`}
                  className={`relative flex items-end gap-2 transition-all rounded-2xl ${
                    isMine ? 'flex-row-reverse' : 'flex-row'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenMember?.(sender.id);
                    }}
                    className="shrink-0 cursor-pointer"
                    aria-label={`View ${sender.name}'s profile`}
                  >
                    <Avatar name={sender.name} avatar={sender.avatar} size="sm" />
                  </button>

                  <div className={`max-w-[80%] sm:max-w-[72%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                    {/* Floating WhatsApp action & reaction bar */}
                    {actionsOpen && (
                      <div className="mb-1.5 rounded-full bg-[#07002F] border border-[#F5F2EF]/15 shadow-2xl px-2 py-1 flex items-center gap-0.5 flex-wrap animate-smke-pop z-20">
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={async () => {
                              setActiveActionMsgId(null);
                              await onToggleReaction(msg.id, emoji, myReaction);
                            }}
                            className={`w-7 h-7 rounded-full text-sm inline-flex items-center justify-center hover:bg-white/15 cursor-pointer ${
                              myReaction === emoji ? 'bg-white/20 ring-1 ring-[#E6B84D]' : ''
                            }`}
                          >
                            {emoji}
                          </button>
                        ))}
                        <span className="w-px h-4 bg-white/15 mx-1" />
                        <button
                          type="button"
                          title="Reply"
                          onClick={() => startReply(msg)}
                          className="w-7 h-7 rounded-full text-[#F5F2EF] hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            title={isPinned ? 'Unpin' : 'Pin'}
                            onClick={async () => {
                              setActiveActionMsgId(null);
                              await onPinMessage(isPinned ? null : msg);
                            }}
                            className="w-7 h-7 rounded-full text-[#E6B84D] hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                          >
                            {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        {isMine && msg.text && (
                          <button
                            type="button"
                            title="Edit"
                            onClick={() => startEdit(msg)}
                            className="w-7 h-7 rounded-full text-[#F5F2EF] hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(isMine || isAdmin) && (
                          <button
                            type="button"
                            title="Delete"
                            onClick={async () => {
                              setActiveActionMsgId(null);
                              await onDeleteMessage(msg.id);
                            }}
                            className="w-7 h-7 rounded-full text-[#FFBABA] hover:bg-[#BA0606]/35 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Message Bubble */}
                    <button
                      type="button"
                      onClick={() => setActiveActionMsgId((prev) => (prev === msg.id ? null : msg.id))}
                      className={`text-start rounded-[18px] px-3.5 py-2.5 shadow-md transition-transform active:scale-[0.99] cursor-pointer ${
                        isMine
                          ? 'bg-[#DCF8E6] text-[#0A1E14] rounded-ee-sm'
                          : 'bg-[#F5F2EF] text-[#080036] rounded-es-sm'
                      }`}
                    >
                      {!isMine && (
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMember?.(sender.id);
                            }}
                            className="text-[11px] font-bold hover:underline cursor-pointer"
                            style={{ color: getSenderColor(msg.senderId) }}
                          >
                            {sender.name}
                          </span>
                          {senderIsAdmin && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#0E0059]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#0E0059]">
                              Admin
                            </span>
                          )}
                        </div>
                      )}

                      {msg.replyToId && (msg.replyToText || msg.replyToSender) && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (msg.replyToId) scrollToMessage(msg.replyToId);
                          }}
                          className="mb-2 rounded-lg bg-black/8 border-s-[3px] border-[#0E0059] px-2.5 py-1.5 text-[11px] max-w-full cursor-pointer"
                        >
                          <p className="font-bold text-[#0E0059] truncate">
                            {msg.replyToSender || 'Member'}
                          </p>
                          <p className="opacity-75 truncate">{msg.replyToText}</p>
                        </div>
                      )}

                      {msg.mediaKind === 'audio' && (msg.mediaId || msg.mediaUrl) && (
                        <VoiceNotePlayer
                          mediaId={msg.mediaId}
                          mediaUrl={msg.mediaUrl}
                          durationSec={msg.audioDurationSec}
                          isMine={isMine}
                        />
                      )}

                      {msg.mediaKind && msg.mediaKind !== 'audio' && (msg.mediaId || msg.mediaUrl) && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxUrl({
                              kind: msg.mediaKind!,
                              mediaId: msg.mediaId,
                              mediaUrl: msg.mediaUrl,
                            });
                          }}
                          className="rounded-xl overflow-hidden mb-2 bg-black/10 cursor-zoom-in"
                        >
                          <MediaAsset
                            kind={msg.mediaKind}
                            mediaId={msg.mediaId}
                            mediaUrl={msg.mediaUrl}
                            alt={msg.text || sender.name}
                            className="w-full max-h-64"
                          />
                        </div>
                      )}

                      {msg.pollQuestion && msg.pollOptions && msg.pollOptions.length >= 2 && (() => {
                        const votes = msg.pollVotes || {};
                        const totalVotes = Object.keys(votes).length;
                        const myVote = votes[currentUser.id];
                        return (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="min-w-[220px] sm:min-w-[260px] space-y-2 py-0.5"
                          >
                            <div className="flex items-start gap-1.5">
                              <BarChart3 className="w-4 h-4 text-[#0E0059] shrink-0 mt-0.5" />
                              <p className="text-sm font-bold leading-snug text-[#080036]">
                                {msg.pollQuestion}
                              </p>
                            </div>
                            <div className="space-y-1.5">
                              {msg.pollOptions.map((opt, idx) => {
                                const count = Object.values(votes).filter((v) => v === idx).length;
                                const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                                const selected = myVote === idx;
                                return (
                                  <div
                                    key={`${msg.id}-opt-${idx}`}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => onVotePoll?.(msg.id, idx)}
                                    onKeyDown={(ev) => {
                                      if (ev.key === 'Enter' || ev.key === ' ') {
                                        ev.preventDefault();
                                        onVotePoll?.(msg.id, idx);
                                      }
                                    }}
                                    className={`relative rounded-xl overflow-hidden border px-3 py-2 cursor-pointer transition-colors ${
                                      selected
                                        ? 'border-[#0E0059] bg-[#0E0059]/10'
                                        : 'border-black/15 bg-black/5 hover:bg-black/10'
                                    }`}
                                  >
                                    <div
                                      className={`absolute inset-y-0 start-0 transition-all ${
                                        selected ? 'bg-[#0E0059]/22' : 'bg-[#0E0059]/10'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                    <div className="relative flex items-center justify-between gap-2 text-xs font-medium">
                                      <span className="flex items-center gap-1.5">
                                        {selected && <Check className="w-3.5 h-3.5 text-[#0E0059] shrink-0" />}
                                        <span>{opt}</span>
                                      </span>
                                      <span className="tabular-nums text-[11px] opacity-75 shrink-0">
                                        {count} ({pct}%)
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            <p className="text-[10px] opacity-60 tabular-nums">
                              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                            </p>
                          </div>
                        );
                      })()}

                      {msg.text && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-1 mt-1 text-[10px] opacity-60 tabular-nums">
                        {isPinned && <Pin className="w-2.5 h-2.5" />}
                        {msg.edited && <span>edited</span>}
                        <span>{formatMessageTime(msg.createdAt)}</span>
                        {isMine && <CheckCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />}
                      </div>
                    </button>

                    {/* Reactions Row */}
                    {Object.keys(reactionSummary).length > 0 && (
                      <div className="flex items-center gap-1 mt-1 px-1 flex-wrap">
                        {Object.entries(reactionSummary).map(([emoji, count]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onToggleReaction(msg.id, emoji, myReaction)}
                            className={`rounded-full px-2 py-0.5 text-[11px] inline-flex items-center gap-1 shadow-sm border cursor-pointer ${
                              myReaction === emoji
                                ? 'bg-[#0E0059] border-[#E6B84D]/70 text-white'
                                : 'bg-[#07002F]/90 border-white/15 text-[#F5F2EF]'
                            }`}
                          >
                            <span>{emoji}</span>
                            {count > 1 && <span className="tabular-nums font-semibold">{count}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={endRef} />
      </main>

      {/* Bottom Composer Bar */}
      <footer className="sticky bottom-0 z-20 px-3 sm:px-4 pb-5 pt-2 bg-gradient-to-t from-[#050023] via-[#050023]/90 to-transparent">
        <div className="max-w-3xl mx-auto">
          {!canSend ? (
            <div className="rounded-full bg-[#0C004D] border border-[#F5F2EF]/15 px-5 py-3.5 text-center text-xs text-[#F5F2EF]/75 flex items-center justify-center gap-2">
              <Shield className="w-4 h-4 text-[#E6B84D]" />
              <span>Only admins can send messages in this group.</span>
            </div>
          ) : (
            <>
              {sendError && (
                <p role="alert" className="mb-2 text-xs text-[#FFBABA] text-center">
                  {sendError}
                </p>
              )}

              {(replyTo || editingMsg) && (
                <div className="mb-2 rounded-2xl bg-[#0C004D] border border-[#E6B84D]/35 px-3.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0 border-s-2 border-[#E6B84D] ps-2.5">
                    <p className="text-[10px] font-bold text-[#E6B84D]">
                      {editingMsg
                        ? 'Editing message'
                        : `Replying to ${usersById[replyTo!.senderId]?.name || 'Member'}`}
                    </p>
                    <p className="text-xs text-[#F5F2EF]/80 truncate">
                      {editingMsg ? editingMsg.text : replyTo!.text || replyTo!.mediaKind}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo(null);
                      setEditingMsg(null);
                      if (editingMsg) setText('');
                    }}
                    aria-label={t.cancel}
                    className="w-7 h-7 rounded-full text-[#F5F2EF]/70 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {emojiOpen && (
                <div className="mb-2 rounded-2xl bg-[#0C004D] border border-[#F5F2EF]/15 p-2 flex items-center justify-between flex-wrap gap-1">
                  {COMPOSER_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setText((prev) => `${prev}${em}`)}
                      className="w-9 h-9 rounded-xl hover:bg-white/10 text-lg inline-flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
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

              {isRecording ? (
                <div className="rounded-full kemet-pill-surface p-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => stopRecordingInternal(true)}
                    aria-label="Cancel recording"
                    className="w-11 h-11 rounded-full bg-[#BA0606]/30 hover:bg-[#BA0606]/50 text-[#FFD6D6] inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] animate-pulse" />
                    <span className="tabular-nums">{formatDuration(recordingSec)} / 0:25</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => stopRecordingInternal(false)}
                    aria-label="Stop and send voice note"
                    className="w-11 h-11 rounded-full bg-[#E6B84D] hover:bg-[#f0c560] text-[#0D0052] inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSend}
                  className="rounded-full kemet-pill-surface p-2 flex items-center gap-1.5 sm:gap-2"
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={`${t.photoLabel}/${t.videoLabel}`}
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#080036] hover:bg-[#050023] border border-[#F5F2EF]/12 text-[#F5F2EF] inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Plus className="w-5 h-5 stroke-[2.3]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPollModalOpen(true)}
                    aria-label="Create poll"
                    title="Create poll"
                    className="w-9 h-9 rounded-full text-[#F5F2EF]/75 hover:text-[#E6B84D] hover:bg-white/10 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <BarChart3 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setEmojiOpen((v) => !v)}
                    aria-label="Emoji"
                    className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                      emojiOpen ? 'bg-white/20 text-[#E6B84D]' : 'text-[#F5F2EF]/75 hover:bg-white/10'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  <input
                    ref={inputRef}
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={editingMsg ? 'Edit message...' : t.typeMessage}
                    className="kemet-input flex-1 min-w-0 h-11 rounded-full px-4 text-sm"
                  />

                  {editingMsg || text.trim() || draftMedia ? (
                    <button
                      type="submit"
                      disabled={sending}
                      aria-label="Send"
                      className="w-11 h-11 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] inline-flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer"
                    >
                      {editingMsg ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={startVoiceRecording}
                      aria-label="Record voice note"
                      title="Record voice note (max 25s)"
                      className="w-11 h-11 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] inline-flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer"
                    >
                      <Mic className="w-5 h-5" />
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleFile}
                    className="hidden"
                  />
                </form>
              )}
            </>
          )}
        </div>
      </footer>

      {/* WhatsApp-style Group Info & Admin Panel Modal */}
      {infoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Group info"
          onClick={() => setInfoOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] bg-[#0C004D] shadow-[0_20px_50px_rgba(0,0,0,0.75)] p-5 space-y-5 animate-smke-pop"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-white">Group Info</h2>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label={t.close}
                className="w-9 h-9 rounded-full text-[#F5F2EF]/80 hover:text-white hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Group Identity */}
            <div className="flex flex-col items-center text-center gap-2">
              {group.avatar?.imageUrl ? (
                <Avatar name={group.name} avatar={group.avatar} size="xl" />
              ) : (
                <SmkeMark size={72} />
              )}
              <h3 className="font-display font-bold text-xl text-white">{group.name}</h3>
              <p className="text-xs text-[#F5F2EF]/60 tabular-nums">
                {members.length || group.memberCount}{' '}
                {(members.length || group.memberCount) === 1 ? 'member' : 'members'}
              </p>

              {editingDesc ? (
                <div className="w-full space-y-2 mt-1">
                  <textarea
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    rows={2}
                    maxLength={300}
                    className="kemet-input w-full rounded-2xl p-3 text-xs resize-none"
                  />
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingDesc(false)}
                      className="px-4 py-1.5 rounded-full text-xs text-[#F5F2EF]/75 hover:bg-white/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onUpdateGroupSettings({ description: descDraft });
                        setEditingDesc(false);
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#F5F2EF] text-[#0D0052] font-bold text-xs cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 max-w-xs">
                  <p className="text-xs text-[#F5F2EF]/75 leading-relaxed">
                    {group.description || 'Official Smart kemet community group.'}
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setEditingDesc(true)}
                      aria-label="Edit description"
                      className="w-6 h-6 rounded-full text-[#E6B84D] hover:bg-white/10 inline-flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Admin Settings Toggle */}
            {isAdmin && (
              <div className="rounded-2xl bg-[#07002F] border border-[#F5F2EF]/10 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Only admins can send</p>
                  <p className="text-[11px] text-[#F5F2EF]/55">
                    Turn on for announcement-only mode
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(group.onlyAdminsCanSend)}
                  onClick={() =>
                    onUpdateGroupSettings({ onlyAdminsCanSend: !group.onlyAdminsCanSend })
                  }
                  className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                    group.onlyAdminsCanSend ? 'bg-[#E6B84D]' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                      group.onlyAdminsCanSend ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Admin Join Requests Queue */}
            {isAdmin && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-display font-bold text-sm text-[#E6B84D]">
                    Join Requests ({joinRequests.length})
                  </h4>
                </div>
                {joinRequests.length === 0 ? (
                  <p className="text-xs text-[#F5F2EF]/50 py-2">
                    No pending requests right now.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {joinRequests.map((req) => (
                      <div
                        key={req.userId}
                        className="rounded-2xl bg-[#07002F] border border-[#E6B84D]/25 p-3 flex items-center gap-3"
                      >
                        <Avatar name={req.name} avatar={req.avatar} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{req.name}</p>
                          {req.note && (
                            <p className="text-[11px] text-[#F5F2EF]/65 truncate">{req.note}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onApproveRequest(req)}
                            aria-label="Approve"
                            className="w-8 h-8 rounded-full bg-[#15803D] hover:bg-[#16A34A] text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRejectRequest(req.userId)}
                            aria-label="Reject"
                            className="w-8 h-8 rounded-full bg-[#BA0606] hover:bg-[#DC2626] text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Members List */}
            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-sm text-white">
                Members ({members.length})
              </h4>
              <div className="space-y-2 max-h-60 overflow-y-auto pe-1">
                {members.map((m) => {
                  const isMe = m.userId === currentUser.id;
                  return (
                    <div
                      key={m.userId}
                      className="rounded-2xl bg-[#07002F]/80 px-3 py-2.5 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setInfoOpen(false);
                          onOpenMember?.(m.userId);
                        }}
                        className="flex items-center gap-3 flex-1 min-w-0 text-start cursor-pointer"
                      >
                        <Avatar name={m.name} avatar={m.avatar} size="sm" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-white truncate hover:underline">
                              {m.name} {isMe ? '(You)' : ''}
                            </p>
                            {m.role === 'admin' && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E6B84D]/20 text-[#E6B84D] px-2 py-0.5 text-[10px] font-bold">
                                <Crown className="w-2.5 h-2.5" />
                                Admin
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                      {isAdmin && !isMe && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title={m.role === 'admin' ? 'Dismiss admin' : 'Make admin'}
                            onClick={() =>
                              onUpdateMemberRole(m.userId, m.role === 'admin' ? 'member' : 'admin')
                            }
                            className="w-8 h-8 rounded-full text-[#E6B84D] hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Crown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Remove member"
                            onClick={() => onRemoveMember(m.userId)}
                            className="w-8 h-8 rounded-full text-[#FFBABA] hover:bg-[#BA0606]/30 inline-flex items-center justify-center cursor-pointer"
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Leave Group */}
            <button
              type="button"
              onClick={async () => {
                setInfoOpen(false);
                await onLeaveGroup();
              }}
              className="w-full min-h-[46px] rounded-full bg-[#BA0606]/25 hover:bg-[#BA0606]/40 border border-[#FFBABA]/25 text-[#FFD6D6] font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.leaveGroup}</span>
            </button>
          </div>
        </div>
      )}

      {/* Poll Creator Modal */}
      {pollModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Create poll"
          onClick={() => setPollModalOpen(false)}
        >
          <form
            onSubmit={handleCreatePoll}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] bg-[#0C004D] border border-[#F5F2EF]/15 shadow-2xl p-5 space-y-4 animate-smke-pop"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-[#E6B84D]" />
                <span>Create Poll</span>
              </h2>
              <button
                type="button"
                onClick={() => setPollModalOpen(false)}
                aria-label={t.close}
                className="w-8 h-8 rounded-full text-[#F5F2EF]/75 hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                maxLength={200}
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask the group a question..."
                className="kemet-input w-full h-11 rounded-2xl px-4 text-sm"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value;
                        setPollOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="kemet-input flex-1 h-10 rounded-full px-4 text-xs"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                        aria-label="Remove option"
                        className="w-8 h-8 rounded-full text-[#FFBABA] hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions([...pollOptions, ''])}
                    className="text-xs font-semibold text-[#E6B84D] hover:underline px-2 cursor-pointer"
                  >
                    + Add option
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPollModalOpen(false)}
                className="px-4 py-2 rounded-full text-xs text-[#F5F2EF]/75 hover:bg-white/10 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={sending || !pollQuestion.trim() || pollOptions.filter((o) => o.trim()).length < 2}
                className="px-5 py-2 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-xs disabled:opacity-45 cursor-pointer"
              >
                Send Poll
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Media Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label={t.close}
            className="absolute top-5 end-5 w-10 h-10 rounded-full bg-white/15 text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-3xl max-h-[85dvh] w-full" onClick={(e) => e.stopPropagation()}>
            <MediaAsset
              kind={lightboxUrl.kind}
              mediaId={lightboxUrl.mediaId}
              mediaUrl={lightboxUrl.mediaUrl}
              alt="Group media"
              className="w-full max-h-[85dvh] rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};

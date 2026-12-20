import React, { useRef, useState } from 'react';
import { Camera, Clapperboard, Link2, Send, X } from 'lucide-react';
import { Avatar } from './Avatar';
import { uploadCloudMedia } from '../services/cloudMedia';
import { isValidMediaUrl } from '../services/mediaStore';
import {
  POST_CATEGORIES,
  type Language,
  type MediaKind,
  type PostCategory,
  type UserAccount,
} from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface PostComposerProps {
  language: Language;
  user: UserAccount;
  layoutGuideEnabled?: boolean;
  onPublish: (input: {
    text: string;
    category?: PostCategory | '';
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => Promise<void>;
}

/**
 * Exact composer bar matching PDF Pages 6 & 8:
 * [Video/Reel] [Camera/Photo] [Share your thoughts pill input] [Circular user avatar]
 * with optional archaeological category chips underneath.
 */
export const PostComposer: React.FC<PostComposerProps> = ({
  language,
  user,
  layoutGuideEnabled = false,
  onPublish,
}) => {
  const t = TRANSLATIONS[language];
  const [text, setText] = useState('');
  const [category, setCategory] = useState<PostCategory | ''>('');
  const [draftFile, setDraftFile] = useState<{
    kind: 'image' | 'video';
    file: File;
    previewUrl: string;
  } | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlKind, setUrlKind] = useState<'image' | 'video'>('image');
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const clearDraftMedia = () => {
    if (draftFile) URL.revokeObjectURL(draftFile.previewUrl);
    setDraftFile(null);
  };

  const handleFileSelected = (kind: 'image' | 'video') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    clearDraftMedia();
    setShowUrlInput(false);
    setUrlInput('');
    setDraftFile({
      kind,
      file,
      previewUrl: URL.createObjectURL(file),
    });
    setErrorKey(null);
  };

  const canSubmit = Boolean(text.trim() || draftFile || urlInput.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey(null);

    if (!text.trim() && !draftFile && !urlInput.trim()) {
      setErrorKey('ERR_EMPTY_POST');
      return;
    }

    let mediaKind: MediaKind | undefined;
    let mediaId: string | null = null;
    let mediaUrl: string | null = null;

    if (urlInput.trim()) {
      if (!isValidMediaUrl(urlInput)) {
        setErrorKey('ERR_INVALID_URL');
        return;
      }
      mediaKind = urlKind;
      mediaUrl = urlInput.trim();
    }

    setPublishing(true);
    try {
      if (draftFile) {
        mediaKind = draftFile.kind;
        const uploaded = await uploadCloudMedia(draftFile.file, draftFile.kind, 'post');
        mediaId = uploaded.mediaId;
        mediaUrl = uploaded.mediaUrl;
      }
      await onPublish({ text, category, mediaKind, mediaId, mediaUrl });
      setText('');
      setCategory('');
      clearDraftMedia();
      setUrlInput('');
      setShowUrlInput(false);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setErrorKey(t.errors[code] ? code : 'ERR_GENERIC');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-[34px] kemet-pill-surface p-2.5 sm:p-3 transition-all ${
        layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
      }`}
    >
      {/* Exact PDF Page 6 & 8 pill bar order: Reel | Camera | Input | Avatar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => videoInputRef.current?.click()}
          aria-label={t.videoLabel}
          title={t.videoLabel}
          className="w-11 h-11 rounded-full bg-[#0A0042] hover:bg-[#070030] text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Clapperboard className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => photoInputRef.current?.click()}
          aria-label={t.photoLabel}
          title={t.photoLabel}
          className="w-11 h-11 rounded-full bg-[#0A0042] hover:bg-[#070030] text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Camera className="w-5 h-5" />
        </button>

        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (errorKey) setErrorKey(null);
            }}
            placeholder={t.shareThoughts}
            className="kemet-input w-full h-11 rounded-full ps-4 pe-9 text-sm"
          />
          <button
            type="button"
            onClick={() => {
              setShowUrlInput((v) => !v);
              if (!showUrlInput) clearDraftMedia();
            }}
            aria-label={t.addMediaUrl}
            title={t.addMediaUrl}
            className="absolute top-1/2 -translate-y-1/2 end-2 w-7 h-7 rounded-full text-[#F5F2EF]/45 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {canSubmit ? (
          <button
            type="submit"
            disabled={publishing}
            aria-label={t.postAction}
            className="h-11 px-4 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{publishing ? '...' : t.postAction}</span>
          </button>
        ) : (
          <Avatar name={user.name} avatar={user.avatar} size="md" />
        )}
      </div>

      {/* Optional category chips shown while composing */}
      {(canSubmit || category) && (
        <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 px-1">
          {POST_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(active ? '' : cat.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E6B84D] text-[#0D0052] font-semibold'
                    : 'bg-[#0A0042]/80 text-[#F5F2EF]/75 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Hidden real file inputs */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected('image')}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={handleFileSelected('video')}
        className="hidden"
      />

      {/* Preview attached photo/video file */}
      {draftFile && (
        <div className="relative mt-3 rounded-2xl overflow-hidden bg-black/40 max-h-72">
          {draftFile.kind === 'video' ? (
            <video
              src={draftFile.previewUrl}
              controls
              playsInline
              className="w-full max-h-72 object-cover"
            />
          ) : (
            <img
              src={draftFile.previewUrl}
              alt="Upload preview"
              className="w-full max-h-72 object-cover"
            />
          )}
          <button
            type="button"
            onClick={clearDraftMedia}
            aria-label={t.removeMedia}
            className="absolute top-2.5 end-2.5 w-8 h-8 rounded-full bg-black/70 text-[#F5F2EF] inline-flex items-center justify-center hover:bg-black cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorKey && (
        <p className="mt-2 px-3 text-[11px] text-[#FFBABA]">{t.errors[errorKey]}</p>
      )}

      {showUrlInput && (
        <div className="mt-2 flex flex-wrap sm:flex-nowrap items-center gap-2">
          <input
            type="url"
            dir="ltr"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (errorKey) setErrorKey(null);
            }}
            placeholder={t.mediaUrlPlaceholder}
            className="kemet-input flex-1 min-w-[180px] h-9 rounded-full px-3.5 text-xs text-start"
          />
          <div className="flex items-center gap-1 bg-[#0A0042] p-0.5 rounded-full">
            <button
              type="button"
              onClick={() => setUrlKind('image')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                urlKind === 'image' ? 'bg-[#F5F2EF] text-[#0D0052]' : 'text-[#F5F2EF]/75'
              }`}
            >
              {t.photoLabel}
            </button>
            <button
              type="button"
              onClick={() => setUrlKind('video')}
              className={`px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                urlKind === 'video' ? 'bg-[#F5F2EF] text-[#0D0052]' : 'text-[#F5F2EF]/75'
              }`}
            >
              {t.videoLabel}
            </button>
          </div>
        </div>
      )}
    </form>
  );
};

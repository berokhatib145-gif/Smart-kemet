import React, { useEffect, useRef, useState } from 'react';
import { Film, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { Avatar } from './Avatar';
import { MediaAsset } from './MediaAsset';
import { AVATAR_COLOR_SWATCHES, getContrastTextColor } from '../services/config';
import { uploadCloudMedia } from '../services/cloudMedia';
import type { Language, MediaKind, Story, UserAccount } from '../services/types';
import { TRANSLATIONS, formatRelativeTime } from '../i18n/translations';

interface StoriesRowProps {
  language: Language;
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  stories: Story[];
  layoutGuideEnabled: boolean;
  onCreateStory: (input: {
    text: string;
    backgroundColor: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => Promise<void>;
  onMarkViewed: (storyId: string) => void;
  onDeleteStory: (storyId: string) => Promise<void>;
}

/**
 * Horizontal Stories row matching PDF Page 6 proportions:
 * Split "+ Add Story" card (off-white top / dark burgundy bottom / centered white +)
 * followed strictly by stories published by real users.
 */
export const StoriesRow: React.FC<StoriesRowProps> = ({
  language,
  currentUser,
  usersById,
  stories,
  layoutGuideEnabled,
  onCreateStory,
  onMarkViewed,
  onDeleteStory,
}) => {
  const t = TRANSLATIONS[language];
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeStory, setActiveStory] = useState<Story | null>(null);

  // Composer draft
  const [storyText, setStoryText] = useState('');
  const [bgColor, setBgColor] = useState('#14008F');
  const [draftMedia, setDraftMedia] = useState<{
    kind: 'image' | 'video';
    file: File;
    previewUrl: string;
  } | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activeStory) return;
    if (!stories.some((s) => s.id === activeStory.id)) {
      setActiveStory(null);
      return;
    }
    onMarkViewed(activeStory.id);
    const timer = window.setTimeout(() => {
      const idx = stories.findIndex((s) => s.id === activeStory.id);
      if (idx !== -1 && idx + 1 < stories.length) {
        setActiveStory(stories[idx + 1]);
      } else {
        setActiveStory(null);
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [activeStory, stories, onMarkViewed]);

  const resetComposer = () => {
    if (draftMedia) URL.revokeObjectURL(draftMedia.previewUrl);
    setDraftMedia(null);
    setStoryText('');
    setBgColor('#14008F');
    setErrorKey(null);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) return;
    if (draftMedia) URL.revokeObjectURL(draftMedia.previewUrl);
    setDraftMedia({
      kind: isVideo ? 'video' : 'image',
      file,
      previewUrl: URL.createObjectURL(file),
    });
    setErrorKey(null);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyText.trim() && !draftMedia) {
      setErrorKey('ERR_EMPTY_STORY');
      return;
    }
    setPublishing(true);
    setErrorKey(null);
    try {
      let mediaId: string | null = null;
      let mediaUrl: string | null = null;
      if (draftMedia) {
        const uploaded = await uploadCloudMedia(draftMedia.file, draftMedia.kind, 'story');
        mediaId = uploaded.mediaId;
        mediaUrl = uploaded.mediaUrl;
      }
      await onCreateStory({
        text: storyText,
        backgroundColor: bgColor,
        mediaKind: draftMedia?.kind,
        mediaId,
        mediaUrl,
      });
      resetComposer();
      setComposerOpen(false);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_GENERIC';
      setErrorKey(t.errors[code] ? code : 'ERR_GENERIC');
    } finally {
      setPublishing(false);
    }
  };

  const activeAuthor = activeStory ? usersById[activeStory.authorId] : null;

  return (
    <section aria-label={t.storiesLabel} className="w-full">
      <div
        className={`flex items-stretch gap-3 overflow-x-auto kemet-hide-scrollbar pb-1 ${
          layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60 p-1 rounded-2xl' : ''
        }`}
      >
        {/* "+ Add Story" split card matching PDF Page 6 identically */}
        <button
          type="button"
          onClick={() => {
            resetComposer();
            setComposerOpen(true);
          }}
          className="relative w-[114px] h-[180px] rounded-[20px] overflow-hidden shrink-0 shadow-[0_10px_22px_-10px_rgba(0,0,0,0.55)] flex flex-col cursor-pointer group hover:-translate-y-0.5 transition-transform"
          aria-label={t.addStory}
        >
          <div className="flex-[58] bg-[#F5F2EF]" />
          <div className="flex-[42] bg-[#0B0047] flex items-end justify-center pb-3 px-2">
            <span className="text-[11px] font-medium text-[#F5F2EF]/90 text-center leading-tight">
              {t.addStory}
            </span>
          </div>
          <span className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#F5F2EF] text-[#0D0052] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
            <Plus className="w-6 h-6 stroke-[2.2]" />
          </span>
        </button>

        {/* Clean PDF-toned empty state when zero stories are published */}
        {stories.length === 0 ? (
          <div className="flex-1 min-w-[190px] h-[180px] rounded-[20px] kemet-card-solid px-5 flex flex-col items-center justify-center text-center gap-2">
            <p className="text-xs text-[#F5F2EF]/72 leading-relaxed max-w-[200px]">
              {t.noStoriesHint}
            </p>
            <button
              type="button"
              onClick={() => {
                resetComposer();
                setComposerOpen(true);
              }}
              className="text-xs font-semibold text-[#E6B84D] hover:underline cursor-pointer"
            >
              {t.addStory}
            </button>
          </div>
        ) : (
          stories.map((story) => {
            const author = usersById[story.authorId];
            if (!author) return null;
            const isViewed = story.viewedBy.includes(currentUser.id);
            const hasMedia = Boolean(story.mediaId || story.mediaUrl);
            const textColor = hasMedia ? '#F5F2EF' : getContrastTextColor(story.backgroundColor);

            return (
              <button
                key={story.id}
                type="button"
                onClick={() => setActiveStory(story)}
                style={{ backgroundColor: story.backgroundColor || '#F5F2EF' }}
                className="relative w-[108px] h-[168px] rounded-[20px] overflow-hidden shrink-0 shadow-lg text-start cursor-pointer group hover:-translate-y-0.5 transition-transform"
              >
                {hasMedia && story.mediaKind && (
                  <>
                    <MediaAsset
                      kind={story.mediaKind}
                      mediaId={story.mediaId}
                      mediaUrl={story.mediaUrl}
                      alt={story.text || author.name}
                      controls={false}
                      muted
                      className="absolute inset-0 w-full h-full"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/35" />
                  </>
                )}

                {/* Author avatar ring at top-end matching PDF Page 6 */}
                <div className="absolute top-2.5 end-2.5 z-10">
                  <div
                    className={`rounded-full p-[2px] ${
                      isViewed ? 'bg-[#F5F2EF]/40' : 'bg-[#0D0052]'
                    }`}
                  >
                    <Avatar name={author.name} avatar={author.avatar} size="xs" />
                  </div>
                </div>

                {/* Story caption & name at bottom */}
                <div className="relative z-10 h-full flex flex-col justify-end p-2.5">
                  {!hasMedia && story.text && (
                    <p
                      style={{ color: textColor }}
                      className="text-[11px] font-medium line-clamp-4 mb-auto pt-9 leading-snug"
                    >
                      {story.text}
                    </p>
                  )}
                  <p
                    style={{ color: textColor }}
                    className="text-[11px] font-bold truncate leading-tight"
                  >
                    {author.name}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Story Composer Modal */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t.addStory}
          onClick={() => {
            resetComposer();
            setComposerOpen(false);
          }}
        >
          <form
            onSubmit={handlePublish}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[28px] kemet-card-solid border border-[#F5F2EF]/15 p-5 animate-smke-pop"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-bold text-lg text-[#F5F2EF] leading-tight">
                  {t.addStory}
                </h3>
                <p className="text-[11px] text-[#F5F2EF]/60 mt-0.5">{t.storyExpires24h}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetComposer();
                  setComposerOpen(false);
                }}
                aria-label={t.close}
                className="w-9 h-9 rounded-full text-[#F5F2EF]/80 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live vertical story card preview */}
            <div
              style={{ backgroundColor: bgColor }}
              className="relative w-full aspect-[4/5] max-h-[300px] rounded-[22px] overflow-hidden mb-4 flex items-center justify-center p-5 shadow-inner"
            >
              {draftMedia ? (
                <>
                  {draftMedia.kind === 'video' ? (
                    <video
                      src={draftMedia.previewUrl}
                      controls
                      muted
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={draftMedia.previewUrl}
                      alt="Story preview"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(draftMedia.previewUrl);
                      setDraftMedia(null);
                    }}
                    className="absolute top-3 end-3 w-8 h-8 rounded-full bg-black/65 text-[#F5F2EF] inline-flex items-center justify-center cursor-pointer"
                    aria-label={t.removeMedia}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <textarea
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  maxLength={240}
                  placeholder={t.storyCaptionPlaceholder}
                  style={{ color: getContrastTextColor(bgColor) }}
                  className="w-full h-full bg-transparent resize-none text-center font-display font-semibold text-lg placeholder:opacity-55 focus:outline-none flex items-center justify-center"
                />
              )}
            </div>

            {draftMedia && (
              <input
                type="text"
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                maxLength={140}
                placeholder={t.storyCaptionPlaceholder}
                className="kemet-input w-full h-11 rounded-2xl px-4 text-sm mb-3"
              />
            )}

            {/* Background swatches + upload media */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-1.5 overflow-x-auto kemet-hide-scrollbar py-1">
                {AVATAR_COLOR_SWATCHES.slice(0, 7).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setBgColor(color)}
                    style={{ backgroundColor: color }}
                    aria-label={`Story color ${color}`}
                    className={`w-7 h-7 rounded-full shrink-0 cursor-pointer ${
                      bgColor === color
                        ? 'ring-2 ring-[#E6B84D] ring-offset-2 ring-offset-[#0D0052]'
                        : 'border border-[#F5F2EF]/25'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3.5 rounded-full bg-[#F5F2EF]/12 hover:bg-[#F5F2EF]/20 text-[#F5F2EF] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4" />
                <span>
                  {t.photoLabel}/{t.videoLabel}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFilePick}
                className="hidden"
              />
            </div>

            {errorKey && (
              <p className="text-xs text-[#FFBABA] text-center mb-3">{t.errors[errorKey]}</p>
            )}

            <button
              type="submit"
              disabled={publishing}
              className="w-full min-h-[46px] rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {publishing ? '...' : t.publishStory}
            </button>
          </form>
        </div>
      )}

      {/* Story Viewer Modal */}
      {activeStory && activeAuthor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveStory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: activeStory.backgroundColor || '#0D0052' }}
            className="relative w-full max-w-sm h-[min(640px,84dvh)] rounded-[28px] overflow-hidden shadow-2xl flex flex-col"
          >
            {/* Progress bar */}
            <div className="relative z-20 px-4 pt-3">
              <div className="h-1 w-full rounded-full bg-white/25 overflow-hidden">
                <div
                  key={activeStory.id}
                  className="h-full bg-[#F5F2EF] animate-story-progress"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={activeAuthor.name} avatar={activeAuthor.avatar} size="sm" />
                  <div className="min-w-0">
                    <p
                      className="font-semibold text-sm truncate"
                      style={{
                        color:
                          activeStory.mediaId || activeStory.mediaUrl
                            ? '#F5F2EF'
                            : getContrastTextColor(activeStory.backgroundColor),
                      }}
                    >
                      {activeAuthor.name}
                    </p>
                    <p
                      className="text-[11px] opacity-80"
                      style={{
                        color:
                          activeStory.mediaId || activeStory.mediaUrl
                            ? '#F5F2EF'
                            : getContrastTextColor(activeStory.backgroundColor),
                      }}
                    >
                      {formatRelativeTime(activeStory.createdAt, t)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {activeStory.authorId === currentUser.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        const id = activeStory.id;
                        setActiveStory(null);
                        await onDeleteStory(id);
                      }}
                      aria-label={t.deleteStory}
                      className="w-9 h-9 rounded-full bg-black/35 text-[#F5F2EF] hover:bg-[#C61A1A] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveStory(null)}
                    aria-label={t.close}
                    className="w-9 h-9 rounded-full bg-black/35 text-[#F5F2EF] hover:bg-black/55 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {activeStory.mediaKind && (activeStory.mediaId || activeStory.mediaUrl) && (
              <>
                <MediaAsset
                  kind={activeStory.mediaKind}
                  mediaId={activeStory.mediaId}
                  mediaUrl={activeStory.mediaUrl}
                  alt={activeStory.text || activeAuthor.name}
                  controls={activeStory.mediaKind === 'video'}
                  autoPlay={activeStory.mediaKind === 'video'}
                  className="absolute inset-0 w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/70 pointer-events-none" />
              </>
            )}

            {activeStory.text && (
              <div
                className={`relative z-10 mt-auto p-6 ${
                  activeStory.mediaId || activeStory.mediaUrl ? '' : 'my-auto'
                }`}
              >
                <p
                  className="font-display font-semibold text-xl leading-snug text-center"
                  style={{
                    color:
                      activeStory.mediaId || activeStory.mediaUrl
                        ? '#F5F2EF'
                        : getContrastTextColor(activeStory.backgroundColor),
                  }}
                >
                  {activeStory.text}
                </p>
              </div>
            )}

            {!activeStory.text && !activeStory.mediaId && !activeStory.mediaUrl && (
              <div className="relative z-10 m-auto text-[#F5F2EF]/60">
                <Film className="w-8 h-8" />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

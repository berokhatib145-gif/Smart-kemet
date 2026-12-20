import React, { useState } from 'react';
import { Camera, Film, Grid3X3, Image as ImageIcon, Pencil } from 'lucide-react';
import { Avatar } from './Avatar';
import { AvatarCustomizer } from './AvatarCustomizer';
import { PostComposer } from './PostComposer';
import { CloudPostItem } from './CloudPostItem';
import { MediaAsset } from './MediaAsset';
import type {
  AvatarConfig,
  Language,
  MediaKind,
  Post,
  PostCategory,
  UserAccount,
} from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface ProfileViewProps {
  language: Language;
  user: UserAccount;
  usersById: Record<string, UserAccount>;
  posts: Post[];
  layoutGuideEnabled: boolean;
  onUpdateProfile: (updates: { name?: string; bio?: string; avatar?: AvatarConfig }) => Promise<void>;
  onPublishPost: (input: {
    text: string;
    category?: PostCategory | '';
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => Promise<void>;
  onToggleLike: (postId: string, currentlyLiked?: boolean) => void;
  onToggleFollow: (authorId: string) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onUpdatePostText: (postId: string, text: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSharePost: (post: Post) => void;
}

type ProfileTab = 'posts' | 'photos' | 'videos';

/**
 * Profile View faithful to PDF Page 8:
 * Large centered circular avatar overlapping top of rounded burgundy profile card,
 * Name, Email, inline composer, and tabs/grids for Posts, Photos, and Videos.
 */
export const ProfileView: React.FC<ProfileViewProps> = ({
  language,
  user,
  usersById,
  posts,
  layoutGuideEnabled,
  onUpdateProfile,
  onPublishPost,
  onToggleLike,
  onToggleFollow,
  onToggleSave,
  onAddComment,
  onUpdatePostText,
  onDeletePost,
  onSharePost,
}) => {
  const t = TRANSLATIONS[language];
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState(user.bio || '');

  const myPosts = posts.filter((p) => p.authorId === user.id);
  const myPhotos = myPosts.filter((p) => p.mediaKind === 'image' && (p.mediaId || p.mediaUrl));
  const myVideos = myPosts.filter((p) => p.mediaKind === 'video' && (p.mediaId || p.mediaUrl));

  const handleSaveBio = async () => {
    await onUpdateProfile({ bio: bioDraft });
    setEditingBio(false);
  };

  return (
    <div className="space-y-5 pt-16 animate-smke-fade-up">
      {/* Main rounded royal indigo profile header card with curved dome notch */}
      <section
        className={`relative rounded-[36px] bg-[#0E0059] shadow-[0_16px_34px_-16px_rgba(2,0,18,0.78),inset_0_1px_0_rgba(255,255,255,0.07)] pt-[84px] pb-7 px-5 sm:px-6 text-center ${
          layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
        }`}
      >
        {/* Seamless curved circular dome extending up from card top */}
        <div
          aria-hidden="true"
          className="absolute -top-[68px] left-1/2 -translate-x-1/2 w-[148px] h-[148px] rounded-full bg-[#0E0059]"
        />

        {/* Overlapping Circular Avatar */}
        <div className="absolute -top-[52px] left-1/2 -translate-x-1/2 z-10">
          <div className="relative">
            <Avatar
              name={user.name}
              avatar={user.avatar}
              size="2xl"
              onClick={() => setCustomizerOpen(true)}
              ariaLabel={t.editAvatar}
              className="shadow-lg"
            />
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              aria-label={t.editAvatar}
              className="absolute bottom-1 end-1 w-8 h-8 rounded-full bg-[#0D0052] border-2 border-[#F5F2EF] text-[#F5F2EF] shadow-md flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <h1 className="font-display font-bold text-2xl text-[#F5F2EF]">{user.name}</h1>
        <p dir="ltr" className="text-sm text-[#F5F2EF]/72 mt-0.5 break-all">
          {user.email}
        </p>
        {user.phone && (
          <p dir="ltr" className="text-xs text-[#F5F2EF]/55 mt-0.5">
            {user.phone}
          </p>
        )}

        {/* Optional short bio */}
        <div className="mt-3 max-w-md mx-auto">
          {editingBio ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                rows={2}
                maxLength={180}
                placeholder={t.bioPlaceholder}
                className="kemet-input w-full rounded-2xl p-3 text-xs text-center resize-none"
              />
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBio(false)}
                  className="min-h-[34px] px-4 rounded-full text-xs text-[#F5F2EF]/75 hover:bg-[#F5F2EF]/10 cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSaveBio}
                  className="min-h-[34px] px-4 rounded-full bg-[#F5F2EF] text-[#0D0052] text-xs font-bold cursor-pointer"
                >
                  {t.saveChanges}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setBioDraft(user.bio || '');
                setEditingBio(true);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#F5F2EF]/68 hover:text-[#F5F2EF] transition-colors cursor-pointer"
            >
              <span>{user.bio || t.editBio}</span>
              <Pencil className="w-3 h-3 shrink-0" />
            </button>
          )}
        </div>

        {/* Clean unboxed counts separated by dots */}
        <div className="mt-4 flex items-center justify-center gap-3 text-xs text-[#F5F2EF]/72 tabular-nums">
          <span>
            <strong className="text-[#F5F2EF] font-semibold">{myPosts.length}</strong>{' '}
            {t.profilePosts}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-[#F5F2EF] font-semibold">{myPhotos.length}</strong>{' '}
            {t.profilePhotos}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-[#F5F2EF] font-semibold">{myVideos.length}</strong>{' '}
            {t.profileVideos}
          </span>
        </div>
      </section>

      {/* Inline post composer matching PDF Page 8 */}
      <PostComposer
        language={language}
        user={user}
        layoutGuideEnabled={layoutGuideEnabled}
        onPublish={onPublishPost}
      />

      {/* Segmented tabs for Posts / Photos / Videos */}
      <div
        role="tablist"
        aria-label="Profile content tabs"
        className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#080036]/85 border border-[#F5F2EF]/10"
      >
        {(
          [
            { id: 'posts' as ProfileTab, label: t.profilePosts, icon: Grid3X3 },
            { id: 'photos' as ProfileTab, label: t.profilePhotos, icon: ImageIcon },
            { id: 'videos' as ProfileTab, label: t.profileVideos, icon: Film },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-[42px] rounded-full text-xs sm:text-sm font-display font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#F5F2EF] text-[#0D0052] shadow-sm'
                  : 'text-[#F5F2EF]/75 hover:text-[#F5F2EF]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content — strictly user's own published items */}
      {tab === 'posts' && (
        <div className="space-y-4">
          {myPosts.length === 0 ? (
            <div className="rounded-[28px] kemet-card-solid p-10 text-center">
              <p className="text-sm text-[#F5F2EF]/72">{t.noProfilePosts}</p>
            </div>
          ) : (
            myPosts.map((post) => (
              <CloudPostItem
                key={post.id}
                language={language}
                post={post}
                author={user}
                currentUser={user}
                usersById={usersById}
                layoutGuideEnabled={layoutGuideEnabled}
                onToggleLike={onToggleLike}
                onToggleFollow={onToggleFollow}
                onToggleSave={onToggleSave}
                onAddComment={onAddComment}
                onUpdateText={onUpdatePostText}
                onDelete={onDeletePost}
                onShare={onSharePost}
              />
            ))
          )}
        </div>
      )}

      {tab === 'photos' && (
        <div>
          {myPhotos.length === 0 ? (
            <div className="rounded-[28px] kemet-card-solid p-10 text-center">
              <p className="text-sm text-[#F5F2EF]/72">{t.noProfilePhotos}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {myPhotos.map((post) => (
                <div
                  key={post.id}
                  className="aspect-square rounded-2xl overflow-hidden bg-[#080036] shadow-md"
                >
                  <MediaAsset
                    kind="image"
                    mediaId={post.mediaId}
                    mediaUrl={post.mediaUrl}
                    alt={post.text || user.name}
                    className="w-full h-full"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'videos' && (
        <div>
          {myVideos.length === 0 ? (
            <div className="rounded-[28px] kemet-card-solid p-10 text-center">
              <p className="text-sm text-[#F5F2EF]/72">{t.noProfileVideos}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myVideos.map((post) => (
                <div
                  key={post.id}
                  className="aspect-video rounded-2xl overflow-hidden bg-black/40 shadow-md"
                >
                  <MediaAsset
                    kind="video"
                    mediaId={post.mediaId}
                    mediaUrl={post.mediaUrl}
                    alt={post.text || user.name}
                    className="w-full h-full"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <AvatarCustomizer
        open={customizerOpen}
        language={language}
        name={user.name}
        value={user.avatar}
        onClose={() => setCustomizerOpen(false)}
        onApply={async (next) => {
          await onUpdateProfile({ avatar: next });
        }}
      />
    </div>
  );
};

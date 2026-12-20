import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Image as ImageIcon, LayoutGrid, UserPlus, Video } from 'lucide-react';
import { Avatar } from './Avatar';
import { CloudPostItem } from './CloudPostItem';
import type { Language, Post, UserAccount } from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface MemberProfileViewProps {
  language: Language;
  member: UserAccount;
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  posts: Post[];
  onBack: () => void;
  onToggleFollow: (authorId: string) => void;
  onToggleLike: (postId: string, currentlyLiked?: boolean) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onUpdatePostText: (postId: string, text: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSharePost: (post: Post) => void;
  onOpenMember: (userId: string) => void;
  onHashtagClick: (tag: string) => void;
}

type ProfileTab = 'posts' | 'photos' | 'videos';

/**
 * Public member profile page — intentionally displays zero PII (no email or phone).
 */
export const MemberProfileView: React.FC<MemberProfileViewProps> = ({
  language,
  member,
  currentUser,
  usersById,
  posts,
  onBack,
  onToggleFollow,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onUpdatePostText,
  onDeletePost,
  onSharePost,
  onOpenMember,
  onHashtagClick,
}) => {
  const t = TRANSLATIONS[language];
  const [tab, setTab] = useState<ProfileTab>('posts');

  const isSelf = member.id === currentUser.id;
  const isFollowing = currentUser.followingIds.includes(member.id);

  const memberPosts = useMemo(
    () => posts.filter((p) => p.authorId === member.id),
    [posts, member.id],
  );
  const photoPosts = useMemo(
    () => memberPosts.filter((p) => p.mediaKind === 'image'),
    [memberPosts],
  );
  const videoPosts = useMemo(
    () => memberPosts.filter((p) => p.mediaKind === 'video'),
    [memberPosts],
  );

  const displayedPosts = tab === 'photos' ? photoPosts : tab === 'videos' ? videoPosts : memberPosts;

  return (
    <div className="space-y-5 animate-smke-fade-up">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#F5F2EF]/80 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to feed</span>
      </button>

      {/* Public Profile Card */}
      <section className="rounded-[30px] kemet-card-solid p-6 sm:p-7 flex flex-col items-center text-center gap-4">
        <Avatar name={member.name} avatar={member.avatar} size="xl" />

        <div className="space-y-1.5 max-w-md">
          <h1 className="font-display font-bold text-2xl text-[#F5F2EF]">{member.name}</h1>
          {member.bio ? (
            <p className="text-sm text-[#F5F2EF]/80 leading-relaxed">{member.bio}</p>
          ) : (
            <p className="text-xs text-[#F5F2EF]/48 italic">Smart kemet community member</p>
          )}
        </div>

        <div className="flex items-center justify-center gap-6 pt-1">
          <div className="text-center">
            <p className="font-display font-bold text-xl text-[#F5F2EF] tabular-nums">
              {memberPosts.length}
            </p>
            <p className="text-[11px] text-[#F5F2EF]/60">Posts</p>
          </div>
          <div className="w-px h-7 bg-[#F5F2EF]/12" />
          <div className="text-center">
            <p className="font-display font-bold text-xl text-[#F5F2EF] tabular-nums">
              {photoPosts.length}
            </p>
            <p className="text-[11px] text-[#F5F2EF]/60">Photos</p>
          </div>
          <div className="w-px h-7 bg-[#F5F2EF]/12" />
          <div className="text-center">
            <p className="font-display font-bold text-xl text-[#F5F2EF] tabular-nums">
              {videoPosts.length}
            </p>
            <p className="text-[11px] text-[#F5F2EF]/60">Videos</p>
          </div>
        </div>

        {!isSelf && (
          <button
            type="button"
            onClick={() => onToggleFollow(member.id)}
            className={`min-h-[42px] px-6 rounded-full font-display font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isFollowing
                ? 'bg-[#0A0042] border border-[#F5F2EF]/20 text-[#F5F2EF] hover:bg-[#070030]'
                : 'bg-[#F5F2EF] text-[#0D0052] hover:bg-white'
            }`}
          >
            {isFollowing ? (
              <>
                <Check className="w-4 h-4 text-[#E6B84D]" />
                <span>{t.following}</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>{t.follow}</span>
              </>
            )}
          </button>
        )}
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        {(
          [
            { id: 'posts', label: 'Posts', count: memberPosts.length, icon: LayoutGrid },
            { id: 'photos', label: 'Photos', count: photoPosts.length, icon: ImageIcon },
            { id: 'videos', label: 'Videos', count: videoPosts.length, icon: Video },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F5F2EF] text-[#0D0052]'
                  : 'bg-[#2C2066]/70 text-[#F5F2EF]/75 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              <span className="opacity-70 tabular-nums">({item.count})</span>
            </button>
          );
        })}
      </div>

      {/* Member's posts */}
      {displayedPosts.length === 0 ? (
        <div className="rounded-[26px] kemet-card-solid p-10 text-center space-y-1.5">
          <p className="font-display font-semibold text-sm text-white">No {tab} yet</p>
          <p className="text-xs text-[#F5F2EF]/60">
            {member.name} hasn&apos;t shared any {tab} yet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedPosts.map((post) => (
            <CloudPostItem
              key={post.id}
              language={language}
              post={post}
              author={member}
              currentUser={currentUser}
              usersById={usersById}
              layoutGuideEnabled={false}
              onToggleLike={onToggleLike}
              onToggleFollow={onToggleFollow}
              onToggleSave={onToggleSave}
              onAddComment={onAddComment}
              onUpdateText={onUpdatePostText}
              onDelete={onDeletePost}
              onShare={onSharePost}
              onOpenMember={onOpenMember}
              onHashtagClick={onHashtagClick}
            />
          ))}
        </div>
      )}
    </div>
  );
};

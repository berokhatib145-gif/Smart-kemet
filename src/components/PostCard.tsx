import React, { useState } from 'react';
import {
  Bookmark,
  Heart,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { MediaAsset } from './MediaAsset';
import { POST_CATEGORIES, type Language, type Post, type UserAccount } from '../services/types';
import { TRANSLATIONS, formatRelativeTime } from '../i18n/translations';

interface PostCardProps {
  language: Language;
  post: Post;
  author: UserAccount;
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  layoutGuideEnabled?: boolean;
  onToggleLike: (postId: string) => void;
  onToggleFollow: (authorId: string) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onUpdateText: (postId: string, text: string) => Promise<void>;
  onDelete: (postId: string) => Promise<void>;
  onShare: (post: Post) => void;
  onOpenMember?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

function renderRichText(text: string, onHashtagClick?: (tag: string) => void) {
  const parts = text.split(/(#[\p{L}\p{N}_]+)/gu);
  return parts.map((part, idx) => {
    if (part.startsWith('#') && part.length > 1) {
      const clean = part.slice(1).toLowerCase();
      return (
        <button
          key={`${idx}-${part}`}
          type="button"
          onClick={() => onHashtagClick?.(clean)}
          className="text-[#E6B84D] hover:underline font-medium cursor-pointer"
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Post card matching PDF Page 6 rounded burgundy geometry:
 * Synced avatar, name, follow action, 3-dot menu, body/media, like/comment/share/save actions.
 */
export const PostCard: React.FC<PostCardProps> = ({
  language,
  post,
  author,
  currentUser,
  usersById,
  layoutGuideEnabled = false,
  onToggleLike,
  onToggleFollow,
  onToggleSave,
  onAddComment,
  onUpdateText,
  onDelete,
  onShare,
  onOpenMember,
  onHashtagClick,
}) => {
  const t = TRANSLATIONS[language];
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(post.text);

  const isOwnPost = post.authorId === currentUser.id;
  const isLiked = post.likedBy.includes(currentUser.id);
  const isSaved = currentUser.savedPostIds.includes(post.id);
  const isFollowing = currentUser.followingIds.includes(author.id);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    await onAddComment(post.id, commentText);
    setCommentText('');
  };

  const handleSaveEdit = async () => {
    await onUpdateText(post.id, editDraft);
    setEditing(false);
  };

  return (
    <article
      className={`rounded-[26px] kemet-card-solid p-4 sm:p-5 animate-smke-fade-up ${
        layoutGuideEnabled ? 'outline-1 outline-dashed outline-[#E6B84D]/60' : ''
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onOpenMember?.(author.id)}
            className="shrink-0 cursor-pointer hover:opacity-90 transition-opacity rounded-full"
            aria-label={`View ${author.name}'s profile`}
          >
            <Avatar name={author.name} avatar={author.avatar} size="md" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenMember?.(author.id)}
                className="font-display font-semibold text-[15px] text-[#F5F2EF] truncate hover:underline cursor-pointer"
              >
                {author.name}
              </button>
              {!isOwnPost && (
                <>
                  <span aria-hidden="true" className="text-[#F5F2EF]/35">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleFollow(author.id)}
                    className={`text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isFollowing
                        ? 'text-[#F5F2EF]/65 hover:text-[#F5F2EF]'
                        : 'text-[#E6B84D] hover:underline'
                    }`}
                  >
                    {isFollowing ? t.following : t.follow}
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs text-[#F5F2EF]/58 tabular-nums">
                {formatRelativeTime(post.createdAt, t)}
              </p>
              {post.category && (
                <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-[#E6B84D]/18 text-[#E6B84D]">
                  {POST_CATEGORIES.find((c) => c.id === post.category)?.label || post.category}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 3-dot action menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More options"
            className="w-10 h-10 rounded-full text-[#F5F2EF]/75 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/10 inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
              <div className="absolute end-0 top-11 z-30 w-40 rounded-2xl bg-[#07002F] border border-[#F5F2EF]/15 shadow-2xl p-1.5 flex flex-col gap-0.5 animate-smke-pop">
                <button
                  type="button"
                  onClick={() => {
                    onToggleSave(post.id);
                    setMenuOpen(false);
                  }}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#F5F2EF] hover:bg-[#F5F2EF]/10 flex items-center gap-2 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isSaved ? t.saved : t.save}</span>
                </button>
                {isOwnPost && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditDraft(post.text);
                        setEditing(true);
                        setMenuOpen(false);
                      }}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#F5F2EF] hover:bg-[#F5F2EF]/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t.edit}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(post.id);
                      }}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#FFB5B5] hover:bg-[#C61A1A]/25 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.delete}</span>
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Body text / inline editor */}
      {editing ? (
        <div className="mt-3.5 space-y-2.5">
          <textarea
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            rows={3}
            className="kemet-input w-full rounded-2xl p-3 text-sm resize-none"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[36px] px-4 rounded-full text-xs font-medium text-[#F5F2EF]/80 hover:bg-[#F5F2EF]/10 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              className="min-h-[36px] px-4 rounded-full bg-[#F5F2EF] text-[#0D0052] text-xs font-bold cursor-pointer"
            >
              {t.saveChanges}
            </button>
          </div>
        </div>
      ) : (
        post.text && (
          <p className="mt-3.5 text-[15px] leading-relaxed text-[#F5F2EF]/95 whitespace-pre-wrap break-words">
            {renderRichText(post.text, onHashtagClick)}
          </p>
        )
      )}

      {/* Post Media (photo or video) */}
      {post.mediaKind && (post.mediaId || post.mediaUrl) && (
        <div className="mt-3.5 rounded-[18px] overflow-hidden bg-black/30">
          <MediaAsset
            kind={post.mediaKind}
            mediaId={post.mediaId}
            mediaUrl={post.mediaUrl}
            alt={post.text || `${author.name} media`}
            className="w-full max-h-[460px]"
          />
        </div>
      )}

      {/* Action bar: Like, Comment, Share, Save */}
      <div className="mt-4 pt-3 border-t border-[#F5F2EF]/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => onToggleLike(post.id)}
            className={`min-h-[40px] px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isLiked
                ? 'bg-[#F5F2EF]/14 text-[#E6B84D]'
                : 'text-[#F5F2EF]/75 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/8'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
            <span className="tabular-nums">
              {post.likedBy.length > 0 ? post.likedBy.length : t.like}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((v) => !v)}
            className="min-h-[40px] px-3 rounded-full text-[#F5F2EF]/75 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/8 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="tabular-nums">
              {post.comments.length > 0 ? post.comments.length : t.comment}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onShare(post)}
            className="min-h-[40px] px-3 rounded-full text-[#F5F2EF]/75 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/8 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t.share}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(post.id)}
          aria-label={isSaved ? t.saved : t.save}
          className={`min-h-[40px] min-w-[40px] rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
            isSaved
              ? 'text-[#E6B84D] bg-[#F5F2EF]/12'
              : 'text-[#F5F2EF]/70 hover:text-[#F5F2EF] hover:bg-[#F5F2EF]/8'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Expandable real comments drawer */}
      {commentsOpen && (
        <div className="mt-3 pt-3 border-t border-[#F5F2EF]/8 space-y-3">
          {post.comments.length === 0 ? (
            <p className="text-xs text-[#F5F2EF]/50 px-1">{t.noCommentsYet}</p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pe-1">
              {post.comments.map((cmt) => {
                const cmtAuthor = usersById[cmt.authorId];
                if (!cmtAuthor) return null;
                return (
                  <div key={cmt.id} className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenMember?.(cmtAuthor.id)}
                      className="shrink-0 cursor-pointer"
                      aria-label={`View ${cmtAuthor.name}'s profile`}
                    >
                      <Avatar name={cmtAuthor.name} avatar={cmtAuthor.avatar} size="xs" />
                    </button>
                    <div className="flex-1 min-w-0 rounded-2xl bg-[#080036]/70 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenMember?.(cmtAuthor.id)}
                          className="text-xs font-semibold text-[#F5F2EF] hover:underline cursor-pointer"
                        >
                          {cmtAuthor.name}
                        </button>
                        <span className="text-[10px] text-[#F5F2EF]/50 tabular-nums">
                          {formatRelativeTime(cmt.createdAt, t)}
                        </span>
                      </div>
                      <p className="text-xs text-[#F5F2EF]/88 mt-0.5 break-words">{cmt.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
            <Avatar name={currentUser.name} avatar={currentUser.avatar} size="xs" />
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={t.writeComment}
              className="kemet-input flex-1 min-w-0 h-10 rounded-full px-3.5 text-xs"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              aria-label={t.comment}
              className="w-9 h-9 rounded-full bg-[#F5F2EF] text-[#0D0052] inline-flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
};

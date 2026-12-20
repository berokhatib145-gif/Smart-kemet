import React, { useEffect, useMemo, useState } from 'react';
import { PostCard } from './PostCard';
import { subscribePostInteractions } from '../services/firebaseService';
import type { Language, Post, PostComment, UserAccount } from '../services/types';

interface CloudPostItemProps {
  language: Language;
  post: Post;
  author: UserAccount;
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  layoutGuideEnabled: boolean;
  onToggleLike: (postId: string, currentlyLiked: boolean) => void;
  onToggleFollow: (authorId: string) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onUpdateText: (postId: string, text: string) => Promise<void>;
  onDelete: (postId: string) => Promise<void>;
  onShare: (post: Post) => void;
  onOpenMember?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

/**
 * Wraps PostCard with live Firestore listeners for likes & comments on this post
 * so interactions sync immediately across users worldwide.
 */
export const CloudPostItem: React.FC<CloudPostItemProps> = ({
  language,
  post,
  author,
  currentUser,
  usersById,
  layoutGuideEnabled,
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
  const [likedBy, setLikedBy] = useState<string[]>([]);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentAuthors, setCommentAuthors] = useState<Record<string, UserAccount>>({});

  useEffect(() => {
    const unsub = subscribePostInteractions(
      post.id,
      (likes) => setLikedBy(likes),
      (cmts, authors) => {
        setComments(cmts);
        setCommentAuthors(authors);
      },
    );
    return unsub;
  }, [post.id]);

  const hydratedPost = useMemo<Post>(
    () => ({ ...post, likedBy, comments }),
    [post, likedBy, comments],
  );

  const mergedUsers = useMemo(
    () => ({ ...commentAuthors, ...usersById }),
    [commentAuthors, usersById],
  );

  const isLiked = likedBy.includes(currentUser.id);

  return (
    <PostCard
      language={language}
      post={hydratedPost}
      author={author}
      currentUser={currentUser}
      usersById={mergedUsers}
      layoutGuideEnabled={layoutGuideEnabled}
      onToggleLike={(pid) => onToggleLike(pid, isLiked)}
      onToggleFollow={onToggleFollow}
      onToggleSave={onToggleSave}
      onAddComment={onAddComment}
      onUpdateText={onUpdateText}
      onDelete={onDelete}
      onShare={onShare}
      onOpenMember={onOpenMember}
      onHashtagClick={onHashtagClick}
    />
  );
};

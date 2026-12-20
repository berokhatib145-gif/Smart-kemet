export type Language = 'en' | 'ar';

export type ScreenRoute =
  | 'splash'
  | 'signin'
  | 'signup'
  | 'feed'
  | 'profile'
  | 'member'
  | 'chat'
  | 'group'
  | 'call'
  | 'about'
  | 'activities'
  | 'saved';

export type MediaKind = 'image' | 'video' | 'audio';

export type PostCategory =
  | 'pyramids'
  | 'luxor'
  | 'excavations'
  | 'museums'
  | 'quick_fact'
  | 'conservation';

export const POST_CATEGORIES: { id: PostCategory; label: string }[] = [
  { id: 'pyramids', label: 'Pyramids' },
  { id: 'luxor', label: 'Luxor' },
  { id: 'excavations', label: 'Excavations' },
  { id: 'museums', label: 'Museums' },
  { id: 'quick_fact', label: 'Quick Fact' },
  { id: 'conservation', label: 'Conservation' },
];

export interface AvatarConfig {
  color: string;
  imageId?: string | null;
  imageUrl?: string | null;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar: AvatarConfig;
  bio?: string;
  followingIds: string[];
  savedPostIds: string[];
  createdAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface Post {
  id: string;
  authorId: string;
  text: string;
  category?: PostCategory | '';
  hashtags?: string[];
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
  likedBy: string[];
  comments: PostComment[];
  createdAt: string;
}

export interface Story {
  id: string;
  authorId: string;
  text: string;
  backgroundColor: string;
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
  viewedBy: string[];
  createdAt: string;
  expiresAt?: string;
}

export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'join_request'
  | 'join_approved';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  actorId: string;
  actorName: string;
  actorAvatar: AvatarConfig;
  postId?: string;
  text?: string;
  read: boolean;
  createdAt: string;
}

export type GroupRole = 'admin' | 'member';

export interface GroupMember {
  id: string;
  userId: string;
  name: string;
  avatar: AvatarConfig;
  role: GroupRole;
  joinedAt: string;
}

export interface GroupJoinRequest {
  id: string;
  userId: string;
  name: string;
  avatar: AvatarConfig;
  note?: string;
  createdAt: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  description?: string;
  avatar: AvatarConfig;
  memberIds: string[];
  adminIds: string[];
  memberCount: number;
  onlyAdminsCanSend?: boolean;
  pinnedMessageId?: string | null;
  pinnedMessageText?: string | null;
  pinnedMessageSender?: string | null;
  createdBy: string;
  createdAt: string;
  inviteCode?: string;
  inviteLink?: string;
}

export interface ChatMessage {
  id: string;
  groupId: string;
  senderId: string;
  text: string;
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
  audioDurationSec?: number;
  pollQuestion?: string | null;
  pollOptions?: string[];
  pollVotes?: Record<string, number>;
  replyToId?: string | null;
  replyToSender?: string | null;
  replyToText?: string | null;
  edited?: boolean;
  reactions?: Record<string, string>;
  createdAt: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface VideoCallRoom {
  id: string;
  code: string;
  link: string;
  groupId?: string;
  groupName?: string;
  createdBy: string;
  createdAt: string;
}

export type BackendMode = 'local' | 'firebase' | 'supabase';

export interface BackendStatus {
  mode: BackendMode;
  isCloudConfigured: boolean;
  labelEn: string;
  labelAr: string;
  missingEnvVars: string[];
}

export type Language = 'en' | 'ar';

export type ScreenRoute =
  | 'splash'
  | 'signin'
  | 'signup'
  | 'feed'
  | 'profile'
  | 'chat'
  | 'group'
  | 'call'
  | 'about'
  | 'activities'
  | 'saved';

export type MediaKind = 'image' | 'video';

export interface AvatarConfig {
  color: string;
  imageId?: string | null;
  imageUrl?: string | null;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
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

export interface ChatGroup {
  id: string;
  name: string;
  inviteCode: string;
  inviteLink: string;
  avatar: AvatarConfig;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  groupId: string;
  senderId: string;
  text: string;
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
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

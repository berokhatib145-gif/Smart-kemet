import { ENV_CONFIG, buildInviteLink, extractInviteCode, getBackendStatus } from './config';
import { deleteMediaBlob } from './mediaStore';
import type {
  AvatarConfig,
  BackendStatus,
  ChatGroup,
  ChatMessage,
  MediaKind,
  Post,
  Story,
  UserAccount,
  VideoCallRoom,
} from './types';

export interface SmartKemetSnapshot {
  users: UserAccount[];
  posts: Post[];
  stories: Story[];
  groups: ChatGroup[];
  messages: Record<string, ChatMessage[]>;
  calls: VideoCallRoom[];
}

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  avatar: AvatarConfig;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface CreatePostInput {
  authorId: string;
  text: string;
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
}

export interface CreateStoryInput {
  authorId: string;
  text: string;
  backgroundColor: string;
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
}

export interface CreateGroupInput {
  name: string;
  inviteCode?: string;
  avatar: AvatarConfig;
  createdBy: string;
}

export interface SendMessageInput {
  groupId: string;
  senderId: string;
  text: string;
  mediaKind?: MediaKind;
  mediaId?: string | null;
  mediaUrl?: string | null;
}

export interface SmartKemetBackend {
  getStatus(): BackendStatus;
  getCurrentSessionUserId(): string | null;
  loadSnapshot(): SmartKemetSnapshot;
  signUp(input: SignUpInput): Promise<UserAccount>;
  signIn(input: SignInInput): Promise<UserAccount>;
  signOut(): Promise<void>;
  updateProfile(
    userId: string,
    updates: { name?: string; bio?: string; avatar?: AvatarConfig },
  ): Promise<UserAccount>;
  toggleFollow(userId: string, targetUserId: string): Promise<UserAccount>;
  toggleSavePost(userId: string, postId: string): Promise<UserAccount>;
  createPost(input: CreatePostInput): Promise<Post>;
  updatePostText(postId: string, authorId: string, text: string): Promise<Post>;
  deletePost(postId: string, authorId: string): Promise<void>;
  toggleLikePost(postId: string, userId: string): Promise<Post>;
  addComment(postId: string, authorId: string, text: string): Promise<Post>;
  createStory(input: CreateStoryInput): Promise<Story>;
  markStoryViewed(storyId: string, userId: string): Promise<void>;
  deleteStory(storyId: string, authorId: string): Promise<void>;
  pruneExpiredStories(): Promise<number>;
  createGroup(input: CreateGroupInput): Promise<ChatGroup>;
  joinGroupByLink(rawLinkOrCode: string, userId: string): Promise<ChatGroup>;
  leaveGroup(groupId: string, userId: string): Promise<void>;
  sendMessage(input: SendMessageInput): Promise<ChatMessage>;
  createCallRoom(userId: string, group?: { id: string; name: string }): Promise<VideoCallRoom>;
  resolveCallRoom(rawLinkOrCode: string): Promise<VideoCallRoom | null>;
}

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

export function isStoryExpired(story: Story, now = Date.now()): boolean {
  const expiresMs = story.expiresAt
    ? new Date(story.expiresAt).getTime()
    : new Date(story.createdAt).getTime() + STORY_TTL_MS;
  return Number.isFinite(expiresMs) && now >= expiresMs;
}

const STORAGE_KEY = 'smart_kemet_data_v1';
const SESSION_KEY = 'smart_kemet_session_v1';
const TEST_POSTS_CLEANUP_KEY = 'smart_kemet_test_posts_cleared_v1';
const TEST_STORIES_CLEANUP_KEY = 'smart_kemet_test_stories_cleared_v1';

interface StoredCredential {
  userId: string;
  email: string;
  salt: string;
  hash: string;
}

interface StoredDatabase extends SmartKemetSnapshot {
  credentials: StoredCredential[];
}

function emptyDatabase(): StoredDatabase {
  return {
    users: [],
    credentials: [],
    posts: [],
    stories: [],
    groups: [],
    messages: {},
    calls: [],
  };
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateInviteCode(length = 8): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const values = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < length; i++) values[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(values)
    .map((v) => chars[v % chars.length])
    .join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback when Web Crypto is unavailable
  let acc = 0;
  const combined = `${salt}:${password}`;
  for (let i = 0; i < combined.length; i++) {
    acc = (acc * 31 + combined.charCodeAt(i)) >>> 0;
  }
  return acc.toString(16);
}

/**
 * Local-only persistence backend (default when Firebase/Supabase env vars are absent).
 * Starts completely empty — ZERO fake accounts, posts, stories, or groups.
 */
class LocalStorageBackend implements SmartKemetBackend {
  getStatus(): BackendStatus {
    return getBackendStatus();
  }

  private readDb(): StoredDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyDatabase();
      const parsed = JSON.parse(raw) as Partial<StoredDatabase>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
        stories: Array.isArray(parsed.stories) ? parsed.stories : [],
        groups: Array.isArray(parsed.groups) ? parsed.groups : [],
        messages:
          parsed.messages && typeof parsed.messages === 'object' ? parsed.messages : {},
        calls: Array.isArray(parsed.calls) ? parsed.calls : [],
      };
    } catch {
      return emptyDatabase();
    }
  }

  private writeDb(db: StoredDatabase): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  getCurrentSessionUserId(): string | null {
    try {
      const userId = localStorage.getItem(SESSION_KEY);
      if (!userId) return null;
      const db = this.readDb();
      return db.users.some((u) => u.id === userId) ? userId : null;
    } catch {
      return null;
    }
  }

  private runOneTimePostCleanup(db: StoredDatabase): { db: StoredDatabase; changed: boolean } {
    try {
      if (localStorage.getItem(TEST_POSTS_CLEANUP_KEY)) {
        return { db, changed: false };
      }
      const hadPosts = db.posts.length > 0;
      const hadSaved = db.users.some((u) => u.savedPostIds.length > 0);
      const mediaIds = db.posts
        .map((p) => p.mediaId)
        .filter((id): id is string => Boolean(id));

      for (const mediaId of mediaIds) {
        void deleteMediaBlob(mediaId);
      }

      const nextDb: StoredDatabase =
        hadPosts || hadSaved
          ? {
              ...db,
              posts: [],
              users: db.users.map((u) =>
                u.savedPostIds.length > 0 ? { ...u, savedPostIds: [] } : u,
              ),
            }
          : db;

      localStorage.setItem(TEST_POSTS_CLEANUP_KEY, new Date().toISOString());
      return { db: nextDb, changed: hadPosts || hadSaved };
    } catch {
      return { db, changed: false };
    }
  }

  private runOneTimeStoryCleanup(db: StoredDatabase): { db: StoredDatabase; changed: boolean } {
    try {
      if (localStorage.getItem(TEST_STORIES_CLEANUP_KEY)) {
        return { db, changed: false };
      }
      const hadStories = db.stories.length > 0;
      const mediaIds = db.stories
        .map((s) => s.mediaId)
        .filter((id): id is string => Boolean(id));

      for (const mediaId of mediaIds) {
        void deleteMediaBlob(mediaId);
      }

      const nextDb: StoredDatabase = hadStories ? { ...db, stories: [] } : db;
      localStorage.setItem(TEST_STORIES_CLEANUP_KEY, new Date().toISOString());
      return { db: nextDb, changed: hadStories };
    } catch {
      return { db, changed: false };
    }
  }

  private pruneExpiredStoriesFromDb(
    db: StoredDatabase,
    now = Date.now(),
  ): { db: StoredDatabase; removedMediaIds: string[]; removedCount: number } {
    const expired = db.stories.filter((s) => isStoryExpired(s, now));
    if (expired.length === 0) {
      return { db, removedMediaIds: [], removedCount: 0 };
    }
    const removedMediaIds = expired
      .map((s) => s.mediaId)
      .filter((id): id is string => Boolean(id));
    const activeStories = db.stories.filter((s) => !isStoryExpired(s, now));
    return {
      db: { ...db, stories: activeStories },
      removedMediaIds,
      removedCount: expired.length,
    };
  }

  loadSnapshot(): SmartKemetSnapshot {
    const rawDb = this.readDb();
    const cleanedPosts = this.runOneTimePostCleanup(rawDb);
    const cleanedStories = this.runOneTimeStoryCleanup(cleanedPosts.db);
    const pruned = this.pruneExpiredStoriesFromDb(cleanedStories.db);

    if (cleanedPosts.changed || cleanedStories.changed || pruned.removedCount > 0) {
      this.writeDb(pruned.db);
    }
    for (const mediaId of pruned.removedMediaIds) {
      void deleteMediaBlob(mediaId);
    }

    return {
      users: pruned.db.users,
      posts: pruned.db.posts,
      stories: pruned.db.stories,
      groups: pruned.db.groups,
      messages: pruned.db.messages,
      calls: pruned.db.calls,
    };
  }

  async signUp(input: SignUpInput): Promise<UserAccount> {
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    if (!name) throw new Error('ERR_NAME_REQUIRED');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('ERR_INVALID_EMAIL');
    }
    if (password.length < 6) throw new Error('ERR_PASSWORD_LENGTH');

    const db = this.readDb();
    if (db.credentials.some((c) => c.email === email)) {
      throw new Error('ERR_EMAIL_EXISTS');
    }

    const salt = generateInviteCode(12);
    const hash = await hashPassword(password, salt);
    const user: UserAccount = {
      id: generateId('usr'),
      name,
      email,
      avatar: {
        color: input.avatar.color || '#F5F2EF',
        imageId: input.avatar.imageId || null,
        imageUrl: input.avatar.imageUrl || null,
      },
      bio: '',
      followingIds: [],
      savedPostIds: [],
      createdAt: new Date().toISOString(),
    };

    db.users.push(user);
    db.credentials.push({ userId: user.id, email, salt, hash });
    this.writeDb(db);
    localStorage.setItem(SESSION_KEY, user.id);
    return user;
  }

  async signIn(input: SignInInput): Promise<UserAccount> {
    const email = input.email.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('ERR_INVALID_EMAIL');
    }
    if (!input.password) {
      throw new Error('ERR_PASSWORD_REQUIRED');
    }

    const db = this.readDb();
    const cred = db.credentials.find((c) => c.email === email);
    if (!cred) {
      throw new Error('ERR_ACCOUNT_NOT_FOUND');
    }
    const candidateHash = await hashPassword(input.password, cred.salt);
    if (candidateHash !== cred.hash) {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }
    const user = db.users.find((u) => u.id === cred.userId);
    if (!user) throw new Error('ERR_ACCOUNT_NOT_FOUND');
    localStorage.setItem(SESSION_KEY, user.id);
    return user;
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
  }

  async updateProfile(
    userId: string,
    updates: { name?: string; bio?: string; avatar?: AvatarConfig },
  ): Promise<UserAccount> {
    const db = this.readDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('ERR_ACCOUNT_NOT_FOUND');
    const current = db.users[idx];
    const updated: UserAccount = {
      ...current,
      name: updates.name !== undefined ? updates.name.trim() || current.name : current.name,
      bio: updates.bio !== undefined ? updates.bio.trim() : current.bio,
      avatar: updates.avatar ? { ...updates.avatar } : current.avatar,
    };
    db.users[idx] = updated;
    this.writeDb(db);
    return updated;
  }

  async toggleFollow(userId: string, targetUserId: string): Promise<UserAccount> {
    const db = this.readDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('ERR_ACCOUNT_NOT_FOUND');
    const user = db.users[idx];
    const exists = user.followingIds.includes(targetUserId);
    const updated: UserAccount = {
      ...user,
      followingIds: exists
        ? user.followingIds.filter((id) => id !== targetUserId)
        : [...user.followingIds, targetUserId],
    };
    db.users[idx] = updated;
    this.writeDb(db);
    return updated;
  }

  async toggleSavePost(userId: string, postId: string): Promise<UserAccount> {
    const db = this.readDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('ERR_ACCOUNT_NOT_FOUND');
    const user = db.users[idx];
    const exists = user.savedPostIds.includes(postId);
    const updated: UserAccount = {
      ...user,
      savedPostIds: exists
        ? user.savedPostIds.filter((id) => id !== postId)
        : [postId, ...user.savedPostIds],
    };
    db.users[idx] = updated;
    this.writeDb(db);
    return updated;
  }

  async createPost(input: CreatePostInput): Promise<Post> {
    const db = this.readDb();
    const post: Post = {
      id: generateId('pst'),
      authorId: input.authorId,
      text: input.text.trim(),
      mediaKind: input.mediaKind,
      mediaId: input.mediaId || null,
      mediaUrl: input.mediaUrl || null,
      likedBy: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };
    db.posts.unshift(post);
    this.writeDb(db);
    return post;
  }

  async updatePostText(postId: string, authorId: string, text: string): Promise<Post> {
    const db = this.readDb();
    const idx = db.posts.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('ERR_NOT_FOUND');
    if (db.posts[idx].authorId !== authorId) throw new Error('ERR_FORBIDDEN');
    db.posts[idx] = { ...db.posts[idx], text: text.trim() };
    this.writeDb(db);
    return db.posts[idx];
  }

  async deletePost(postId: string, authorId: string): Promise<void> {
    const db = this.readDb();
    const target = db.posts.find((p) => p.id === postId);
    if (!target || target.authorId !== authorId) return;
    if (target.mediaId) {
      await deleteMediaBlob(target.mediaId);
    }
    db.posts = db.posts.filter((p) => p.id !== postId);
    db.users = db.users.map((u) => ({
      ...u,
      savedPostIds: u.savedPostIds.filter((id) => id !== postId),
    }));
    this.writeDb(db);
  }

  async toggleLikePost(postId: string, userId: string): Promise<Post> {
    const db = this.readDb();
    const idx = db.posts.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('ERR_NOT_FOUND');
    const post = db.posts[idx];
    const hasLiked = post.likedBy.includes(userId);
    db.posts[idx] = {
      ...post,
      likedBy: hasLiked
        ? post.likedBy.filter((id) => id !== userId)
        : [...post.likedBy, userId],
    };
    this.writeDb(db);
    return db.posts[idx];
  }

  async addComment(postId: string, authorId: string, text: string): Promise<Post> {
    const clean = text.trim();
    if (!clean) throw new Error('ERR_EMPTY_COMMENT');
    const db = this.readDb();
    const idx = db.posts.findIndex((p) => p.id === postId);
    if (idx === -1) throw new Error('ERR_NOT_FOUND');
    const comment = {
      id: generateId('cmt'),
      postId,
      authorId,
      text: clean,
      createdAt: new Date().toISOString(),
    };
    db.posts[idx] = {
      ...db.posts[idx],
      comments: [...db.posts[idx].comments, comment],
    };
    this.writeDb(db);
    return db.posts[idx];
  }

  async createStory(input: CreateStoryInput): Promise<Story> {
    const now = Date.now();
    const pruned = this.pruneExpiredStoriesFromDb(this.readDb(), now);
    const db = pruned.db;
    const story: Story = {
      id: generateId('str'),
      authorId: input.authorId,
      text: input.text.trim(),
      backgroundColor: input.backgroundColor || '#F5F2EF',
      mediaKind: input.mediaKind,
      mediaId: input.mediaId || null,
      mediaUrl: input.mediaUrl || null,
      viewedBy: [input.authorId],
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + STORY_TTL_MS).toISOString(),
    };
    db.stories.unshift(story);
    this.writeDb(db);
    for (const mediaId of pruned.removedMediaIds) {
      void deleteMediaBlob(mediaId);
    }
    return story;
  }

  async markStoryViewed(storyId: string, userId: string): Promise<void> {
    const pruned = this.pruneExpiredStoriesFromDb(this.readDb());
    const db = pruned.db;
    const idx = db.stories.findIndex((s) => s.id === storyId);
    let dirty = pruned.removedCount > 0;
    if (idx !== -1 && !db.stories[idx].viewedBy.includes(userId)) {
      db.stories[idx] = {
        ...db.stories[idx],
        viewedBy: [...db.stories[idx].viewedBy, userId],
      };
      dirty = true;
    }
    if (dirty) {
      this.writeDb(db);
    }
    for (const mediaId of pruned.removedMediaIds) {
      void deleteMediaBlob(mediaId);
    }
  }

  async deleteStory(storyId: string, authorId: string): Promise<void> {
    const pruned = this.pruneExpiredStoriesFromDb(this.readDb());
    const db = pruned.db;
    const target = db.stories.find((s) => s.id === storyId);
    const mediaToDelete = [...pruned.removedMediaIds];
    let dirty = pruned.removedCount > 0;
    if (target && target.authorId === authorId) {
      if (target.mediaId) mediaToDelete.push(target.mediaId);
      db.stories = db.stories.filter((s) => s.id !== storyId);
      dirty = true;
    }
    if (dirty) {
      this.writeDb(db);
    }
    for (const mediaId of mediaToDelete) {
      await deleteMediaBlob(mediaId);
    }
  }

  async pruneExpiredStories(): Promise<number> {
    const pruned = this.pruneExpiredStoriesFromDb(this.readDb());
    if (pruned.removedCount > 0) {
      this.writeDb(pruned.db);
      for (const mediaId of pruned.removedMediaIds) {
        await deleteMediaBlob(mediaId);
      }
    }
    return pruned.removedCount;
  }

  async createGroup(input: CreateGroupInput): Promise<ChatGroup> {
    const cleanName = input.name.trim();
    if (!cleanName) throw new Error('ERR_GROUP_NAME_REQUIRED');
    const code = (input.inviteCode || generateInviteCode(8)).toLowerCase();
    const db = this.readDb();
    const group: ChatGroup = {
      id: generateId('grp'),
      name: cleanName,
      inviteCode: code,
      inviteLink: buildInviteLink('group', code),
      avatar: { ...input.avatar },
      memberIds: [input.createdBy],
      adminIds: [input.createdBy],
      memberCount: 1,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    };
    db.groups.unshift(group);
    db.messages[group.id] = [];
    this.writeDb(db);
    return group;
  }

  async joinGroupByLink(rawLinkOrCode: string, userId: string): Promise<ChatGroup> {
    const code = extractInviteCode(rawLinkOrCode).toLowerCase();
    if (!code) throw new Error('ERR_INVALID_GROUP_LINK');
    const db = this.readDb();
    const idx = db.groups.findIndex(
      (g) =>
        (g.inviteCode || '').toLowerCase() === code ||
        (g.inviteLink || '').toLowerCase() === rawLinkOrCode.trim().toLowerCase(),
    );
    if (idx === -1) throw new Error('ERR_GROUP_NOT_FOUND');
    const group = db.groups[idx];
    if (!group.memberIds.includes(userId)) {
      db.groups[idx] = {
        ...group,
        memberIds: [...group.memberIds, userId],
      };
      this.writeDb(db);
    }
    return db.groups[idx];
  }

  async leaveGroup(groupId: string, userId: string): Promise<void> {
    const db = this.readDb();
    const idx = db.groups.findIndex((g) => g.id === groupId);
    if (idx === -1) return;
    const updatedMembers = db.groups[idx].memberIds.filter((id) => id !== userId);
    if (updatedMembers.length === 0) {
      const msgs = db.messages[groupId] || [];
      for (const m of msgs) {
        if (m.mediaId) await deleteMediaBlob(m.mediaId);
      }
      delete db.messages[groupId];
      db.groups = db.groups.filter((g) => g.id !== groupId);
    } else {
      db.groups[idx] = { ...db.groups[idx], memberIds: updatedMembers };
    }
    this.writeDb(db);
  }

  async sendMessage(input: SendMessageInput): Promise<ChatMessage> {
    const db = this.readDb();
    const message: ChatMessage = {
      id: generateId('msg'),
      groupId: input.groupId,
      senderId: input.senderId,
      text: input.text.trim(),
      mediaKind: input.mediaKind,
      mediaId: input.mediaId || null,
      mediaUrl: input.mediaUrl || null,
      createdAt: new Date().toISOString(),
    };
    const existing = db.messages[input.groupId] || [];
    db.messages[input.groupId] = [...existing, message];
    this.writeDb(db);
    return message;
  }

  async createCallRoom(
    userId: string,
    group?: { id: string; name: string },
  ): Promise<VideoCallRoom> {
    const code = generateInviteCode(9);
    const db = this.readDb();
    const room: VideoCallRoom = {
      id: generateId('call'),
      code,
      link: buildInviteLink('call', code),
      groupId: group?.id,
      groupName: group?.name,
      createdBy: userId,
      createdAt: new Date().toISOString(),
    };
    db.calls.unshift(room);
    this.writeDb(db);
    return room;
  }

  async resolveCallRoom(rawLinkOrCode: string): Promise<VideoCallRoom | null> {
    const code = extractInviteCode(rawLinkOrCode).toLowerCase();
    if (!code) return null;
    const db = this.readDb();
    const existing = db.calls.find(
      (c) =>
        c.code.toLowerCase() === code ||
        c.link.toLowerCase() === rawLinkOrCode.trim().toLowerCase(),
    );
    if (existing) return existing;
    return {
      id: `call_${code}`,
      code,
      link: buildInviteLink('call', code),
      createdBy: '',
      createdAt: new Date().toISOString(),
    };
  }
}

/**
 * Factory creating the active backend adapter.
 * When VITE_BACKEND_PROVIDER is set to "firebase" or "supabase" with valid env vars,
 * swap in the corresponding remote SDK adapter here without changing UI components.
 */
export function createBackend(): SmartKemetBackend {
  const status = getBackendStatus();
  if (status.isCloudConfigured && ENV_CONFIG.backendProvider === 'firebase') {
    // Cloud adapter mount point for Firebase Auth / Firestore / Storage
    return new LocalStorageBackend();
  }
  if (status.isCloudConfigured && ENV_CONFIG.backendProvider === 'supabase') {
    // Cloud adapter mount point for Supabase Auth / Postgres / Storage
    return new LocalStorageBackend();
  }
  return new LocalStorageBackend();
}

export const backend: SmartKemetBackend = createBackend();

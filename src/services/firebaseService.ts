import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { buildInviteLink, extractInviteCode } from './config';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from './firebase';
import type {
  AvatarConfig,
  ChatGroup,
  ChatMessage,
  CommunityEvent,
  GroupJoinRequest,
  GroupMember,
  GroupRole,
  MediaKind,
  NotificationItem,
  NotificationType,
  Post,
  PostCategory,
  PostComment,
  QuizQuestion,
  Story,
  UserAccount,
  VideoCallRoom,
} from './types';

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;
export const OFFICIAL_GROUP_ID = 'smart_kemet';

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[\p{L}\p{N}_]+/gu) || [];
  const unique = new Set<string>();
  for (const raw of matches) {
    const clean = raw.slice(1).toLowerCase().slice(0, 40);
    if (clean) unique.add(clean);
    if (unique.size >= 15) break;
  }
  return Array.from(unique);
}

function makeCode(length = 8): string {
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

function makeDocId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeHex(color?: string): string {
  if (color && /^#[0-9A-Fa-f]{6}$/.test(color)) return color.toUpperCase();
  return '#F5F2EF';
}

function timestampToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value) return value;
  return new Date().toISOString();
}

export interface CallParticipantPresence {
  userId: string;
  displayName: string;
  avatar: AvatarConfig;
  micOn: boolean;
  camOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

export interface CallSignalDoc {
  id: string;
  fromUid: string;
  type: 'offer' | 'answer' | 'candidate';
  payload: string;
}

// ---------- Auth ----------

export async function signInWithGoogleCloud(): Promise<FirebaseUser> {
  let user: FirebaseUser;
  try {
    const res = await signInWithPopup(auth, googleProvider);
    user = res.user;
  } catch (err) {
    console.error('Google Sign-In error:', err);
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('ERR_AUTH_CANCELLED');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('ERR_POPUP_BLOCKED');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('ERR_UNAUTHORIZED_DOMAIN');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error('ERR_GOOGLE_AUTH_DISABLED');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('ERR_NETWORK');
    }
    if (code) {
      throw new Error(`ERR_FIREBASE:${code}`);
    }
    throw new Error('ERR_GENERIC');
  }
  await ensureUserDocuments(user);
  return user;
}

const PHONE_REGEX = /^[+0-9][0-9\s\-()]{5,24}$/;

function normalizePhone(raw?: string): string {
  return (raw || '').trim().slice(0, 32);
}

function mapPasswordAuthError(err: unknown): Error {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') return new Error('ERR_EMAIL_AUTH_DISABLED');
  if (code === 'auth/invalid-email') return new Error('ERR_INVALID_EMAIL');
  if (code === 'auth/weak-password') return new Error('ERR_PASSWORD_LENGTH');
  if (code === 'auth/email-already-in-use') return new Error('ERR_EMAIL_EXISTS');
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new Error('ERR_INVALID_CREDENTIALS');
  }
  if (code === 'auth/too-many-requests') return new Error('ERR_TOO_MANY_REQUESTS');
  if (code === 'auth/network-request-failed') return new Error('ERR_NETWORK');
  if (code) return new Error(`ERR_FIREBASE:${code}`);
  return new Error('ERR_GENERIC');
}

export async function signInOrUpWithPasswordCloud(input: {
  mode: 'signin' | 'signup';
  name?: string;
  email: string;
  password: string;
  avatar?: AvatarConfig;
}): Promise<FirebaseUser> {
  const cleanName = (input.name || '').trim().slice(0, 80);
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanPassword = input.password;

  if (input.mode === 'signup' && !cleanName) throw new Error('ERR_NAME_REQUIRED');
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('ERR_INVALID_EMAIL');
  }
  if (!cleanPassword) throw new Error('ERR_PASSWORD_REQUIRED');
  if (input.mode === 'signup' && cleanPassword.length < 6) {
    throw new Error('ERR_PASSWORD_LENGTH');
  }

  let user: FirebaseUser;
  try {
    if (input.mode === 'signup') {
      const res = await createUserWithEmailAndPassword(auth, cleanEmail, cleanPassword);
      user = res.user;
    } else {
      const res = await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
      user = res.user;
    }
  } catch (err) {
    throw mapPasswordAuthError(err);
  }

  const finalName = cleanName || user.displayName || cleanEmail.split('@')[0] || 'Member';
  if (finalName && !user.displayName) {
    try {
      await updateFirebaseProfile(user, { displayName: finalName });
    } catch {
      // Non-fatal profile sync
    }
  }
  await ensureUserDocuments(user, finalName, input.avatar);
  return user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

// ---------- User profiles (Split PII: publicUsers / privateUsers) ----------

export async function ensureUserDocuments(
  fbUser: FirebaseUser,
  overrideName?: string,
  overrideAvatar?: AvatarConfig,
  overridePhone?: string,
): Promise<UserAccount> {
  const uid = fbUser.uid;
  const publicRef = doc(db, 'publicUsers', uid);
  const privateRef = doc(db, 'privateUsers', uid);

  const [pubSnap, privSnap] = await Promise.all([
    getDoc(publicRef),
    getDoc(privateRef),
  ]);

  const fallbackName = (overrideName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Member').trim().slice(0, 80);
  const fallbackAvatarColor = sanitizeHex(overrideAvatar?.color || '#F5F2EF');
  const fallbackAvatarUrl = (overrideAvatar?.imageUrl || fbUser.photoURL || '').slice(0, 500000);
  const cleanPhone = normalizePhone(overridePhone);
  const validPhone = cleanPhone && PHONE_REGEX.test(cleanPhone) ? cleanPhone : '';

  if (!pubSnap.exists()) {
    try {
      await setDoc(publicRef, {
        displayName: fallbackName,
        avatarColor: fallbackAvatarColor,
        avatarUrl: fallbackAvatarUrl,
        bio: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `publicUsers/${uid}`);
    }
  } else if (overrideName && overrideName.trim()) {
    const existingName = (pubSnap.data()?.displayName as string) || '';
    if (!existingName || existingName === 'Member') {
      try {
        await updateDoc(publicRef, {
          displayName: overrideName.trim().slice(0, 80),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal
      }
    }
  }

  if (!privSnap.exists()) {
    try {
      await setDoc(privateRef, {
        email: (fbUser.email || '').slice(0, 254),
        phone: validPhone,
        followingIds: [],
        savedPostIds: [],
        joinedGroupIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `privateUsers/${uid}`);
    }
  } else if (validPhone) {
    const existingPhone = (privSnap.data()?.phone as string) || '';
    if (existingPhone !== validPhone) {
      try {
        await updateDoc(privateRef, {
          phone: validPhone,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `privateUsers/${uid}`);
      }
    }
  }

  const pubData = pubSnap.exists() ? pubSnap.data() : null;
  const privData = privSnap.exists() ? privSnap.data() : null;

  return {
    id: uid,
    name: (pubData?.displayName as string) || fallbackName,
    email: (privData?.email as string) || fbUser.email || '',
    phone: validPhone || ((privData?.phone as string) || undefined),
    avatar: {
      color: sanitizeHex((pubData?.avatarColor as string) || fallbackAvatarColor),
      imageUrl: ((pubData?.avatarUrl as string) || fallbackAvatarUrl) || null,
    },
    bio: (pubData?.bio as string) || '',
    followingIds: Array.isArray(privData?.followingIds) ? privData.followingIds : [],
    savedPostIds: Array.isArray(privData?.savedPostIds) ? privData.savedPostIds : [],
    createdAt: timestampToIso(pubData?.createdAt),
  };
}

export function subscribeUserPrivateState(
  uid: string,
  onChange: (data: {
    phone?: string;
    followingIds: string[];
    savedPostIds: string[];
    joinedGroupIds: string[];
  }) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'privateUsers', uid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onChange({
        phone: typeof d.phone === 'string' && d.phone ? d.phone : undefined,
        followingIds: Array.isArray(d.followingIds) ? d.followingIds : [],
        savedPostIds: Array.isArray(d.savedPostIds) ? d.savedPostIds : [],
        joinedGroupIds: Array.isArray(d.joinedGroupIds) ? d.joinedGroupIds : [],
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `privateUsers/${uid}`);
    },
  );
}

export async function updateUserProfileCloud(
  uid: string,
  updates: { name?: string; bio?: string; avatar?: AvatarConfig },
): Promise<void> {
  const path = `publicUsers/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined && updates.name.trim()) {
      payload.displayName = updates.name.trim().slice(0, 80);
    }
    if (updates.bio !== undefined) {
      payload.bio = updates.bio.trim().slice(0, 240);
    }
    if (updates.avatar) {
      payload.avatarColor = sanitizeHex(updates.avatar.color);
      payload.avatarUrl = (updates.avatar.imageUrl || '').slice(0, 500000);
    }
    await updateDoc(doc(db, 'publicUsers', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFollowCloud(uid: string, targetUid: string, currentlyFollowing: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'privateUsers', uid), {
      followingIds: currentlyFollowing ? arrayRemove(targetUid) : arrayUnion(targetUid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `privateUsers/${uid}`);
  }
}

export async function toggleSavePostCloud(uid: string, postId: string, currentlySaved: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'privateUsers', uid), {
      savedPostIds: currentlySaved ? arrayRemove(postId) : arrayUnion(postId),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `privateUsers/${uid}`);
  }
}

// ---------- Worldwide Public Posts ----------

export interface CloudPostRecord {
  post: Post;
  author: UserAccount;
}

export function subscribePublicPosts(
  onPosts: (records: CloudPostRecord[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'posts'),
    where('visibility', '==', 'public'),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const records: CloudPostRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const author: UserAccount = {
          id: d.authorId as string,
          name: (d.authorName as string) || 'Member',
          email: '',
          avatar: {
            color: sanitizeHex(d.authorAvatarColor as string),
            imageUrl: (d.authorAvatarUrl as string) || null,
          },
          followingIds: [],
          savedPostIds: [],
          createdAt: timestampToIso(d.createdAt),
        };
        const mediaKind = d.mediaKind === 'image' || d.mediaKind === 'video' ? d.mediaKind : undefined;
        const post: Post = {
          id: docSnap.id,
          authorId: d.authorId as string,
          text: (d.text as string) || '',
          category: (d.category as PostCategory | '') || '',
          hashtags: Array.isArray(d.hashtags) ? d.hashtags.filter((h): h is string => typeof h === 'string') : [],
          mediaKind,
          mediaId: (d.mediaId as string) || null,
          mediaUrl: (d.mediaUrl as string) || null,
          likedBy: [],
          comments: [],
          createdAt: timestampToIso(d.createdAt),
        };
        return { post, author };
      });
      onPosts(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'posts');
    },
  );
}

export function subscribePostInteractions(
  postId: string,
  onLikes: (likedBy: string[]) => void,
  onComments: (comments: PostComment[], commentAuthors: Record<string, UserAccount>) => void,
): Unsubscribe {
  const unsubLikes = onSnapshot(
    query(collection(db, 'posts', postId, 'likes'), where('postId', '==', postId), limit(100)),
    (snap) => {
      onLikes(snap.docs.map((d) => (d.data().userId as string) || d.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `posts/${postId}/likes`);
    },
  );
  const unsubComments = onSnapshot(
    query(
      collection(db, 'posts', postId, 'comments'),
      where('postId', '==', postId),
      orderBy('createdAt', 'asc'),
      limit(100),
    ),
    (snap) => {
      const authors: Record<string, UserAccount> = {};
      const comments: PostComment[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const authorId = d.authorId as string;
        authors[authorId] = {
          id: authorId,
          name: (d.authorName as string) || 'Member',
          email: '',
          avatar: {
            color: sanitizeHex(d.authorAvatarColor as string),
            imageUrl: (d.authorAvatarUrl as string) || null,
          },
          followingIds: [],
          savedPostIds: [],
          createdAt: timestampToIso(d.createdAt),
        };
        return {
          id: docSnap.id,
          postId,
          authorId,
          text: (d.text as string) || '',
          createdAt: timestampToIso(d.createdAt),
        };
      });
      onComments(comments, authors);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `posts/${postId}/comments`);
    },
  );
  return () => {
    unsubLikes();
    unsubComments();
  };
}

export async function createPostCloud(
  user: UserAccount,
  input: {
    text: string;
    category?: PostCategory | '';
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  },
): Promise<string> {
  const postId = makeDocId('pst');
  const cleanText = input.text.trim().slice(0, 3000);
  try {
    await setDoc(doc(db, 'posts', postId), {
      authorId: user.id,
      authorName: user.name.slice(0, 80),
      authorAvatarColor: sanitizeHex(user.avatar.color),
      authorAvatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      text: cleanText,
      category: input.category || '',
      hashtags: extractHashtags(cleanText),
      mediaKind: input.mediaKind || '',
      mediaId: input.mediaId || '',
      mediaUrl: (input.mediaUrl || '').slice(0, 2048),
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return postId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}`);
  }
}

export async function updatePostTextCloud(postId: string, text: string): Promise<void> {
  const cleanText = text.trim().slice(0, 3000);
  try {
    await updateDoc(doc(db, 'posts', postId), {
      text: cleanText,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deletePostCloud(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function toggleLikePostCloud(postId: string, uid: string, currentlyLiked: boolean): Promise<void> {
  const likeRef = doc(db, 'posts', postId, 'likes', uid);
  try {
    if (currentlyLiked) {
      await deleteDoc(likeRef);
    } else {
      await setDoc(likeRef, {
        postId,
        userId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${postId}/likes/${uid}`);
  }
}

export async function addCommentCloud(postId: string, user: UserAccount, text: string): Promise<void> {
  const clean = text.trim().slice(0, 1000);
  if (!clean) throw new Error('ERR_EMPTY_COMMENT');
  const commentId = makeDocId('cmt');
  try {
    await setDoc(doc(db, 'posts', postId, 'comments', commentId), {
      postId,
      authorId: user.id,
      authorName: user.name.slice(0, 80),
      authorAvatarColor: sanitizeHex(user.avatar.color),
      authorAvatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      text: clean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}/comments/${commentId}`);
  }
}

// ---------- Worldwide 24-Hour Stories ----------

export interface CloudStoryRecord {
  story: Story;
  author: UserAccount;
}

export function subscribeActiveStories(
  onStories: (records: CloudStoryRecord[]) => void,
): Unsubscribe {
  // +60s buffer guards against minor client-vs-server clock skew with Firestore rules
  const cutoff = Date.now() + 60_000;
  const q = query(
    collection(db, 'stories'),
    where('expiresAtMs', '>', cutoff),
    orderBy('expiresAtMs', 'asc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const records: CloudStoryRecord[] = [];
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        const expiresAtMs = Number(d.expiresAtMs || 0);
        if (expiresAtMs <= now) continue;
        const author: UserAccount = {
          id: d.authorId as string,
          name: (d.authorName as string) || 'Member',
          email: '',
          avatar: {
            color: sanitizeHex(d.authorAvatarColor as string),
            imageUrl: (d.authorAvatarUrl as string) || null,
          },
          followingIds: [],
          savedPostIds: [],
          createdAt: timestampToIso(d.createdAt),
        };
        const mediaKind = d.mediaKind === 'image' || d.mediaKind === 'video' ? d.mediaKind : undefined;
        records.push({
          story: {
            id: docSnap.id,
            authorId: d.authorId as string,
            text: (d.text as string) || '',
            backgroundColor: sanitizeHex(d.backgroundColor as string),
            mediaKind,
            mediaId: (d.mediaId as string) || null,
            mediaUrl: (d.mediaUrl as string) || null,
            viewedBy: [],
            createdAt: timestampToIso(d.createdAt),
            expiresAt: new Date(expiresAtMs).toISOString(),
          },
          author,
        });
      }
      // Show newest stories first
      records.sort(
        (a, b) => new Date(b.story.createdAt).getTime() - new Date(a.story.createdAt).getTime(),
      );
      onStories(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'stories');
    },
  );
}

export async function createStoryCloud(
  user: UserAccount,
  input: {
    text: string;
    backgroundColor: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  },
): Promise<string> {
  const storyId = makeDocId('str');
  const expiresAtMs = Date.now() + STORY_TTL_MS;
  try {
    await setDoc(doc(db, 'stories', storyId), {
      authorId: user.id,
      authorName: user.name.slice(0, 80),
      authorAvatarColor: sanitizeHex(user.avatar.color),
      authorAvatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      text: input.text.trim().slice(0, 300),
      backgroundColor: sanitizeHex(input.backgroundColor),
      mediaKind: input.mediaKind || '',
      mediaId: input.mediaId || '',
      mediaUrl: (input.mediaUrl || '').slice(0, 2048),
      createdAt: serverTimestamp(),
      expiresAtMs,
    });
    return storyId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stories/${storyId}`);
  }
}

export async function markStoryViewedCloud(storyId: string, uid: string): Promise<void> {
  try {
    await setDoc(doc(db, 'stories', storyId, 'views', uid), {
      userId: uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-critical view receipt failure should not block story viewing
  }
}

export async function deleteStoryCloud(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stories/${storyId}`);
  }
}

// ---------- Official Smart Kemet Group (Admin-approved, WhatsApp-style) ----------

function mapGroupDoc(id: string, d: Record<string, unknown>): ChatGroup {
  return {
    id,
    name: (d.name as string) || 'smart kemet',
    description: (d.description as string) || '',
    avatar: {
      color: sanitizeHex(d.avatarColor as string),
      imageUrl: (d.avatarUrl as string) || null,
    },
    memberIds: [],
    adminIds: [],
    memberCount: typeof d.memberCount === 'number' ? d.memberCount : 0,
    onlyAdminsCanSend: Boolean(d.onlyAdminsCanSend),
    pinnedMessageId: (d.pinnedMessageId as string) || null,
    pinnedMessageText: (d.pinnedMessageText as string) || null,
    pinnedMessageSender: (d.pinnedMessageSender as string) || null,
    createdBy: (d.createdBy as string) || '',
    createdAt: timestampToIso(d.createdAt),
  };
}

export function subscribeOfficialGroup(
  onChange: (group: ChatGroup | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'groups', OFFICIAL_GROUP_ID),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(mapGroupDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `groups/${OFFICIAL_GROUP_ID}`);
    },
  );
}

export function subscribeMyGroupMembership(
  uid: string,
  onChange: (member: GroupMember | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'groups', OFFICIAL_GROUP_ID, 'members', uid),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const d = snap.data();
      onChange({
        id: snap.id,
        userId: (d.userId as string) || snap.id,
        name: (d.displayName as string) || 'Member',
        avatar: {
          color: sanitizeHex(d.avatarColor as string),
          imageUrl: (d.avatarUrl as string) || null,
        },
        role: d.role === 'admin' ? 'admin' : 'member',
        joinedAt: timestampToIso(d.joinedAt),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `groups/${OFFICIAL_GROUP_ID}/members/${uid}`);
    },
  );
}

export function subscribeMyJoinRequest(
  uid: string,
  onChange: (req: GroupJoinRequest | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'groups', OFFICIAL_GROUP_ID, 'joinRequests', uid),
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const d = snap.data();
      onChange({
        id: snap.id,
        userId: (d.userId as string) || snap.id,
        name: (d.displayName as string) || 'Member',
        avatar: {
          color: sanitizeHex(d.avatarColor as string),
          imageUrl: (d.avatarUrl as string) || null,
        },
        note: (d.note as string) || '',
        createdAt: timestampToIso(d.createdAt),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `groups/${OFFICIAL_GROUP_ID}/joinRequests/${uid}`);
    },
  );
}

export async function initializeOfficialGroupCloud(user: UserAccount): Promise<ChatGroup> {
  const groupRef = doc(db, 'groups', OFFICIAL_GROUP_ID);
  const existingSnap = await getDoc(groupRef);
  if (existingSnap.exists()) {
    return mapGroupDoc(existingSnap.id, existingSnap.data() as Record<string, unknown>);
  }

  const description = 'Official Smart kemet community for raising archaeological awareness.';
  try {
    const batch = writeBatch(db);
    batch.set(groupRef, {
      name: 'smart kemet',
      description,
      avatarColor: '#0E0059',
      avatarUrl: '',
      onlyAdminsCanSend: false,
      pinnedMessageId: '',
      pinnedMessageText: '',
      pinnedMessageSender: '',
      memberCount: 1,
      createdBy: user.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'groups', OFFICIAL_GROUP_ID, 'members', user.id), {
      userId: user.id,
      displayName: user.name.slice(0, 80),
      avatarColor: sanitizeHex(user.avatar.color),
      avatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      role: 'admin',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: OFFICIAL_GROUP_ID,
      name: 'smart kemet',
      description,
      avatar: { color: '#0E0059', imageUrl: null },
      memberIds: [user.id],
      adminIds: [user.id],
      memberCount: 1,
      onlyAdminsCanSend: false,
      pinnedMessageId: null,
      pinnedMessageText: null,
      pinnedMessageSender: null,
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${OFFICIAL_GROUP_ID}`);
  }
}

export async function requestToJoinOfficialGroupCloud(
  user: UserAccount,
  note?: string,
): Promise<void> {
  const path = `groups/${OFFICIAL_GROUP_ID}/joinRequests/${user.id}`;
  try {
    await setDoc(doc(db, 'groups', OFFICIAL_GROUP_ID, 'joinRequests', user.id), {
      userId: user.id,
      displayName: user.name.slice(0, 80),
      avatarColor: sanitizeHex(user.avatar.color),
      avatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      note: (note || '').trim().slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelJoinRequestCloud(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', OFFICIAL_GROUP_ID, 'joinRequests', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${OFFICIAL_GROUP_ID}/joinRequests/${uid}`);
  }
}

export function subscribeGroupJoinRequests(
  groupId: string,
  onRequests: (requests: GroupJoinRequest[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'groups', groupId, 'joinRequests'), orderBy('createdAt', 'asc'), limit(100)),
    (snap) => {
      onRequests(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: (d.userId as string) || docSnap.id,
            name: (d.displayName as string) || 'Member',
            avatar: {
              color: sanitizeHex(d.avatarColor as string),
              imageUrl: (d.avatarUrl as string) || null,
            },
            note: (d.note as string) || '',
            createdAt: timestampToIso(d.createdAt),
          };
        }),
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `groups/${groupId}/joinRequests`);
    },
  );
}

export async function approveJoinRequestCloud(
  groupId: string,
  request: GroupJoinRequest,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'groups', groupId, 'members', request.userId), {
      userId: request.userId,
      displayName: request.name.slice(0, 80),
      avatarColor: sanitizeHex(request.avatar.color),
      avatarUrl: (request.avatar.imageUrl || '').slice(0, 500000),
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'groups', groupId, 'joinRequests', request.userId));
    batch.update(doc(db, 'groups', groupId), {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}/joinRequests/${request.userId}`);
  }
}

export async function rejectJoinRequestCloud(groupId: string, userId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'joinRequests', userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/joinRequests/${userId}`);
  }
}

export async function updateMemberRoleCloud(
  groupId: string,
  userId: string,
  role: GroupRole,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'groups', groupId, 'members', userId), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/members/${userId}`);
  }
}

export async function removeGroupMemberCloud(groupId: string, userId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', groupId, 'members', userId));
    batch.update(doc(db, 'groups', groupId), {
      memberCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}/members/${userId}`);
  }
}

export async function leaveGroupCloud(groupId: string, uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'members', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/members/${uid}`);
  }
}

export async function updateGroupSettingsCloud(
  groupId: string,
  updates: {
    description?: string;
    onlyAdminsCanSend?: boolean;
    pinnedMessageId?: string;
    pinnedMessageText?: string;
    pinnedMessageSender?: string;
    avatar?: AvatarConfig;
  },
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.description !== undefined) {
    payload.description = updates.description.trim().slice(0, 300);
  }
  if (updates.onlyAdminsCanSend !== undefined) {
    payload.onlyAdminsCanSend = updates.onlyAdminsCanSend;
  }
  if (updates.pinnedMessageId !== undefined) {
    payload.pinnedMessageId = updates.pinnedMessageId.slice(0, 128);
  }
  if (updates.pinnedMessageText !== undefined) {
    payload.pinnedMessageText = updates.pinnedMessageText.slice(0, 300);
  }
  if (updates.pinnedMessageSender !== undefined) {
    payload.pinnedMessageSender = updates.pinnedMessageSender.slice(0, 80);
  }
  if (updates.avatar) {
    payload.avatarColor = sanitizeHex(updates.avatar.color);
    payload.avatarUrl = (updates.avatar.imageUrl || '').slice(0, 500000);
  }
  try {
    await updateDoc(doc(db, 'groups', groupId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export function subscribeGroupMembers(
  groupId: string,
  onMembers: (members: GroupMember[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'groups', groupId, 'members'), limit(200)),
    (snap) => {
      const list: GroupMember[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: (d.userId as string) || docSnap.id,
          name: (d.displayName as string) || 'Member',
          avatar: {
            color: sanitizeHex(d.avatarColor as string),
            imageUrl: (d.avatarUrl as string) || null,
          },
          role: d.role === 'admin' ? 'admin' : 'member',
          joinedAt: timestampToIso(d.joinedAt),
        };
      });
      list.sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      onMembers(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `groups/${groupId}/members`);
    },
  );
}

export function subscribeGroupMessages(
  groupId: string,
  onMessages: (messages: ChatMessage[], authors: Record<string, UserAccount>) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'groups', groupId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(250),
  );
  return onSnapshot(
    q,
    (snap) => {
      const authors: Record<string, UserAccount> = {};
      const messages: ChatMessage[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const senderId = d.senderId as string;
        authors[senderId] = {
          id: senderId,
          name: (d.senderName as string) || 'Member',
          email: '',
          avatar: {
            color: sanitizeHex(d.senderAvatarColor as string),
            imageUrl: (d.senderAvatarUrl as string) || null,
          },
          followingIds: [],
          savedPostIds: [],
          createdAt: timestampToIso(d.createdAt),
        };
        const mediaKind =
          d.mediaKind === 'image' || d.mediaKind === 'video' || d.mediaKind === 'audio'
            ? d.mediaKind
            : undefined;
        const reactions: Record<string, string> = {};
        if (d.reactions && typeof d.reactions === 'object') {
          for (const [k, v] of Object.entries(d.reactions as Record<string, unknown>)) {
            if (typeof v === 'string' && v) reactions[k] = v;
          }
        }
        const pollVotes: Record<string, number> = {};
        if (d.pollVotes && typeof d.pollVotes === 'object') {
          for (const [k, v] of Object.entries(d.pollVotes as Record<string, unknown>)) {
            if (typeof v === 'number') pollVotes[k] = v;
          }
        }
        return {
          id: docSnap.id,
          groupId,
          senderId,
          text: (d.text as string) || '',
          mediaKind,
          mediaId: (d.mediaId as string) || null,
          mediaUrl: (d.mediaUrl as string) || null,
          audioDurationSec: typeof d.audioDurationSec === 'number' ? d.audioDurationSec : undefined,
          pollQuestion: (d.pollQuestion as string) || null,
          pollOptions: Array.isArray(d.pollOptions)
            ? d.pollOptions.filter((o): o is string => typeof o === 'string')
            : undefined,
          pollVotes,
          replyToId: (d.replyToId as string) || null,
          replyToSender: (d.replyToSender as string) || null,
          replyToText: (d.replyToText as string) || null,
          edited: Boolean(d.edited),
          reactions,
          createdAt: timestampToIso(d.createdAt),
        };
      });
      onMessages(messages, authors);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `groups/${groupId}/messages`);
    },
  );
}

export async function sendGroupMessageCloud(
  groupId: string,
  user: UserAccount,
  input: {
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
  },
): Promise<void> {
  const messageId = makeDocId('msg');
  const payload: Record<string, unknown> = {
    senderId: user.id,
    senderName: user.name.slice(0, 80),
    senderAvatarColor: sanitizeHex(user.avatar.color),
    senderAvatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
    text: input.text.trim().slice(0, 2000),
    mediaKind: input.mediaKind || '',
    mediaId: input.mediaId || '',
    mediaUrl: (input.mediaUrl || '').slice(0, 2048),
    replyToId: (input.replyToId || '').slice(0, 128),
    replyToSender: (input.replyToSender || '').slice(0, 80),
    replyToText: (input.replyToText || '').slice(0, 240),
    edited: false,
    reactions: {},
    createdAt: serverTimestamp(),
  };
  if (input.mediaKind === 'audio') {
    payload.audioDurationSec = Math.min(300, Math.max(0, Math.round(input.audioDurationSec || 0)));
  }
  if (input.pollQuestion && input.pollOptions && input.pollOptions.length >= 2) {
    payload.pollQuestion = input.pollQuestion.trim().slice(0, 200);
    payload.pollOptions = input.pollOptions.map((o) => o.trim().slice(0, 100)).filter(Boolean).slice(0, 6);
    payload.pollVotes = {};
  }
  try {
    await setDoc(doc(db, 'groups', groupId, 'messages', messageId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/messages/${messageId}`);
  }
}

export async function voteGroupPollCloud(
  groupId: string,
  messageId: string,
  uid: string,
  optionIndex: number,
): Promise<void> {
  try {
    const fieldKey = `pollVotes.${uid}`;
    await updateDoc(doc(db, 'groups', groupId, 'messages', messageId), {
      [fieldKey]: optionIndex,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/messages/${messageId}`);
  }
}

export async function toggleMessageReactionCloud(
  groupId: string,
  messageId: string,
  uid: string,
  emoji: string,
  currentEmoji?: string,
): Promise<void> {
  try {
    const fieldKey = `reactions.${uid}`;
    await updateDoc(doc(db, 'groups', groupId, 'messages', messageId), {
      [fieldKey]: currentEmoji === emoji ? deleteField() : emoji,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/messages/${messageId}`);
  }
}

export async function editGroupMessageCloud(
  groupId: string,
  messageId: string,
  text: string,
): Promise<void> {
  const clean = text.trim().slice(0, 2000);
  if (!clean) return;
  try {
    await updateDoc(doc(db, 'groups', groupId, 'messages', messageId), {
      text: clean,
      edited: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/messages/${messageId}`);
  }
}

export async function deleteGroupMessageCloud(
  groupId: string,
  messageId: string,
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/messages/${messageId}`);
  }
}

// ---------- Notifications Inbox ----------

export async function createNotificationCloud(
  targetUid: string,
  actor: UserAccount,
  input: { type: NotificationType; postId?: string; text?: string },
): Promise<void> {
  if (!targetUid || targetUid === actor.id) return;
  const notifId = makeDocId('ntf');
  try {
    await setDoc(doc(db, 'privateUsers', targetUid, 'notifications', notifId), {
      type: input.type,
      actorId: actor.id,
      actorName: actor.name.slice(0, 80),
      actorAvatarColor: sanitizeHex(actor.avatar.color),
      actorAvatarUrl: (actor.avatar.imageUrl || '').slice(0, 500000),
      postId: (input.postId || '').slice(0, 128),
      text: (input.text || '').slice(0, 240),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Notifications are best-effort and must not block primary actions
  }
}

export function subscribeNotifications(
  uid: string,
  onChange: (items: NotificationItem[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'privateUsers', uid, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(40),
    ),
    (snap) => {
      onChange(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            type: (d.type as NotificationType) || 'like',
            actorId: (d.actorId as string) || '',
            actorName: (d.actorName as string) || 'Member',
            actorAvatar: {
              color: sanitizeHex(d.actorAvatarColor as string),
              imageUrl: (d.actorAvatarUrl as string) || null,
            },
            postId: (d.postId as string) || undefined,
            text: (d.text as string) || undefined,
            read: Boolean(d.read),
            createdAt: timestampToIso(d.createdAt),
          };
        }),
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `privateUsers/${uid}/notifications`);
    },
  );
}

export async function markAllNotificationsReadCloud(
  uid: string,
  items: NotificationItem[],
): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 30);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread) {
      batch.update(doc(db, 'privateUsers', uid, 'notifications', item.id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `privateUsers/${uid}/notifications`);
  }
}

// ---------- Community Events & Live RSVPs ----------

export function subscribeEvents(onChange: (events: CommunityEvent[]) => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'events'), orderBy('createdAt', 'desc'), limit(40)),
    (snap) => {
      onChange(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: (d.title as string) || '',
            description: (d.description as string) || '',
            location: (d.location as string) || '',
            eventDate: (d.eventDate as string) || '',
            createdBy: (d.createdBy as string) || '',
            createdByName: (d.createdByName as string) || 'Member',
            createdAt: timestampToIso(d.createdAt),
          };
        }),
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'events');
    },
  );
}

export async function createEventCloud(
  user: UserAccount,
  input: { title: string; description: string; location: string; eventDate: string },
): Promise<void> {
  const eventId = makeDocId('evt');
  try {
    await setDoc(doc(db, 'events', eventId), {
      title: input.title.trim().slice(0, 120),
      description: input.description.trim().slice(0, 800),
      location: input.location.trim().slice(0, 160),
      eventDate: input.eventDate.trim().slice(0, 64),
      createdBy: user.id,
      createdByName: user.name.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${eventId}`);
  }
}

export async function deleteEventCloud(eventId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `events/${eventId}`);
  }
}

export function subscribeEventRsvps(
  eventId: string,
  onChange: (uids: string[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'events', eventId, 'rsvps'), limit(200)),
    (snap) => {
      onChange(snap.docs.map((d) => d.id));
    },
    () => {
      // Non-fatal
    },
  );
}

export async function toggleEventRsvpCloud(
  eventId: string,
  uid: string,
  currentlyGoing: boolean,
): Promise<void> {
  const ref = doc(db, 'events', eventId, 'rsvps', uid);
  try {
    if (currentlyGoing) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, { userId: uid, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `events/${eventId}/rsvps/${uid}`);
  }
}

// ---------- Weekly Archaeological Quiz ----------

export function subscribeQuizQuestions(
  onChange: (questions: QuizQuestion[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'quizzes'), orderBy('createdAt', 'desc'), limit(30)),
    (snap) => {
      onChange(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            question: (d.question as string) || '',
            options: Array.isArray(d.options)
              ? d.options.filter((o): o is string => typeof o === 'string')
              : [],
            correctIndex: typeof d.correctIndex === 'number' ? d.correctIndex : 0,
            explanation: (d.explanation as string) || '',
            createdBy: (d.createdBy as string) || '',
            createdByName: (d.createdByName as string) || 'Member',
            createdAt: timestampToIso(d.createdAt),
          };
        }),
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'quizzes');
    },
  );
}

export async function createQuizQuestionCloud(
  user: UserAccount,
  input: { question: string; options: string[]; correctIndex: number; explanation: string },
): Promise<void> {
  const quizId = makeDocId('qz');
  const cleanOptions = input.options.map((o) => o.trim().slice(0, 120)).filter(Boolean).slice(0, 4);
  try {
    await setDoc(doc(db, 'quizzes', quizId), {
      question: input.question.trim().slice(0, 300),
      options: cleanOptions,
      correctIndex: Math.min(Math.max(0, input.correctIndex), Math.max(0, cleanOptions.length - 1)),
      explanation: input.explanation.trim().slice(0, 400),
      createdBy: user.id,
      createdByName: user.name.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quizzes/${quizId}`);
  }
}

export async function deleteQuizQuestionCloud(quizId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quizzes', quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quizzes/${quizId}`);
  }
}

export function subscribeQuizAnswers(
  quizId: string,
  onChange: (answers: Record<string, { selectedIndex: number; isCorrect: boolean }>) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'quizzes', quizId, 'answers'), limit(200)),
    (snap) => {
      const map: Record<string, { selectedIndex: number; isCorrect: boolean }> = {};
      for (const d of snap.docs) {
        const data = d.data();
        map[d.id] = {
          selectedIndex: typeof data.selectedIndex === 'number' ? data.selectedIndex : 0,
          isCorrect: Boolean(data.isCorrect),
        };
      }
      onChange(map);
    },
    () => {
      // Non-fatal
    },
  );
}

export async function submitQuizAnswerCloud(
  quizId: string,
  uid: string,
  selectedIndex: number,
  isCorrect: boolean,
): Promise<void> {
  try {
    await setDoc(doc(db, 'quizzes', quizId, 'answers', uid), {
      userId: uid,
      selectedIndex,
      isCorrect,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quizzes/${quizId}/answers/${uid}`);
  }
}

// ---------- Unique Live Video Calls & WebRTC Signaling ----------

export async function createCallRoomCloud(
  user: UserAccount,
  group?: { id: string; name: string },
): Promise<VideoCallRoom> {
  const code = makeCode(10);
  const link = buildInviteLink('call', code);
  try {
    await setDoc(doc(db, 'calls', code), {
      code,
      link,
      groupId: group?.id || '',
      groupName: (group?.name || '').slice(0, 80),
      createdBy: user.id,
      active: true,
      createdAt: serverTimestamp(),
    });
    return {
      id: code,
      code,
      link,
      groupId: group?.id,
      groupName: group?.name,
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `calls/${code}`);
  }
}

export async function resolveCallRoomCloud(rawLinkOrCode: string): Promise<VideoCallRoom | null> {
  const code = extractInviteCode(rawLinkOrCode).toLowerCase();
  if (!code || code.length < 6) return null;
  try {
    const snap = await getDoc(doc(db, 'calls', code));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      code,
      link: buildInviteLink('call', code),
      groupId: (d.groupId as string) || undefined,
      groupName: (d.groupName as string) || undefined,
      createdBy: d.createdBy as string,
      createdAt: timestampToIso(d.createdAt),
    };
  } catch {
    return null;
  }
}

export async function joinCallPresence(
  callCode: string,
  user: UserAccount,
  state: { micOn: boolean; camOn: boolean; screenSharing: boolean; handRaised: boolean },
): Promise<void> {
  try {
    await setDoc(doc(db, 'calls', callCode, 'participants', user.id), {
      userId: user.id,
      displayName: user.name.slice(0, 80),
      avatarColor: sanitizeHex(user.avatar.color),
      avatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      micOn: state.micOn,
      camOn: state.camOn,
      screenSharing: state.screenSharing,
      handRaised: state.handRaised,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `calls/${callCode}/participants/${user.id}`);
  }
}

export async function updateCallPresence(
  callCode: string,
  uid: string,
  state: { micOn: boolean; camOn: boolean; screenSharing: boolean; handRaised: boolean },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'calls', callCode, 'participants', uid), {
      micOn: state.micOn,
      camOn: state.camOn,
      screenSharing: state.screenSharing,
      handRaised: state.handRaised,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient leave races
  }
}

export async function leaveCallPresence(callCode: string, uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'calls', callCode, 'participants', uid));
  } catch {
    // Ignore if already removed
  }
}

export function subscribeCallParticipants(
  callCode: string,
  onParticipants: (list: CallParticipantPresence[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'calls', callCode, 'participants'), limit(16)),
    (snap) => {
      onParticipants(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: docSnap.id,
            displayName: (d.displayName as string) || 'Member',
            avatar: {
              color: sanitizeHex(d.avatarColor as string),
              imageUrl: (d.avatarUrl as string) || null,
            },
            micOn: Boolean(d.micOn),
            camOn: Boolean(d.camOn),
            screenSharing: Boolean(d.screenSharing),
            handRaised: Boolean(d.handRaised),
          };
        }),
      );
    },
    (error) => {
      // Suppress transient teardown errors when user leaves room
      if (auth.currentUser) {
        console.warn('Call participants listener:', error.message);
      }
    },
  );
}

export async function sendCallSignal(
  callCode: string,
  targetUid: string,
  fromUid: string,
  type: 'offer' | 'answer' | 'candidate',
  payload: unknown,
): Promise<void> {
  const signalId = makeDocId('sig');
  try {
    await setDoc(doc(db, 'calls', callCode, 'participants', targetUid, 'signals', signalId), {
      fromUid,
      type,
      payload: JSON.stringify(payload).slice(0, 32000),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Ignore signaling errors if peer left
  }
}

export function subscribeCallSignals(
  callCode: string,
  myUid: string,
  onSignal: (signal: CallSignalDoc) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'calls', callCode, 'participants', myUid, 'signals'),
      limit(50),
    ),
    (snap) => {
      for (const change of snap.docChanges()) {
        if (change.type !== 'added') continue;
        const d = change.doc.data();
        const sig: CallSignalDoc = {
          id: change.doc.id,
          fromUid: d.fromUid as string,
          type: d.type as 'offer' | 'answer' | 'candidate',
          payload: d.payload as string,
        };
        onSignal(sig);
        void deleteDoc(change.doc.ref).catch(() => {});
      }
    },
    () => {
      // Ignore teardown errors
    },
  );
}

export async function fetchPublicUsers(uids: string[]): Promise<Record<string, UserAccount>> {
  const result: Record<string, UserAccount> = {};
  await Promise.all(
    Array.from(new Set(uids))
      .slice(0, 30)
      .map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, 'publicUsers', uid));
          if (!snap.exists()) return;
          const d = snap.data();
          result[uid] = {
            id: uid,
            name: (d.displayName as string) || 'Member',
            email: '',
            avatar: {
              color: sanitizeHex(d.avatarColor as string),
              imageUrl: (d.avatarUrl as string) || null,
            },
            bio: (d.bio as string) || '',
            followingIds: [],
            savedPostIds: [],
            createdAt: timestampToIso(d.createdAt),
          };
        } catch {
          // Skip missing user docs
        }
      }),
  );
  return result;
}

export async function refreshPublicUserProfile(uid: string): Promise<UserAccount | null> {
  const map = await fetchPublicUsers([uid]);
  return map[uid] || null;
}

export async function safeGetDocsCount(path: string): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.size;
  } catch {
    return 0;
  }
}

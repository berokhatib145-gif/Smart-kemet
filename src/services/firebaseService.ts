import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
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
  doc,
  getDoc,
  getDocs,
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
  MediaKind,
  Post,
  PostComment,
  Story,
  UserAccount,
  VideoCallRoom,
} from './types';

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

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

export async function signUpWithEmailCloud(
  name: string,
  email: string,
  password: string,
  avatar: AvatarConfig,
): Promise<FirebaseUser> {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanName) throw new Error('ERR_NAME_REQUIRED');
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('ERR_INVALID_EMAIL');
  }
  if (password.length < 6) throw new Error('ERR_PASSWORD_LENGTH');

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await updateFirebaseProfile(cred.user, { displayName: cleanName });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Optional best-effort email verification
    }
    if (cred.user.emailVerified) {
      await ensureUserDocuments(cred.user, cleanName, avatar);
    }
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') throw new Error('ERR_EMAIL_AUTH_DISABLED');
    if (code === 'auth/email-already-in-use') throw new Error('ERR_EMAIL_EXISTS');
    if (code === 'auth/weak-password') throw new Error('ERR_PASSWORD_LENGTH');
    if (code === 'auth/invalid-email') throw new Error('ERR_INVALID_EMAIL');
    throw new Error('ERR_GENERIC');
  }
}

export async function signInWithEmailCloud(email: string, password: string): Promise<FirebaseUser> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('ERR_INVALID_EMAIL');
  }
  if (!password) throw new Error('ERR_PASSWORD_REQUIRED');

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    if (cred.user.emailVerified) {
      await ensureUserDocuments(cred.user);
    }
    return cred.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') throw new Error('ERR_EMAIL_AUTH_DISABLED');
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      throw new Error('ERR_INVALID_CREDENTIALS');
    }
    throw new Error('ERR_GENERIC');
  }
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

// ---------- User profiles (Split PII: publicUsers / privateUsers) ----------

export async function ensureUserDocuments(
  fbUser: FirebaseUser,
  overrideName?: string,
  overrideAvatar?: AvatarConfig,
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

  if (!pubSnap.exists() && fbUser.emailVerified) {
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
  }

  if (!privSnap.exists() && fbUser.emailVerified) {
    try {
      await setDoc(privateRef, {
        email: (fbUser.email || '').slice(0, 254),
        followingIds: [],
        savedPostIds: [],
        joinedGroupIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `privateUsers/${uid}`);
    }
  }

  const pubData = pubSnap.exists() ? pubSnap.data() : null;
  const privData = privSnap.exists() ? privSnap.data() : null;

  return {
    id: uid,
    name: (pubData?.displayName as string) || fallbackName,
    email: (privData?.email as string) || fbUser.email || '',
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
  onChange: (data: { followingIds: string[]; savedPostIds: string[]; joinedGroupIds: string[] }) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'privateUsers', uid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onChange({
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
  input: { text: string; mediaKind?: MediaKind; mediaId?: string | null; mediaUrl?: string | null },
): Promise<string> {
  const postId = makeDocId('pst');
  try {
    await setDoc(doc(db, 'posts', postId), {
      authorId: user.id,
      authorName: user.name.slice(0, 80),
      authorAvatarColor: sanitizeHex(user.avatar.color),
      authorAvatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      text: input.text.trim().slice(0, 3000),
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
  try {
    await updateDoc(doc(db, 'posts', postId), {
      text: text.trim().slice(0, 3000),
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

// ---------- Worldwide Groups & Unique Deep Links ----------

export async function loadGroupsByIds(groupIds: string[]): Promise<ChatGroup[]> {
  if (groupIds.length === 0) return [];
  const results: ChatGroup[] = [];
  await Promise.all(
    groupIds.slice(0, 50).map(async (gid) => {
      try {
        const snap = await getDoc(doc(db, 'groups', gid));
        if (!snap.exists()) return;
        const d = snap.data();
        const code = d.inviteCode as string;
        results.push({
          id: snap.id,
          name: (d.name as string) || 'Group',
          inviteCode: code,
          inviteLink: buildInviteLink('group', code),
          avatar: {
            color: sanitizeHex(d.avatarColor as string),
            imageUrl: (d.avatarUrl as string) || null,
          },
          memberIds: [],
          createdBy: d.createdBy as string,
          createdAt: timestampToIso(d.createdAt),
        });
      } catch {
        // Ignore deleted/inaccessible group IDs
      }
    }),
  );
  results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return results;
}

export async function createGroupCloud(
  user: UserAccount,
  input: { name: string; inviteCode?: string; avatar: AvatarConfig },
): Promise<ChatGroup> {
  const cleanName = input.name.trim().slice(0, 80);
  if (!cleanName) throw new Error('ERR_GROUP_NAME_REQUIRED');

  const groupId = makeDocId('grp');
  const inviteCode = (input.inviteCode || makeCode(10)).replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
  const safeCode = inviteCode.length >= 6 ? inviteCode : makeCode(10);
  const inviteLink = buildInviteLink('group', safeCode);
  const avatarColor = sanitizeHex(input.avatar.color);
  const avatarUrl = (input.avatar.imageUrl || '').slice(0, 500000);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'groups', groupId), {
      name: cleanName,
      inviteCode: safeCode,
      inviteLink,
      avatarColor,
      avatarUrl,
      createdBy: user.id,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'groupInvites', safeCode), {
      groupId,
      groupName: cleanName,
      avatarColor,
      createdBy: user.id,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'groups', groupId, 'members', user.id), {
      userId: user.id,
      displayName: user.name.slice(0, 80),
      avatarColor: sanitizeHex(user.avatar.color),
      avatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      inviteCode: safeCode,
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'privateUsers', user.id), {
      joinedGroupIds: arrayUnion(groupId),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: groupId,
      name: cleanName,
      inviteCode: safeCode,
      inviteLink,
      avatar: { color: avatarColor, imageUrl: avatarUrl || null },
      memberIds: [user.id],
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}`);
  }
}

export async function joinGroupByLinkCloud(rawLinkOrCode: string, user: UserAccount): Promise<ChatGroup> {
  const code = extractInviteCode(rawLinkOrCode).toLowerCase();
  if (!code || code.length < 6) throw new Error('ERR_INVALID_GROUP_LINK');

  const inviteSnap = await getDoc(doc(db, 'groupInvites', code));
  if (!inviteSnap.exists()) throw new Error('ERR_GROUP_NOT_FOUND');

  const inviteData = inviteSnap.data();
  const groupId = inviteData.groupId as string;
  const groupSnap = await getDoc(doc(db, 'groups', groupId));
  if (!groupSnap.exists()) throw new Error('ERR_GROUP_NOT_FOUND');

  const g = groupSnap.data();
  const memberRef = doc(db, 'groups', groupId, 'members', user.id);
  const memberSnap = await getDoc(memberRef);

  try {
    const batch = writeBatch(db);
    if (!memberSnap.exists()) {
      batch.set(memberRef, {
        userId: user.id,
        displayName: user.name.slice(0, 80),
        avatarColor: sanitizeHex(user.avatar.color),
        avatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
        inviteCode: code,
        joinedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'privateUsers', user.id), {
      joinedGroupIds: arrayUnion(groupId),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}/members/${user.id}`);
  }

  return {
    id: groupId,
    name: (g.name as string) || 'Group',
    inviteCode: code,
    inviteLink: buildInviteLink('group', code),
    avatar: {
      color: sanitizeHex(g.avatarColor as string),
      imageUrl: (g.avatarUrl as string) || null,
    },
    memberIds: [user.id],
    createdBy: g.createdBy as string,
    createdAt: timestampToIso(g.createdAt),
  };
}

export async function leaveGroupCloud(groupId: string, uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', groupId, 'members', uid));
    batch.update(doc(db, 'privateUsers', uid), {
      joinedGroupIds: arrayRemove(groupId),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}/members/${uid}`);
  }
}

export function subscribeGroupMembers(
  groupId: string,
  onMembers: (members: UserAccount[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'groups', groupId, 'members'), limit(100)),
    (snap) => {
      onMembers(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: (d.displayName as string) || 'Member',
            email: '',
            avatar: {
              color: sanitizeHex(d.avatarColor as string),
              imageUrl: (d.avatarUrl as string) || null,
            },
            followingIds: [],
            savedPostIds: [],
            createdAt: timestampToIso(d.joinedAt),
          };
        }),
      );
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
    limit(150),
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
        const mediaKind = d.mediaKind === 'image' || d.mediaKind === 'video' ? d.mediaKind : undefined;
        return {
          id: docSnap.id,
          groupId,
          senderId,
          text: (d.text as string) || '',
          mediaKind,
          mediaId: (d.mediaId as string) || null,
          mediaUrl: (d.mediaUrl as string) || null,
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
  input: { text: string; mediaKind?: MediaKind; mediaId?: string | null; mediaUrl?: string | null },
): Promise<void> {
  const messageId = makeDocId('msg');
  try {
    await setDoc(doc(db, 'groups', groupId, 'messages', messageId), {
      senderId: user.id,
      senderName: user.name.slice(0, 80),
      senderAvatarColor: sanitizeHex(user.avatar.color),
      senderAvatarUrl: (user.avatar.imageUrl || '').slice(0, 500000),
      text: input.text.trim().slice(0, 2000),
      mediaKind: input.mediaKind || '',
      mediaId: input.mediaId || '',
      mediaUrl: (input.mediaUrl || '').slice(0, 2048),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/messages/${messageId}`);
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

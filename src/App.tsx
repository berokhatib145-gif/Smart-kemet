import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Feather, Hash, Plus, Search, X } from 'lucide-react';
import { SplashScreen } from './components/SplashScreen';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { Drawer } from './components/Drawer';
import { StoriesRow } from './components/StoriesRow';
import { PostComposer } from './components/PostComposer';
import { CloudPostItem } from './components/CloudPostItem';
import { ProfileView } from './components/ProfileView';
import { MemberProfileView } from './components/MemberProfileView';
import { ChatHubView } from './components/ChatHubView';
import { GroupRoomView } from './components/GroupRoomView';
import { VideoCallView } from './components/VideoCallView';
import { AboutView, ActivitiesView, SavedPostsView } from './components/InfoViews';
import { Avatar } from './components/Avatar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { extractInviteTarget, type ParsedInviteTarget } from './services/config';
import { auth } from './services/firebase';
import {
  OFFICIAL_GROUP_ID,
  addCommentCloud,
  approveJoinRequestCloud,
  cancelJoinRequestCloud,
  createCallRoomCloud,
  createEventCloud,
  createNotificationCloud,
  createPostCloud,
  createQuizQuestionCloud,
  createStoryCloud,
  deleteEventCloud,
  deleteGroupMessageCloud,
  deletePostCloud,
  deleteQuizQuestionCloud,
  deleteStoryCloud,
  editGroupMessageCloud,
  ensureUserDocuments,
  initializeOfficialGroupCloud,
  leaveGroupCloud,
  markAllNotificationsReadCloud,
  markStoryViewedCloud,
  refreshPublicUserProfile,
  rejectJoinRequestCloud,
  removeGroupMemberCloud,
  requestToJoinOfficialGroupCloud,
  resolveCallRoomCloud,
  sendGroupMessageCloud,
  signInOrUpWithPasswordCloud,
  signInWithGoogleCloud,
  signOutCloud,
  subscribeActiveStories,
  subscribeEvents,
  subscribeGroupJoinRequests,
  subscribeGroupMembers,
  subscribeGroupMessages,
  subscribeMyGroupMembership,
  subscribeMyJoinRequest,
  subscribeNotifications,
  subscribeOfficialGroup,
  subscribePublicPosts,
  subscribeQuizQuestions,
  subscribeUserPrivateState,
  toggleFollowCloud,
  toggleLikePostCloud,
  toggleMessageReactionCloud,
  toggleSavePostCloud,
  updateGroupSettingsCloud,
  updateMemberRoleCloud,
  updatePostTextCloud,
  updateUserProfileCloud,
  voteGroupPollCloud,
} from './services/firebaseService';
import {
  POST_CATEGORIES,
  type AvatarConfig,
  type BackendStatus,
  type ChatGroup,
  type ChatMessage,
  type CommunityEvent,
  type GroupJoinRequest,
  type GroupMember,
  type GroupRole,
  type Language,
  type MediaKind,
  type NotificationItem,
  type Post,
  type PostCategory,
  type QuizQuestion,
  type ScreenRoute,
  type Story,
  type UserAccount,
  type VideoCallRoom,
} from './services/types';
import { TRANSLATIONS } from './i18n/translations';

const PENDING_INVITE_KEY = 'smart_kemet_pending_invite_v1';

const FIREBASE_STATUS: BackendStatus = {
  mode: 'firebase',
  isCloudConfigured: true,
  labelEn: 'Firebase cloud synced',
  labelAr: 'متصل بسحابة Firebase',
  missingEnvVars: [],
};

function readInitialInvite(): ParsedInviteTarget | null {
  try {
    const parsed = extractInviteTarget(window.location.href);
    if (parsed) {
      sessionStorage.setItem(PENDING_INVITE_KEY, JSON.stringify(parsed));
      return parsed;
    }
    const stored = sessionStorage.getItem(PENDING_INVITE_KEY);
    if (stored) return JSON.parse(stored) as ParsedInviteTarget;
  } catch {
    // Ignore storage/URL parse failures
  }
  return null;
}

function clearPendingInvite() {
  try {
    sessionStorage.removeItem(PENDING_INVITE_KEY);
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, '', '/');
    }
  } catch {
    // Ignore history API restrictions
  }
}

function SmartKemetApp() {
  const language: Language = 'en';
  const t = TRANSLATIONS.en;

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [posts, setPosts] = useState<Post[]>([]);
  const [postAuthors, setPostAuthors] = useState<Record<string, UserAccount>>({});
  const [stories, setStories] = useState<Story[]>([]);
  const [storyAuthors, setStoryAuthors] = useState<Record<string, UserAccount>>({});

  const [officialGroup, setOfficialGroup] = useState<ChatGroup | null>(null);
  const [officialGroupLoaded, setOfficialGroupLoaded] = useState(false);
  const [myMembership, setMyMembership] = useState<GroupMember | null>(null);
  const [myJoinRequest, setMyJoinRequest] = useState<GroupJoinRequest | null>(null);
  const [activeGroupMembers, setActiveGroupMembers] = useState<GroupMember[]>([]);
  const [groupJoinRequests, setGroupJoinRequests] = useState<GroupJoinRequest[]>([]);
  const [activeGroupMessages, setActiveGroupMessages] = useState<ChatMessage[]>([]);
  const [activeGroupMessageAuthors, setActiveGroupMessageAuthors] = useState<
    Record<string, UserAccount>
  >({});

  const [activeCallRoom, setActiveCallRoom] = useState<VideoCallRoom | null>(null);
  const [previousRouteBeforeCall, setPreviousRouteBeforeCall] = useState<ScreenRoute>('chat');

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [feedSearchQuery, setFeedSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PostCategory | ''>('');
  const [selectedHashtag, setSelectedHashtag] = useState<string>('');

  const [route, setRoute] = useState<ScreenRoute>('splash');
  const [splashDone, setSplashDone] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [layoutGuideEnabled, setLayoutGuideEnabled] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const pendingInviteRef = useRef<ParsedInviteTarget | null>(readInitialInvite());
  const handledInviteRef = useRef(false);

  // Lock document to English LTR
  useEffect(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  // Firebase Auth readiness gate
  useEffect(() => {
    let active = true;

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        if (active) {
          setCurrentUser(null);
          setPosts([]);
          setStories([]);
          setOfficialGroup(null);
          setOfficialGroupLoaded(false);
          setMyMembership(null);
          setMyJoinRequest(null);
          setGroupJoinRequests([]);
          setNotifications([]);
          setEvents([]);
          setQuizQuestions([]);
          setAuthReady(true);
        }
        return;
      }

      try {
        const account = await ensureUserDocuments(fbUser);
        if (active) setCurrentUser(account);
      } catch {
        if (active) setCurrentUser(null);
      } finally {
        if (active) setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Transition cleanly after splash finishes & auth resolves
  useEffect(() => {
    if (!splashDone || !authReady) return;
    if (route === 'splash') {
      setRoute(currentUser ? 'feed' : 'signin');
    } else if (!currentUser && route !== 'signin' && route !== 'signup') {
      setRoute('signin');
    } else if (currentUser && (route === 'signin' || route === 'signup')) {
      setRoute('feed');
    }
  }, [splashDone, authReady, currentUser, route]);

  // Live worldwide subscriptions (posts, 24h stories, private user state)
  const currentUid = currentUser?.id;
  useEffect(() => {
    if (!authReady || !currentUid) return;

    const unsubPosts = subscribePublicPosts((records) => {
      setPosts(records.map((r) => r.post));
      const map: Record<string, UserAccount> = {};
      for (const r of records) {
        map[r.author.id] = r.author;
      }
      setPostAuthors(map);
    });

    const unsubStories = subscribeActiveStories((records) => {
      setStories(records.map((r) => r.story));
      const map: Record<string, UserAccount> = {};
      for (const r of records) {
        map[r.author.id] = r.author;
      }
      setStoryAuthors(map);
    });

    const unsubPriv = subscribeUserPrivateState(currentUid, (priv) => {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              phone: priv.phone ?? prev.phone,
              followingIds: priv.followingIds,
              savedPostIds: priv.savedPostIds,
            }
          : prev,
      );
    });

    const unsubGroup = subscribeOfficialGroup((grp) => {
      setOfficialGroup(grp);
      setOfficialGroupLoaded(true);
    });

    const unsubMyMember = subscribeMyGroupMembership(currentUid, (member) => {
      setMyMembership(member);
    });

    const unsubMyRequest = subscribeMyJoinRequest(currentUid, (req) => {
      setMyJoinRequest(req);
    });

    const unsubNotifs = subscribeNotifications(currentUid, setNotifications);
    const unsubEvents = subscribeEvents(setEvents);
    const unsubQuizzes = subscribeQuizQuestions(setQuizQuestions);

    return () => {
      unsubPosts();
      unsubStories();
      unsubPriv();
      unsubGroup();
      unsubMyMember();
      unsubMyRequest();
      unsubNotifs();
      unsubEvents();
      unsubQuizzes();
    };
  }, [authReady, currentUid]);

  // Live admin join requests listener (only attached when current user is an admin)
  const isGroupAdmin = myMembership?.role === 'admin';
  useEffect(() => {
    if (!currentUid || !isGroupAdmin || !officialGroup) {
      setGroupJoinRequests([]);
      return;
    }
    return subscribeGroupJoinRequests(officialGroup.id, (reqs) => {
      setGroupJoinRequests(reqs);
    });
  }, [currentUid, isGroupAdmin, officialGroup?.id]);

  // Live group messages & members when inside the official smart kemet room
  const isGroupMember = Boolean(myMembership);
  useEffect(() => {
    if (route !== 'group' || !officialGroup || !isGroupMember || !currentUid) {
      setActiveGroupMembers([]);
      setActiveGroupMessages([]);
      setActiveGroupMessageAuthors({});
      return;
    }
    const unsubMembers = subscribeGroupMembers(officialGroup.id, (members) => {
      setActiveGroupMembers(members);
    });
    const unsubMessages = subscribeGroupMessages(officialGroup.id, (msgs, authors) => {
      setActiveGroupMessages(msgs);
      setActiveGroupMessageAuthors(authors);
    });
    return () => {
      unsubMembers();
      unsubMessages();
    };
  }, [route, officialGroup?.id, isGroupMember, currentUid]);

  // Kick cleanly back to Community Hub if removed from the group while inside
  useEffect(() => {
    if (route === 'group' && officialGroupLoaded && !isGroupMember) {
      setRoute('chat');
    }
  }, [route, officialGroupLoaded, isGroupMember]);

  // Auto-open deep-linked live video call room immediately after sign-in!
  useEffect(() => {
    if (!currentUser || !splashDone || handledInviteRef.current) return;
    const invite = pendingInviteRef.current;
    if (!invite) return;
    handledInviteRef.current = true;
    pendingInviteRef.current = null;
    clearPendingInvite();

    (async () => {
      if (invite.type === 'call') {
        const room = await resolveCallRoomCloud(invite.code);
        if (room) {
          setPreviousRouteBeforeCall('chat');
          setActiveCallRoom(room);
          setRoute('call');
        } else {
          showToast(t.errors.ERR_CALL_NOT_FOUND);
          setRoute('chat');
        }
      } else {
        setRoute('chat');
      }
    })();
  }, [currentUser, splashDone, showToast, t.errors]);

  // Periodically filter out expired stories (> 24h) locally without polling Firestore
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setStories((prev) =>
        prev.filter((s) => !s.expiresAt || new Date(s.expiresAt).getTime() > now),
      );
    }, 30 * 1000);
    return () => window.clearInterval(interval);
  }, []);

  const usersById = useMemo(() => {
    const map: Record<string, UserAccount> = {
      ...storyAuthors,
      ...postAuthors,
      ...activeGroupMessageAuthors,
    };
    for (const m of activeGroupMembers) {
      map[m.userId] = {
        id: m.userId,
        name: m.name,
        email: '',
        avatar: m.avatar,
        followingIds: [],
        savedPostIds: [],
        createdAt: m.joinedAt,
      };
    }
    if (currentUser) {
      map[currentUser.id] = currentUser;
    }
    return map;
  }, [storyAuthors, postAuthors, activeGroupMessageAuthors, activeGroupMembers, currentUser]);

  const groupsList = useMemo(() => {
    if (!officialGroup || !myMembership) return [];
    return [
      {
        ...officialGroup,
        memberIds:
          activeGroupMembers.length > 0
            ? activeGroupMembers.map((m) => m.userId)
            : [currentUser?.id || ''],
      },
    ];
  }, [officialGroup, myMembership, activeGroupMembers, currentUser?.id]);

  const filteredPosts = useMemo(() => {
    const q = feedSearchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (selectedCategory && post.category !== selectedCategory) return false;
      if (selectedHashtag) {
        const tag = selectedHashtag.toLowerCase();
        const inTags = (post.hashtags || []).includes(tag);
        const inText = post.text.toLowerCase().includes(`#${tag}`);
        if (!inTags && !inText) return false;
      }
      if (q) {
        const authorName = (usersById[post.authorId]?.name || '').toLowerCase();
        const inText = post.text.toLowerCase().includes(q);
        const inTags = (post.hashtags || []).some((tg) => tg.includes(q.replace(/^#/, '')));
        if (!inText && !authorName.includes(q) && !inTags) return false;
      }
      return true;
    });
  }, [posts, selectedCategory, selectedHashtag, feedSearchQuery, usersById]);

  const matchingMembers = useMemo(() => {
    const q = feedSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return Object.values(usersById)
      .filter((u) => u.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [feedSearchQuery, usersById]);

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    return usersById[selectedMemberId] || null;
  }, [selectedMemberId, usersById]);

  // Auth handlers
  const handleGoogleSignIn = async () => {
    const fbUser = await signInWithGoogleCloud();
    const account = await ensureUserDocuments(fbUser);
    setCurrentUser(account);
  };

  const handlePasswordAuth = async (input: {
    mode: 'signin' | 'signup';
    name?: string;
    email: string;
    password: string;
    avatar?: AvatarConfig;
  }) => {
    const fbUser = await signInOrUpWithPasswordCloud(input);
    const account = await ensureUserDocuments(fbUser, input.name, input.avatar);
    setCurrentUser(account);
  };

  const handleSignOut = async () => {
    await signOutCloud();
    setCurrentUser(null);
    setActiveCallRoom(null);
    setDrawerOpen(false);
    setRoute('signin');
  };

  // Profile handlers
  const handleUpdateProfile = async (updates: {
    name?: string;
    bio?: string;
    avatar?: AvatarConfig;
  }) => {
    if (!currentUser) return;
    await updateUserProfileCloud(currentUser.id, updates);
    const refreshed = await refreshPublicUserProfile(currentUser.id);
    if (refreshed) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              name: refreshed.name,
              bio: refreshed.bio,
              avatar: refreshed.avatar,
            }
          : prev,
      );
    }
  };

  // Story handlers (24h worldwide cloud sync)
  const handleCreateStory = async (input: {
    text: string;
    backgroundColor: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => {
    if (!currentUser) return;
    await createStoryCloud(currentUser, input);
  };

  const handleMarkStoryViewed = useCallback(
    (storyId: string) => {
      if (!currentUser) return;
      void markStoryViewedCloud(storyId, currentUser.id);
    },
    [currentUser],
  );

  const handleDeleteStory = async (storyId: string) => {
    if (!currentUser) return;
    await deleteStoryCloud(storyId);
  };

  // Post handlers (worldwide cloud sync)
  const handlePublishPost = async (input: {
    text: string;
    category?: PostCategory | '';
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => {
    if (!currentUser) return;
    await createPostCloud(currentUser, input);
  };

  const handleToggleLike = async (postId: string, currentlyLiked = false) => {
    if (!currentUser) return;
    await toggleLikePostCloud(postId, currentUser.id, currentlyLiked);
    if (!currentlyLiked) {
      const targetPost = posts.find((p) => p.id === postId);
      if (targetPost && targetPost.authorId !== currentUser.id) {
        void createNotificationCloud(targetPost.authorId, currentUser, {
          type: 'like',
          postId,
          text: targetPost.text.slice(0, 120),
        });
      }
    }
  };

  const handleToggleFollow = async (targetUserId: string) => {
    if (!currentUser) return;
    const currentlyFollowing = currentUser.followingIds.includes(targetUserId);
    await toggleFollowCloud(currentUser.id, targetUserId, currentlyFollowing);
    if (!currentlyFollowing && targetUserId !== currentUser.id) {
      void createNotificationCloud(targetUserId, currentUser, { type: 'follow' });
    }
  };

  const handleToggleSave = async (postId: string) => {
    if (!currentUser) return;
    const currentlySaved = currentUser.savedPostIds.includes(postId);
    await toggleSavePostCloud(currentUser.id, postId, currentlySaved);
  };

  const handleAddComment = async (postId: string, text: string) => {
    if (!currentUser) return;
    await addCommentCloud(postId, currentUser, text);
    const targetPost = posts.find((p) => p.id === postId);
    if (targetPost && targetPost.authorId !== currentUser.id) {
      void createNotificationCloud(targetPost.authorId, currentUser, {
        type: 'comment',
        postId,
        text: text.trim().slice(0, 120),
      });
    }
  };

  const handleUpdatePostText = async (postId: string, text: string) => {
    await updatePostTextCloud(postId, text);
    showToast(t.postUpdated);
  };

  const handleDeletePost = async (postId: string) => {
    await deletePostCloud(postId);
  };

  const handleSharePost = async (post: Post) => {
    const shareText = post.text
      ? `${post.text} — Smart kemet`
      : `Smart kemet post (${post.id})`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast(t.linkCopied);
    } catch {
      showToast(t.linkCopied);
    }
  };

  // Member profile, hashtags & notification handlers
  const handleOpenMember = useCallback(
    async (userId: string) => {
      if (!currentUser) return;
      if (userId === currentUser.id) {
        setRoute('profile');
        return;
      }
      setSelectedMemberId(userId);
      setRoute('member');
      if (!usersById[userId]) {
        const fetched = await refreshPublicUserProfile(userId);
        if (fetched) {
          setPostAuthors((prev) => ({ ...prev, [userId]: fetched }));
        }
      }
    },
    [currentUser, usersById],
  );

  const handleHashtagClick = useCallback((tag: string) => {
    setSelectedHashtag(tag.toLowerCase());
    setRoute('feed');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleMarkAllNotificationsRead = async () => {
    if (!currentUser) return;
    await markAllNotificationsReadCloud(currentUser.id, notifications);
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (item.type === 'join_request' || item.type === 'join_approved') {
      setRoute('chat');
    } else if (item.type === 'follow') {
      void handleOpenMember(item.actorId);
    } else {
      setRoute('feed');
    }
  };

  // Events & Quiz handlers
  const handleCreateEvent = async (input: {
    title: string;
    description: string;
    location: string;
    eventDate: string;
  }) => {
    if (!currentUser) return;
    await createEventCloud(currentUser, input);
    showToast('Event published');
  };

  const handleDeleteEvent = async (eventId: string) => {
    await deleteEventCloud(eventId);
    showToast('Event deleted');
  };

  const handleCreateQuiz = async (input: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }) => {
    if (!currentUser) return;
    await createQuizQuestionCloud(currentUser, input);
    showToast('Quiz question published');
  };

  const handleDeleteQuiz = async (quizId: string) => {
    await deleteQuizQuestionCloud(quizId);
    showToast('Quiz question deleted');
  };

  // Official smart kemet group handlers (admin-approved, WhatsApp-style)
  const handleInitializeGroup = async () => {
    if (!currentUser) return;
    const group = await initializeOfficialGroupCloud(currentUser);
    setOfficialGroup(group);
    showToast('smart kemet group is live');
  };

  const handleRequestToJoin = async (note: string) => {
    if (!currentUser) return;
    await requestToJoinOfficialGroupCloud(currentUser, note);
    if (officialGroup?.createdBy && officialGroup.createdBy !== currentUser.id) {
      void createNotificationCloud(officialGroup.createdBy, currentUser, {
        type: 'join_request',
        text: note.trim().slice(0, 120),
      });
    }
    showToast('Join request sent');
  };

  const handleCancelJoinRequest = async () => {
    if (!currentUser) return;
    await cancelJoinRequestCloud(currentUser.id);
    showToast('Join request cancelled');
  };

  const handleSendMessage = async (input: {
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
  }) => {
    if (!currentUser) return;
    await sendGroupMessageCloud(OFFICIAL_GROUP_ID, currentUser, input);
  };

  const handleVotePoll = async (messageId: string, optionIndex: number) => {
    if (!currentUser) return;
    await voteGroupPollCloud(OFFICIAL_GROUP_ID, messageId, currentUser.id, optionIndex);
  };

  const handleToggleReaction = async (
    messageId: string,
    emoji: string,
    currentEmoji?: string,
  ) => {
    if (!currentUser) return;
    await toggleMessageReactionCloud(OFFICIAL_GROUP_ID, messageId, currentUser.id, emoji, currentEmoji);
  };

  const handleEditMessage = async (messageId: string, text: string) => {
    await editGroupMessageCloud(OFFICIAL_GROUP_ID, messageId, text);
  };

  const handleDeleteMessage = async (messageId: string) => {
    await deleteGroupMessageCloud(OFFICIAL_GROUP_ID, messageId);
  };

  const handlePinMessage = async (msg: ChatMessage | null) => {
    if (!msg) {
      await updateGroupSettingsCloud(OFFICIAL_GROUP_ID, {
        pinnedMessageId: '',
        pinnedMessageText: '',
        pinnedMessageSender: '',
      });
      showToast('Message unpinned');
      return;
    }
    const senderName = usersById[msg.senderId]?.name || 'Member';
    await updateGroupSettingsCloud(OFFICIAL_GROUP_ID, {
      pinnedMessageId: msg.id,
      pinnedMessageText: (
        msg.text ||
        msg.pollQuestion ||
        (msg.mediaKind === 'audio' ? 'Voice note' : msg.mediaKind) ||
        'Pinned message'
      ).slice(0, 300),
      pinnedMessageSender: senderName.slice(0, 80),
    });
    showToast('Message pinned');
  };

  const handleApproveRequest = async (req: GroupJoinRequest) => {
    await approveJoinRequestCloud(OFFICIAL_GROUP_ID, req);
    if (currentUser) {
      void createNotificationCloud(req.userId, currentUser, {
        type: 'join_approved',
        text: 'Welcome to smart kemet!',
      });
    }
    showToast(`${req.name} joined smart kemet`);
  };

  const handleRejectRequest = async (userId: string) => {
    await rejectJoinRequestCloud(OFFICIAL_GROUP_ID, userId);
    showToast('Request declined');
  };

  const handleUpdateMemberRole = async (userId: string, role: GroupRole) => {
    await updateMemberRoleCloud(OFFICIAL_GROUP_ID, userId, role);
    showToast(role === 'admin' ? 'Promoted to admin' : 'Admin role removed');
  };

  const handleRemoveMember = async (userId: string) => {
    await removeGroupMemberCloud(OFFICIAL_GROUP_ID, userId);
    showToast('Member removed');
  };

  const handleUpdateGroupSettings = async (updates: {
    description?: string;
    onlyAdminsCanSend?: boolean;
  }) => {
    await updateGroupSettingsCloud(OFFICIAL_GROUP_ID, updates);
    showToast('Group updated');
  };

  const handleLeaveGroup = async () => {
    if (!currentUser) return;
    await leaveGroupCloud(OFFICIAL_GROUP_ID, currentUser.id);
    setRoute('chat');
    showToast('Left smart kemet');
  };

  // Unique Live Video Call handlers
  const handleCreateCall = async (group?: { id: string; name: string }) => {
    if (!currentUser) return;
    const room = await createCallRoomCloud(currentUser, group);
    setPreviousRouteBeforeCall(route === 'group' ? 'group' : 'chat');
    setActiveCallRoom(room);
    setRoute('call');
  };

  const handleJoinCallByLink = async (rawLink: string) => {
    const room = await resolveCallRoomCloud(rawLink);
    if (!room) {
      throw new Error('ERR_CALL_NOT_FOUND');
    }
    setPreviousRouteBeforeCall('chat');
    setActiveCallRoom(room);
    setRoute('call');
  };

  const handleHangUp = () => {
    setActiveCallRoom(null);
    setRoute(previousRouteBeforeCall);
  };

  // Splash Screen
  if (route === 'splash') {
    return (
      <SplashScreen
        language={language}
        onComplete={() => setSplashDone(true)}
      />
    );
  }

  // Auth Screens
  if (!currentUser || route === 'signin' || route === 'signup') {
    return (
      <AuthScreen
        mode={route === 'signup' ? 'signup' : 'signin'}
        language={language}
        backendStatus={FIREBASE_STATUS}
        onSwitchMode={(next) => setRoute(next)}
        onGoogleSignIn={handleGoogleSignIn}
        onPasswordAuth={handlePasswordAuth}
      />
    );
  }

  // Dedicated full-screen Live Video Call Room
  if (route === 'call' && activeCallRoom) {
    return (
      <>
        <VideoCallView
          language={language}
          room={activeCallRoom}
          user={currentUser}
          onHangUp={handleHangUp}
          onNotify={showToast}
        />
        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#F5F2EF] text-[#0D0052] text-xs font-bold shadow-xl animate-smke-pop">
            {toast}
          </div>
        )}
      </>
    );
  }

  // Dedicated full-screen WhatsApp-style official smart kemet Group Chat Room
  if (route === 'group' && officialGroup && isGroupMember) {
    return (
      <>
        <GroupRoomView
          language={language}
          group={officialGroup}
          members={activeGroupMembers}
          joinRequests={groupJoinRequests}
          messages={activeGroupMessages}
          currentUser={currentUser}
          usersById={usersById}
          isAdmin={isGroupAdmin}
          onBack={() => setRoute('chat')}
          onStartVideoCall={() =>
            handleCreateCall({ id: officialGroup.id, name: officialGroup.name })
          }
          onSendMessage={handleSendMessage}
          onVotePoll={handleVotePoll}
          onToggleReaction={handleToggleReaction}
          onEditMessage={handleEditMessage}
          onDeleteMessage={handleDeleteMessage}
          onPinMessage={handlePinMessage}
          onApproveRequest={handleApproveRequest}
          onRejectRequest={handleRejectRequest}
          onUpdateMemberRole={handleUpdateMemberRole}
          onRemoveMember={handleRemoveMember}
          onUpdateGroupSettings={handleUpdateGroupSettings}
          onLeaveGroup={handleLeaveGroup}
          onOpenMember={handleOpenMember}
        />
        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#F5F2EF] text-[#0D0052] text-xs font-bold shadow-xl animate-smke-pop">
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-dvh kemet-canvas flex flex-col">
      <TopBar
        language={language}
        notifications={notifications}
        onLogoClick={() => setRoute('feed')}
        onOpenDrawer={() => setDrawerOpen(true)}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onNotificationClick={handleNotificationClick}
      />

      {layoutGuideEnabled && (
        <div className="max-w-3xl w-full mx-auto px-4 sm:px-6 pt-2">
          <div className="rounded-full bg-[#E6B84D]/15 border border-[#E6B84D]/50 text-[#E6B84D] text-[11px] font-medium px-3 py-1 text-center">
            {t.layoutGuideActive}
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-5 pb-14">
        {route === 'feed' && (
          <div className="space-y-5 animate-smke-fade-up">
            <StoriesRow
              language={language}
              currentUser={currentUser}
              usersById={usersById}
              stories={stories}
              layoutGuideEnabled={layoutGuideEnabled}
              onCreateStory={handleCreateStory}
              onMarkViewed={handleMarkStoryViewed}
              onDeleteStory={handleDeleteStory}
            />

            <PostComposer
              language={language}
              user={currentUser}
              layoutGuideEnabled={layoutGuideEnabled}
              onPublish={handlePublishPost}
            />

            {/* Feed Search & Category Filter Bar */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#F5F2EF]/50 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
                <input
                  type="text"
                  value={feedSearchQuery}
                  onChange={(e) => setFeedSearchQuery(e.target.value)}
                  placeholder="Search posts, #hashtags, or members..."
                  className="kemet-input w-full h-11 rounded-full ps-11 pe-10 text-xs sm:text-sm"
                />
                {feedSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setFeedSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 -translate-y-1/2 end-3 w-7 h-7 rounded-full text-[#F5F2EF]/60 hover:text-white inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Matching Member Chips while searching */}
              {matchingMembers.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {matchingMembers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => void handleOpenMember(member.id)}
                      className="rounded-full bg-[#2C2066]/90 hover:bg-[#3A2B80] border border-[#F5F2EF]/15 ps-1.5 pe-3 py-1 inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
                    >
                      <Avatar name={member.name} avatar={member.avatar} size="xs" />
                      <span className="text-xs font-semibold text-white whitespace-nowrap">
                        {member.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Category Filter Chips + Active Hashtag */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {selectedHashtag && (
                  <button
                    type="button"
                    onClick={() => setSelectedHashtag('')}
                    className="px-3 py-1.5 rounded-full bg-[#E6B84D] text-[#0D0052] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Hash className="w-3 h-3" />
                    <span>{selectedHashtag}</span>
                    <X className="w-3 h-3 ms-0.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCategory('')}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    !selectedCategory
                      ? 'bg-[#F5F2EF] text-[#0D0052]'
                      : 'bg-[#2C2066]/70 text-[#F5F2EF]/80 hover:text-white'
                  }`}
                >
                  All
                </button>
                {POST_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(active ? '' : cat.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F5F2EF] text-[#0D0052]'
                          : 'bg-[#2C2066]/70 text-[#F5F2EF]/80 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {posts.length === 0 ? (
              <section className="rounded-[30px] kemet-card-solid px-6 py-16 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#0A0042] text-[#F5F2EF] inline-flex items-center justify-center mb-1">
                  <Feather className="w-5 h-5" />
                </div>
                <h2 className="font-display font-bold text-xl text-white">
                  {t.noPostsTitle}
                </h2>
                <p className="text-sm text-[#F5F2EF]/72 max-w-sm leading-relaxed">
                  {t.noPostsDesc}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const input = document.querySelector<HTMLInputElement>(
                      'form input[type="text"]',
                    );
                    input?.focus();
                  }}
                  className="mt-2 min-h-[44px] px-6 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>{t.publishFirstPost}</span>
                </button>
              </section>
            ) : filteredPosts.length === 0 ? (
              <section className="rounded-[26px] kemet-card-solid px-6 py-12 text-center space-y-2.5">
                <Search className="w-6 h-6 mx-auto text-[#F5F2EF]/50" />
                <p className="font-display font-semibold text-base text-white">
                  No matching posts
                </p>
                <p className="text-xs text-[#F5F2EF]/65">
                  Try clearing your search or choosing another category.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFeedSearchQuery('');
                    setSelectedCategory('');
                    setSelectedHashtag('');
                  }}
                  className="mt-1 px-4 py-2 rounded-full bg-[#F5F2EF] text-[#0D0052] text-xs font-bold cursor-pointer"
                >
                  Reset filters
                </button>
              </section>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const author = usersById[post.authorId];
                  if (!author) return null;
                  return (
                    <CloudPostItem
                      key={post.id}
                      language={language}
                      post={post}
                      author={author}
                      currentUser={currentUser}
                      usersById={usersById}
                      layoutGuideEnabled={layoutGuideEnabled}
                      onToggleLike={handleToggleLike}
                      onToggleFollow={handleToggleFollow}
                      onToggleSave={handleToggleSave}
                      onAddComment={handleAddComment}
                      onUpdateText={handleUpdatePostText}
                      onDelete={handleDeletePost}
                      onShare={handleSharePost}
                      onOpenMember={(uid) => void handleOpenMember(uid)}
                      onHashtagClick={handleHashtagClick}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {route === 'profile' && (
          <ProfileView
            language={language}
            user={currentUser}
            usersById={usersById}
            posts={posts}
            layoutGuideEnabled={layoutGuideEnabled}
            onUpdateProfile={handleUpdateProfile}
            onPublishPost={handlePublishPost}
            onToggleLike={handleToggleLike}
            onToggleFollow={handleToggleFollow}
            onToggleSave={handleToggleSave}
            onAddComment={handleAddComment}
            onUpdatePostText={handleUpdatePostText}
            onDeletePost={handleDeletePost}
            onSharePost={handleSharePost}
          />
        )}

        {route === 'member' && selectedMember && (
          <MemberProfileView
            language={language}
            member={selectedMember}
            currentUser={currentUser}
            usersById={usersById}
            posts={posts}
            onBack={() => setRoute('feed')}
            onToggleFollow={handleToggleFollow}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
            onAddComment={handleAddComment}
            onUpdatePostText={handleUpdatePostText}
            onDeletePost={handleDeletePost}
            onSharePost={handleSharePost}
            onOpenMember={(uid) => void handleOpenMember(uid)}
            onHashtagClick={handleHashtagClick}
          />
        )}

        {route === 'chat' && (
          <ChatHubView
            language={language}
            officialGroup={officialGroup}
            groupLoaded={officialGroupLoaded}
            myMembership={myMembership}
            myJoinRequest={myJoinRequest}
            pendingRequestsCount={groupJoinRequests.length}
            layoutGuideEnabled={layoutGuideEnabled}
            onInitializeGroup={handleInitializeGroup}
            onRequestToJoin={handleRequestToJoin}
            onCancelJoinRequest={handleCancelJoinRequest}
            onOpenGroup={() => setRoute('group')}
            onCreateCall={() => handleCreateCall()}
            onJoinCallByLink={handleJoinCallByLink}
          />
        )}

        {route === 'about' && (
          <AboutView language={language} backendStatus={FIREBASE_STATUS} />
        )}

        {route === 'activities' && (
          <ActivitiesView
            language={language}
            user={currentUser}
            posts={posts}
            stories={stories}
            groups={groupsList}
            events={events}
            quizQuestions={quizQuestions}
            onCreateEvent={handleCreateEvent}
            onDeleteEvent={handleDeleteEvent}
            onCreateQuiz={handleCreateQuiz}
            onDeleteQuiz={handleDeleteQuiz}
            onOpenMember={(uid) => void handleOpenMember(uid)}
          />
        )}

        {route === 'saved' && (
          <SavedPostsView
            language={language}
            currentUser={currentUser}
            usersById={usersById}
            posts={posts}
            onToggleLike={handleToggleLike}
            onToggleFollow={handleToggleFollow}
            onToggleSave={handleToggleSave}
            onAddComment={handleAddComment}
            onUpdatePostText={handleUpdatePostText}
            onDeletePost={handleDeletePost}
            onSharePost={handleSharePost}
            onOpenMember={(uid) => void handleOpenMember(uid)}
            onHashtagClick={handleHashtagClick}
          />
        )}
      </main>

      <Drawer
        open={drawerOpen}
        language={language}
        user={currentUser}
        activeRoute={route}
        backendStatus={FIREBASE_STATUS}
        layoutGuideEnabled={layoutGuideEnabled}
        onClose={() => setDrawerOpen(false)}
        onNavigate={(next) => setRoute(next)}
        onToggleLayoutGuide={() => setLayoutGuideEnabled((v) => !v)}
        onSignOut={handleSignOut}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#F5F2EF] text-[#0D0052] text-xs font-bold shadow-2xl animate-smke-pop"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SmartKemetApp />
    </ErrorBoundary>
  );
}

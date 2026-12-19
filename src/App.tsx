import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Feather, Plus } from 'lucide-react';
import { SplashScreen } from './components/SplashScreen';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { Drawer } from './components/Drawer';
import { StoriesRow } from './components/StoriesRow';
import { PostComposer } from './components/PostComposer';
import { CloudPostItem } from './components/CloudPostItem';
import { ProfileView } from './components/ProfileView';
import { ChatHubView } from './components/ChatHubView';
import { GroupRoomView } from './components/GroupRoomView';
import { VideoCallView } from './components/VideoCallView';
import { AboutView, ActivitiesView, SavedPostsView } from './components/InfoViews';
import { ErrorBoundary } from './components/ErrorBoundary';
import { extractInviteTarget, type ParsedInviteTarget } from './services/config';
import { auth } from './services/firebase';
import {
  addCommentCloud,
  createCallRoomCloud,
  createGroupCloud,
  createPostCloud,
  createStoryCloud,
  deletePostCloud,
  deleteStoryCloud,
  ensureUserDocuments,
  joinGroupByLinkCloud,
  leaveGroupCloud,
  loadGroupsByIds,
  markStoryViewedCloud,
  refreshPublicUserProfile,
  resolveCallRoomCloud,
  sendGroupMessageCloud,
  signInWithEmailCloud,
  signInWithGoogleCloud,
  signOutCloud,
  signUpWithEmailCloud,
  subscribeActiveStories,
  subscribeGroupMembers,
  subscribeGroupMessages,
  subscribePublicPosts,
  subscribeUserPrivateState,
  toggleFollowCloud,
  toggleLikePostCloud,
  toggleSavePostCloud,
  updatePostTextCloud,
  updateUserProfileCloud,
} from './services/firebaseService';
import type {
  AvatarConfig,
  BackendStatus,
  ChatGroup,
  ChatMessage,
  Language,
  MediaKind,
  Post,
  ScreenRoute,
  Story,
  UserAccount,
  VideoCallRoom,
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
  const [joinedGroupIds, setJoinedGroupIds] = useState<string[]>([]);

  const [posts, setPosts] = useState<Post[]>([]);
  const [postAuthors, setPostAuthors] = useState<Record<string, UserAccount>>({});
  const [stories, setStories] = useState<Story[]>([]);
  const [storyAuthors, setStoryAuthors] = useState<Record<string, UserAccount>>({});

  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeGroupMembers, setActiveGroupMembers] = useState<UserAccount[]>([]);
  const [activeGroupMessages, setActiveGroupMessages] = useState<ChatMessage[]>([]);
  const [activeGroupMessageAuthors, setActiveGroupMessageAuthors] = useState<
    Record<string, UserAccount>
  >({});

  const [activeCallRoom, setActiveCallRoom] = useState<VideoCallRoom | null>(null);
  const [previousRouteBeforeCall, setPreviousRouteBeforeCall] = useState<ScreenRoute>('chat');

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
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setJoinedGroupIds([]);
        setPosts([]);
        setStories([]);
        setGroups([]);
        setAuthReady(true);
        return;
      }

      if (!fbUser.emailVerified) {
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const account = await ensureUserDocuments(fbUser);
        setCurrentUser(account);
      } catch {
        setCurrentUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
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
      setJoinedGroupIds(priv.joinedGroupIds);
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              followingIds: priv.followingIds,
              savedPostIds: priv.savedPostIds,
            }
          : prev,
      );
    });

    return () => {
      unsubPosts();
      unsubStories();
      unsubPriv();
    };
  }, [authReady, currentUid]);

  // Refresh joined group docs whenever joinedGroupIds changes
  const joinedGroupsKey = joinedGroupIds.join(',');
  useEffect(() => {
    if (!currentUid) {
      setGroups([]);
      return;
    }
    if (joinedGroupIds.length === 0) {
      setGroups([]);
      return;
    }
    let cancelled = false;
    loadGroupsByIds(joinedGroupIds).then((loaded) => {
      if (!cancelled) setGroups(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUid, joinedGroupsKey]);

  // Live group messages & members when inside a specific group room
  useEffect(() => {
    if (route !== 'group' || !activeGroupId || !currentUid) {
      setActiveGroupMembers([]);
      setActiveGroupMessages([]);
      setActiveGroupMessageAuthors({});
      return;
    }
    const unsubMembers = subscribeGroupMembers(activeGroupId, (members) => {
      setActiveGroupMembers(members);
    });
    const unsubMessages = subscribeGroupMessages(activeGroupId, (msgs, authors) => {
      setActiveGroupMessages(msgs);
      setActiveGroupMessageAuthors(authors);
    });
    return () => {
      unsubMembers();
      unsubMessages();
    };
  }, [route, activeGroupId, currentUid]);

  // Auto-open deep-linked group or video call room immediately after sign-in!
  useEffect(() => {
    if (!currentUser || !splashDone || handledInviteRef.current) return;
    const invite = pendingInviteRef.current;
    if (!invite) return;
    handledInviteRef.current = true;
    pendingInviteRef.current = null;
    clearPendingInvite();

    (async () => {
      if (invite.type === 'group') {
        try {
          const group = await joinGroupByLinkCloud(invite.code, currentUser);
          setGroups((prev) => (prev.some((g) => g.id === group.id) ? prev : [group, ...prev]));
          setActiveGroupId(group.id);
          setRoute('group');
          showToast(`Joined ${group.name}`);
        } catch (err) {
          const code = err instanceof Error ? err.message : 'ERR_GROUP_NOT_FOUND';
          showToast(t.errors[code] || t.errors.ERR_GROUP_NOT_FOUND);
          setRoute('chat');
        }
      } else if (invite.type === 'call') {
        const room = await resolveCallRoomCloud(invite.code);
        if (room) {
          setPreviousRouteBeforeCall('chat');
          setActiveCallRoom(room);
          setRoute('call');
        } else {
          showToast(t.errors.ERR_CALL_NOT_FOUND);
          setRoute('chat');
        }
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
      map[m.id] = m;
    }
    if (currentUser) {
      map[currentUser.id] = currentUser;
    }
    return map;
  }, [storyAuthors, postAuthors, activeGroupMessageAuthors, activeGroupMembers, currentUser]);

  const activeGroup = useMemo(() => {
    if (!activeGroupId) return null;
    const found = groups.find((g) => g.id === activeGroupId);
    if (!found) return null;
    if (activeGroupMembers.length > 0) {
      return { ...found, memberIds: activeGroupMembers.map((m) => m.id) };
    }
    return found;
  }, [activeGroupId, groups, activeGroupMembers]);

  // Auth handlers
  const handleGoogleSignIn = async () => {
    const fbUser = await signInWithGoogleCloud();
    const account = await ensureUserDocuments(fbUser);
    setCurrentUser(account);
  };

  const handleSignIn = async (email: string, password: string) => {
    const fbUser = await signInWithEmailCloud(email, password);
    if (!fbUser.emailVerified) {
      throw new Error('ERR_VERIFY_EMAIL');
    }
    const account = await ensureUserDocuments(fbUser);
    setCurrentUser(account);
  };

  const handleSignUp = async (
    name: string,
    email: string,
    password: string,
    avatar: AvatarConfig,
  ) => {
    const fbUser = await signUpWithEmailCloud(name, email, password, avatar);
    if (!fbUser.emailVerified) {
      throw new Error('ERR_VERIFY_EMAIL');
    }
    const account = await ensureUserDocuments(fbUser, name, avatar);
    setCurrentUser(account);
  };

  const handleSignOut = async () => {
    await signOutCloud();
    setCurrentUser(null);
    setActiveGroupId(null);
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
  };

  const handleToggleFollow = async (targetUserId: string) => {
    if (!currentUser) return;
    const currentlyFollowing = currentUser.followingIds.includes(targetUserId);
    await toggleFollowCloud(currentUser.id, targetUserId, currentlyFollowing);
  };

  const handleToggleSave = async (postId: string) => {
    if (!currentUser) return;
    const currentlySaved = currentUser.savedPostIds.includes(postId);
    await toggleSavePostCloud(currentUser.id, postId, currentlySaved);
  };

  const handleAddComment = async (postId: string, text: string) => {
    if (!currentUser) return;
    await addCommentCloud(postId, currentUser, text);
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

  // Chat & Unique Group Deep Link handlers
  const handleCreateGroup = async (input: {
    name: string;
    inviteCode: string;
    avatar: AvatarConfig;
  }) => {
    if (!currentUser) return;
    const group = await createGroupCloud(currentUser, input);
    setGroups((prev) => (prev.some((g) => g.id === group.id) ? prev : [group, ...prev]));
    setActiveGroupId(group.id);
    setRoute('group');
  };

  const handleJoinGroupByLink = async (rawLink: string) => {
    if (!currentUser) return;
    const group = await joinGroupByLinkCloud(rawLink, currentUser);
    setGroups((prev) => (prev.some((g) => g.id === group.id) ? prev : [group, ...prev]));
    setActiveGroupId(group.id);
    setRoute('group');
  };

  const handleSendMessage = async (input: {
    text: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => {
    if (!currentUser || !activeGroup) return;
    await sendGroupMessageCloud(activeGroup.id, currentUser, input);
  };

  const handleLeaveGroup = async () => {
    if (!currentUser || !activeGroup) return;
    await leaveGroupCloud(activeGroup.id, currentUser.id);
    setGroups((prev) => prev.filter((g) => g.id !== activeGroup.id));
    setActiveGroupId(null);
    setRoute('chat');
  };

  const handleCopyInviteLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      showToast(t.linkCopied);
    } catch {
      showToast(link);
    }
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
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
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

  // Dedicated full-screen Group Chat Room
  if (route === 'group' && activeGroup) {
    return (
      <>
        <GroupRoomView
          language={language}
          group={activeGroup}
          messages={activeGroupMessages}
          currentUser={currentUser}
          usersById={usersById}
          onBack={() => setRoute('chat')}
          onStartVideoCall={() =>
            handleCreateCall({ id: activeGroup.id, name: activeGroup.name })
          }
          onSendMessage={handleSendMessage}
          onLeaveGroup={handleLeaveGroup}
          onCopyInviteLink={handleCopyInviteLink}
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
        onLogoClick={() => setRoute('feed')}
        onOpenDrawer={() => setDrawerOpen(true)}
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
            ) : (
              <div className="space-y-4">
                {posts.map((post) => {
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

        {route === 'chat' && (
          <ChatHubView
            language={language}
            groups={groups}
            layoutGuideEnabled={layoutGuideEnabled}
            onJoinGroupByLink={handleJoinGroupByLink}
            onCreateGroup={handleCreateGroup}
            onOpenGroup={(groupId) => {
              setActiveGroupId(groupId);
              setRoute('group');
            }}
            onCreateCall={() => handleCreateCall()}
            onJoinCallByLink={handleJoinCallByLink}
            onNotify={showToast}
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
            groups={groups}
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

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Feather, Plus } from 'lucide-react';
import { SplashScreen } from './components/SplashScreen';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { Drawer } from './components/Drawer';
import { StoriesRow } from './components/StoriesRow';
import { PostComposer } from './components/PostComposer';
import { PostCard } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { ChatHubView } from './components/ChatHubView';
import { GroupRoomView } from './components/GroupRoomView';
import { VideoCallView } from './components/VideoCallView';
import { AboutView, ActivitiesView, SavedPostsView } from './components/InfoViews';
import { backend } from './services/backendAdapter';
import type { SmartKemetSnapshot } from './services/backendAdapter';
import type {
  AvatarConfig,
  Language,
  MediaKind,
  Post,
  ScreenRoute,
  UserAccount,
  VideoCallRoom,
} from './services/types';
import { TRANSLATIONS } from './i18n/translations';

export default function App() {
  const language: Language = 'en';
  const [snapshot, setSnapshot] = useState<SmartKemetSnapshot>(() => backend.loadSnapshot());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    backend.getCurrentSessionUserId(),
  );
  const [route, setRoute] = useState<ScreenRoute>('splash');
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeCallRoom, setActiveCallRoom] = useState<VideoCallRoom | null>(null);
  const [previousRouteBeforeCall, setPreviousRouteBeforeCall] = useState<ScreenRoute>('chat');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [layoutGuideEnabled, setLayoutGuideEnabled] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const backendStatus = useMemo(() => backend.getStatus(), []);
  const t = TRANSLATIONS.en;

  // English-only LTR layout
  useEffect(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const refreshSnapshot = useCallback(() => {
    setSnapshot(backend.loadSnapshot());
  }, []);

  // Automatically remove expired stories (> 24h) while app stays open or resumes
  useEffect(() => {
    const checkExpiredStories = async () => {
      const removed = await backend.pruneExpiredStories();
      if (removed > 0) {
        refreshSnapshot();
      }
    };
    const interval = window.setInterval(() => {
      void checkExpiredStories();
    }, 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkExpiredStories();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshSnapshot]);

  const usersById = useMemo(() => {
    const map: Record<string, UserAccount> = {};
    for (const u of snapshot.users) {
      map[u.id] = u;
    }
    return map;
  }, [snapshot.users]);

  const currentUser = currentUserId ? usersById[currentUserId] || null : null;

  const userGroups = useMemo(() => {
    if (!currentUser) return [];
    return snapshot.groups.filter((g) => g.memberIds.includes(currentUser.id));
  }, [snapshot.groups, currentUser]);

  const activeGroup = activeGroupId
    ? snapshot.groups.find((g) => g.id === activeGroupId) || null
    : null;

  // Handle splash completion
  const handleSplashComplete = useCallback(() => {
    const sessionId = backend.getCurrentSessionUserId();
    if (sessionId) {
      setCurrentUserId(sessionId);
      setRoute('feed');
    } else {
      setRoute('signin');
    }
  }, []);

  // Auth actions
  const handleSignIn = async (email: string, password: string) => {
    const user = await backend.signIn({ email, password });
    setCurrentUserId(user.id);
    refreshSnapshot();
    setRoute('feed');
  };

  const handleSignUp = async (
    name: string,
    email: string,
    password: string,
    avatar: AvatarConfig,
  ) => {
    const user = await backend.signUp({ name, email, password, avatar });
    setCurrentUserId(user.id);
    refreshSnapshot();
    setRoute('feed');
  };

  const handleSignOut = async () => {
    await backend.signOut();
    setCurrentUserId(null);
    setActiveGroupId(null);
    setActiveCallRoom(null);
    setDrawerOpen(false);
    setRoute('signin');
  };

  // Profile actions
  const handleUpdateProfile = async (updates: {
    name?: string;
    bio?: string;
    avatar?: AvatarConfig;
  }) => {
    if (!currentUser) return;
    await backend.updateProfile(currentUser.id, updates);
    refreshSnapshot();
  };

  // Story actions
  const handleCreateStory = async (input: {
    text: string;
    backgroundColor: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => {
    if (!currentUser) return;
    await backend.createStory({ authorId: currentUser.id, ...input });
    refreshSnapshot();
  };

  const handleMarkStoryViewed = useCallback(
    async (storyId: string) => {
      if (!currentUser) return;
      await backend.markStoryViewed(storyId, currentUser.id);
      refreshSnapshot();
    },
    [currentUser, refreshSnapshot],
  );

  const handleDeleteStory = async (storyId: string) => {
    if (!currentUser) return;
    await backend.deleteStory(storyId, currentUser.id);
    refreshSnapshot();
  };

  // Post actions
  const handlePublishPost = async (input: {
    text: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
    mediaUrl?: string | null;
  }) => {
    if (!currentUser) return;
    await backend.createPost({ authorId: currentUser.id, ...input });
    refreshSnapshot();
  };

  const handleToggleLike = async (postId: string) => {
    if (!currentUser) return;
    await backend.toggleLikePost(postId, currentUser.id);
    refreshSnapshot();
  };

  const handleToggleFollow = async (targetUserId: string) => {
    if (!currentUser) return;
    await backend.toggleFollow(currentUser.id, targetUserId);
    refreshSnapshot();
  };

  const handleToggleSave = async (postId: string) => {
    if (!currentUser) return;
    await backend.toggleSavePost(currentUser.id, postId);
    refreshSnapshot();
  };

  const handleAddComment = async (postId: string, text: string) => {
    if (!currentUser) return;
    await backend.addComment(postId, currentUser.id, text);
    refreshSnapshot();
  };

  const handleUpdatePostText = async (postId: string, text: string) => {
    if (!currentUser) return;
    await backend.updatePostText(postId, currentUser.id, text);
    refreshSnapshot();
    showToast(t.postUpdated);
  };

  const handleDeletePost = async (postId: string) => {
    if (!currentUser) return;
    await backend.deletePost(postId, currentUser.id);
    refreshSnapshot();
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

  // Chat & Group actions
  const handleCreateGroup = async (input: {
    name: string;
    inviteCode: string;
    avatar: AvatarConfig;
  }) => {
    if (!currentUser) return;
    const group = await backend.createGroup({
      ...input,
      createdBy: currentUser.id,
    });
    refreshSnapshot();
    setActiveGroupId(group.id);
    setRoute('group');
  };

  const handleJoinGroupByLink = async (rawLink: string) => {
    if (!currentUser) return;
    const group = await backend.joinGroupByLink(rawLink, currentUser.id);
    refreshSnapshot();
    setActiveGroupId(group.id);
    setRoute('group');
  };

  const handleSendMessage = async (input: {
    text: string;
    mediaKind?: MediaKind;
    mediaId?: string | null;
  }) => {
    if (!currentUser || !activeGroup) return;
    await backend.sendMessage({
      groupId: activeGroup.id,
      senderId: currentUser.id,
      ...input,
    });
    refreshSnapshot();
  };

  const handleLeaveGroup = async () => {
    if (!currentUser || !activeGroup) return;
    await backend.leaveGroup(activeGroup.id, currentUser.id);
    refreshSnapshot();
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

  // Video call actions
  const handleCreateCall = async (group?: { id: string; name: string }) => {
    if (!currentUser) return;
    const room = await backend.createCallRoom(currentUser.id, group);
    refreshSnapshot();
    setPreviousRouteBeforeCall(route === 'group' ? 'group' : 'chat');
    setActiveCallRoom(room);
    setRoute('call');
  };

  const handleJoinCallByLink = async (rawLink: string) => {
    const room = await backend.resolveCallRoom(rawLink);
    if (!room) return;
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
    return <SplashScreen language={language} onComplete={handleSplashComplete} />;
  }

  // Auth Screens
  if (!currentUser || route === 'signin' || route === 'signup') {
    return (
      <AuthScreen
        mode={route === 'signup' ? 'signup' : 'signin'}
        language={language}
        backendStatus={backendStatus}
        onSwitchMode={(next) => setRoute(next)}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
      />
    );
  }

  // Dedicated full-screen Video Call Preview (PDF Page 11)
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

  // Dedicated full-screen Group Chat Room (PDF Page 15)
  if (route === 'group' && activeGroup) {
    const roomMessages = snapshot.messages[activeGroup.id] || [];
    return (
      <>
        <GroupRoomView
          language={language}
          group={activeGroup}
          messages={roomMessages}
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

  // Standard authenticated shell with TopBar + Slide-out Drawer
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
            {/* Horizontal Stories row */}
            <StoriesRow
              language={language}
              currentUser={currentUser}
              usersById={usersById}
              stories={snapshot.stories}
              layoutGuideEnabled={layoutGuideEnabled}
              onCreateStory={handleCreateStory}
              onMarkViewed={handleMarkStoryViewed}
              onDeleteStory={handleDeleteStory}
            />

            {/* Post composer directly below stories */}
            <PostComposer
              language={language}
              user={currentUser}
              layoutGuideEnabled={layoutGuideEnabled}
              onPublish={handlePublishPost}
            />

            {/* Public feed — STRICTLY user-published posts only */}
            {snapshot.posts.length === 0 ? (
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
                {snapshot.posts.map((post) => {
                  const author = usersById[post.authorId];
                  if (!author) return null;
                  return (
                    <PostCard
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
            posts={snapshot.posts}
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
            groups={userGroups}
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
          <AboutView language={language} backendStatus={backendStatus} />
        )}

        {route === 'activities' && (
          <ActivitiesView
            language={language}
            user={currentUser}
            posts={snapshot.posts}
            stories={snapshot.stories}
            groups={snapshot.groups}
          />
        )}

        {route === 'saved' && (
          <SavedPostsView
            language={language}
            currentUser={currentUser}
            usersById={usersById}
            posts={snapshot.posts}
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
        backendStatus={backendStatus}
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

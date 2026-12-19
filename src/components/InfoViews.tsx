import React from 'react';
import { Bookmark, Compass, Database } from 'lucide-react';
import { BrandLockup } from './BrandMark';
import { CloudPostItem } from './CloudPostItem';
import type {
  BackendStatus,
  ChatGroup,
  Language,
  Post,
  Story,
  UserAccount,
} from '../services/types';
import { TRANSLATIONS } from '../i18n/translations';

interface AboutViewProps {
  language: Language;
  backendStatus: BackendStatus;
}

/**
 * About Smart Kemet screen — strictly zero founder or leader titles.
 */
export const AboutView: React.FC<AboutViewProps> = ({ language, backendStatus }) => {
  const t = TRANSLATIONS[language];

  return (
    <div className="space-y-5 animate-smke-fade-up">
      <section className="rounded-[30px] kemet-card-solid p-6 sm:p-8 flex flex-col items-center text-center gap-5">
        <BrandLockup language={language} size="md" />
        <h1 className="font-display font-bold text-2xl text-[#F5F2EF]">{t.aboutTitle}</h1>
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#F5F2EF]/85 max-w-lg">
          {t.aboutBody1}
        </p>
        <p className="text-sm leading-relaxed text-[#F5F2EF]/75 max-w-lg">
          {t.aboutBody2}
        </p>
      </section>

      <section className="rounded-[26px] kemet-card-solid p-6 space-y-4">
        <h2 className="font-display font-bold text-lg text-[#F5F2EF]">
          {t.aboutPillarsTitle}
        </h2>
        <ul className="space-y-3 text-sm text-[#F5F2EF]/82 leading-relaxed">
          <li className="pb-3 border-b border-[#F5F2EF]/8">{t.aboutPillar1}</li>
          <li className="pb-3 border-b border-[#F5F2EF]/8">{t.aboutPillar2}</li>
          <li>{t.aboutPillar3}</li>
        </ul>
      </section>

      <section className="rounded-[26px] border border-[#F5F2EF]/12 bg-[#080036]/65 p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-[#E6B84D]">
          <Database className="w-4 h-4 shrink-0" />
          <h2 className="font-display font-semibold text-sm">
            {language === 'en' ? backendStatus.labelEn : backendStatus.labelAr}
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-[#F5F2EF]/78">
          {backendStatus.isCloudConfigured ? t.storageCloudNotice : t.storageLocalNotice}
        </p>
        {!backendStatus.isCloudConfigured && (
          <div className="pt-1">
            <p className="text-[11px] font-semibold text-[#F5F2EF]/65 mb-1.5">
              {t.storageEnvHeading}
            </p>
            <p dir="ltr" className="font-mono text-[11px] text-[#F5F2EF]/72 break-words text-start">
              VITE_BACKEND_PROVIDER · VITE_FIREBASE_API_KEY · VITE_FIREBASE_PROJECT_ID ·
              VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY
            </p>
          </div>
        )}
      </section>
    </div>
  );
};

interface ActivitiesViewProps {
  language: Language;
  user: UserAccount;
  posts: Post[];
  stories: Story[];
  groups: ChatGroup[];
}

export const ActivitiesView: React.FC<ActivitiesViewProps> = ({
  language,
  user,
  posts,
  stories,
  groups,
}) => {
  const t = TRANSLATIONS[language];
  const myPostsCount = posts.filter((p) => p.authorId === user.id).length;
  const myStoriesCount = stories.filter((s) => s.authorId === user.id).length;
  const myGroupsCount = groups.length;
  const total = myPostsCount + myStoriesCount + myGroupsCount;

  return (
    <div className="space-y-5 animate-smke-fade-up">
      <h1 className="font-display font-bold text-2xl text-[#F5F2EF]">{t.activitiesTitle}</h1>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: t.activityPosts, count: myPostsCount },
          { label: t.activityStories, count: myStoriesCount },
          { label: t.activityGroups, count: myGroupsCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-[24px] kemet-card-solid p-4 text-center flex flex-col items-center justify-center gap-1"
          >
            <span className="font-display font-bold text-3xl text-[#F5F2EF] tabular-nums">
              {stat.count}
            </span>
            <span className="text-[11px] text-[#F5F2EF]/68 leading-tight">{stat.label}</span>
          </div>
        ))}
      </div>

      {total === 0 && (
        <div className="rounded-[28px] kemet-card-solid p-10 text-center space-y-2">
          <Compass className="w-7 h-7 mx-auto text-[#F5F2EF]/55" />
          <h2 className="font-display font-semibold text-base text-white">
            {t.activitiesEmptyTitle}
          </h2>
          <p className="text-xs text-[#F5F2EF]/72 max-w-sm mx-auto leading-relaxed">
            {t.activitiesEmptyDesc}
          </p>
        </div>
      )}
    </div>
  );
};

interface SavedPostsViewProps {
  language: Language;
  currentUser: UserAccount;
  usersById: Record<string, UserAccount>;
  posts: Post[];
  onToggleLike: (postId: string, currentlyLiked?: boolean) => void;
  onToggleFollow: (authorId: string) => void;
  onToggleSave: (postId: string) => void;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onUpdatePostText: (postId: string, text: string) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onSharePost: (post: Post) => void;
}

export const SavedPostsView: React.FC<SavedPostsViewProps> = ({
  language,
  currentUser,
  usersById,
  posts,
  onToggleLike,
  onToggleFollow,
  onToggleSave,
  onAddComment,
  onUpdatePostText,
  onDeletePost,
  onSharePost,
}) => {
  const t = TRANSLATIONS[language];
  const savedPosts = posts.filter((p) => currentUser.savedPostIds.includes(p.id));

  return (
    <div className="space-y-5 animate-smke-fade-up">
      <h1 className="font-display font-bold text-2xl text-white">{t.savedTitle}</h1>

      {savedPosts.length === 0 ? (
        <div className="rounded-[28px] kemet-card-solid p-10 text-center space-y-2">
          <Bookmark className="w-7 h-7 mx-auto text-[#F5F2EF]/55" />
          <h2 className="font-display font-semibold text-base text-white">
            {t.savedEmptyTitle}
          </h2>
          <p className="text-xs text-[#F5F2EF]/72 max-w-sm mx-auto leading-relaxed">
            {t.savedEmptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {savedPosts.map((post) => {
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
                layoutGuideEnabled={false}
                onToggleLike={onToggleLike}
                onToggleFollow={onToggleFollow}
                onToggleSave={onToggleSave}
                onAddComment={onAddComment}
                onUpdateText={onUpdatePostText}
                onDelete={onDeletePost}
                onShare={onSharePost}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

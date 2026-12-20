import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  Database,
  HelpCircle,
  MapPin,
  Plus,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { BrandLockup } from './BrandMark';
import { CloudPostItem } from './CloudPostItem';
import {
  subscribeEventRsvps,
  subscribeQuizAnswers,
  submitQuizAnswerCloud,
  toggleEventRsvpCloud,
} from '../services/firebaseService';
import type {
  BackendStatus,
  ChatGroup,
  CommunityEvent,
  Language,
  Post,
  QuizQuestion,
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

// ---------- Event Card with Live RSVP Subscription ----------
const EventCard: React.FC<{
  event: CommunityEvent;
  currentUserId: string;
  onDelete: (eventId: string) => Promise<void>;
  onOpenMember?: (uid: string) => void;
}> = ({ event, currentUserId, onDelete, onOpenMember }) => {
  const [rsvpUids, setRsvpUids] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return subscribeEventRsvps(event.id, setRsvpUids);
  }, [event.id]);

  const isGoing = rsvpUids.includes(currentUserId);
  const isCreator = event.createdBy === currentUserId;

  const handleToggleRsvp = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await toggleEventRsvpCloud(event.id, currentUserId, isGoing);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="rounded-[26px] kemet-card-solid p-5 space-y-3 animate-smke-fade-up">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-display font-bold text-lg text-white leading-snug">
            {event.title}
          </h3>
          <p className="text-xs text-[#F5F2EF]/60">
            Hosted by{' '}
            <button
              type="button"
              onClick={() => onOpenMember?.(event.createdBy)}
              className="text-[#E6B84D] hover:underline font-medium cursor-pointer"
            >
              {event.createdByName}
            </button>
          </p>
        </div>
        {isCreator && (
          <button
            type="button"
            onClick={() => onDelete(event.id)}
            aria-label="Delete event"
            className="w-8 h-8 rounded-full text-[#FFBABA] hover:bg-[#BA0606]/30 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {event.description && (
        <p className="text-sm text-[#F5F2EF]/85 leading-relaxed whitespace-pre-wrap">
          {event.description}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#F5F2EF]/75 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#E6B84D]" />
          <span>{event.eventDate}</span>
        </span>
        {event.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#E6B84D]" />
            <span>{event.location}</span>
          </span>
        )}
      </div>

      <div className="pt-3 border-t border-[#F5F2EF]/10 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-[#F5F2EF]/70 tabular-nums">
          <Users className="w-4 h-4 text-[#E6B84D]" />
          <span>
            {rsvpUids.length} {rsvpUids.length === 1 ? 'member going' : 'members going'}
          </span>
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={handleToggleRsvp}
          className={`min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
            isGoing
              ? 'bg-[#E6B84D] text-[#0D0052]'
              : 'bg-[#F5F2EF] hover:bg-white text-[#0D0052]'
          }`}
        >
          {isGoing && <Check className="w-3.5 h-3.5" />}
          <span>{isGoing ? 'Going' : "I'm going"}</span>
        </button>
      </div>
    </article>
  );
};

// ---------- Quiz Card with Live Answer Tracking ----------
const QuizCard: React.FC<{
  quiz: QuizQuestion;
  currentUserId: string;
  onDelete: (quizId: string) => Promise<void>;
}> = ({ quiz, currentUserId, onDelete }) => {
  const [answers, setAnswers] = useState<
    Record<string, { selectedIndex: number; isCorrect: boolean }>
  >({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return subscribeQuizAnswers(quiz.id, setAnswers);
  }, [quiz.id]);

  const myAnswer = answers[currentUserId];
  const totalAnswers = Object.keys(answers).length;
  const isCreator = quiz.createdBy === currentUserId;

  const handleAnswer = async (idx: number) => {
    if (myAnswer || busy) return;
    setBusy(true);
    try {
      await submitQuizAnswerCloud(quiz.id, currentUserId, idx, idx === quiz.correctIndex);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="rounded-[26px] kemet-card-solid p-5 space-y-3.5 animate-smke-fade-up">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#E6B84D]">
            Archaeology Quiz
          </p>
          <h3 className="font-display font-bold text-base sm:text-lg text-white leading-snug">
            {quiz.question}
          </h3>
        </div>
        {isCreator && (
          <button
            type="button"
            onClick={() => onDelete(quiz.id)}
            aria-label="Delete quiz question"
            className="w-8 h-8 rounded-full text-[#FFBABA] hover:bg-[#BA0606]/30 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="space-y-2">
        {quiz.options.map((opt, idx) => {
          const isSelected = myAnswer?.selectedIndex === idx;
          const isCorrectOpt = idx === quiz.correctIndex;
          const count = Object.values(answers).filter((a) => a.selectedIndex === idx).length;
          const pct = totalAnswers > 0 ? Math.round((count / totalAnswers) * 100) : 0;

          let classes = 'border-[#F5F2EF]/15 bg-[#0A0042]/75 text-[#F5F2EF] hover:bg-[#130563]';
          if (myAnswer) {
            if (isCorrectOpt) {
              classes = 'border-[#4ADE80]/70 bg-[#14532D]/60 text-white';
            } else if (isSelected) {
              classes = 'border-[#F87171]/70 bg-[#7F1D1D]/55 text-white';
            } else {
              classes = 'border-[#F5F2EF]/10 bg-[#0A0042]/50 text-[#F5F2EF]/70';
            }
          }

          return (
            <button
              key={`${quiz.id}-opt-${idx}`}
              type="button"
              disabled={Boolean(myAnswer) || busy}
              onClick={() => handleAnswer(idx)}
              className={`w-full text-start rounded-2xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                myAnswer ? 'cursor-default' : 'cursor-pointer'
              } ${classes}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {myAnswer && isCorrectOpt && (
                  <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
                )}
                {myAnswer && isSelected && !isCorrectOpt && (
                  <XCircle className="w-4 h-4 text-[#F87171] shrink-0" />
                )}
                <span className="break-words">{opt}</span>
              </span>
              {myAnswer && (
                <span className="text-[11px] tabular-nums opacity-80 shrink-0">{pct}%</span>
              )}
            </button>
          );
        })}
      </div>

      {myAnswer && (
        <div
          className={`rounded-2xl p-3 text-xs leading-relaxed ${
            myAnswer.isCorrect
              ? 'bg-[#14532D]/45 text-[#DCFCE7]'
              : 'bg-[#7F1D1D]/35 text-[#FEE2E2]'
          }`}
        >
          <p className="font-bold mb-0.5">
            {myAnswer.isCorrect ? 'Correct answer!' : 'Not quite right.'}
          </p>
          {quiz.explanation && <p className="opacity-90">{quiz.explanation}</p>}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px] text-[#F5F2EF]/55 pt-1 tabular-nums">
        <span>By {quiz.createdByName}</span>
        <span>
          {totalAnswers} {totalAnswers === 1 ? 'answer' : 'answers'}
        </span>
      </div>
    </article>
  );
};

interface ActivitiesViewProps {
  language: Language;
  user: UserAccount;
  posts: Post[];
  stories: Story[];
  groups: ChatGroup[];
  events: CommunityEvent[];
  quizQuestions: QuizQuestion[];
  onCreateEvent: (input: {
    title: string;
    description: string;
    location: string;
    eventDate: string;
  }) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onCreateQuiz: (input: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }) => Promise<void>;
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onOpenMember?: (userId: string) => void;
}

export const ActivitiesView: React.FC<ActivitiesViewProps> = ({
  language,
  user,
  posts,
  stories,
  groups,
  events,
  quizQuestions,
  onCreateEvent,
  onDeleteEvent,
  onCreateQuiz,
  onDeleteQuiz,
  onOpenMember,
}) => {
  const t = TRANSLATIONS[language];
  const [tab, setTab] = useState<'events' | 'quiz'>('events');

  // Create Event modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Create Quiz modal
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizPrompt, setQuizPrompt] = useState('');
  const [quizOptions, setQuizOptions] = useState(['', '', '']);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizExplanation, setQuizExplanation] = useState('');
  const [savingQuiz, setSavingQuiz] = useState(false);

  const myPostsCount = posts.filter((p) => p.authorId === user.id).length;
  const myStoriesCount = stories.filter((s) => s.authorId === user.id).length;
  const myGroupsCount = groups.length;

  const handleEventSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim() || !eventDate.trim()) return;
    setSavingEvent(true);
    try {
      await onCreateEvent({
        title: eventTitle,
        description: eventDesc,
        location: eventLocation,
        eventDate,
      });
      setEventTitle('');
      setEventDesc('');
      setEventLocation('');
      setEventDate('');
      setEventModalOpen(false);
    } finally {
      setSavingEvent(false);
    }
  };

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quizOptions.map((o) => o.trim()).filter(Boolean);
    if (!quizPrompt.trim() || cleaned.length < 2) return;
    setSavingQuiz(true);
    try {
      await onCreateQuiz({
        question: quizPrompt,
        options: cleaned,
        correctIndex: Math.min(quizCorrect, cleaned.length - 1),
        explanation: quizExplanation,
      });
      setQuizPrompt('');
      setQuizOptions(['', '', '']);
      setQuizCorrect(0);
      setQuizExplanation('');
      setQuizModalOpen(false);
    } finally {
      setSavingQuiz(false);
    }
  };

  return (
    <div className="space-y-5 animate-smke-fade-up">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display font-bold text-2xl text-[#F5F2EF]">{t.activitiesTitle}</h1>
        <button
          type="button"
          onClick={() =>
            tab === 'events' ? setEventModalOpen(true) : setQuizModalOpen(true)
          }
          className="min-h-[40px] px-4 rounded-full bg-[#F5F2EF] hover:bg-white text-[#0D0052] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>{tab === 'events' ? 'New Event' : 'Add Question'}</span>
        </button>
      </div>

      {/* Personal Activity Stats */}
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
            <span className="font-display font-bold text-2xl sm:text-3xl text-[#F5F2EF] tabular-nums">
              {stat.count}
            </span>
            <span className="text-[11px] text-[#F5F2EF]/68 leading-tight">{stat.label}</span>
          </div>
        ))}
      </div>

      {/* Events / Weekly Quiz Switcher */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`min-h-[42px] px-5 rounded-full text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            tab === 'events'
              ? 'bg-[#F5F2EF] text-[#0D0052]'
              : 'bg-[#2C2066]/70 text-[#F5F2EF]/80 hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Events ({events.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('quiz')}
          className={`min-h-[42px] px-5 rounded-full text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            tab === 'quiz'
              ? 'bg-[#F5F2EF] text-[#0D0052]'
              : 'bg-[#2C2066]/70 text-[#F5F2EF]/80 hover:text-white'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Weekly Quiz ({quizQuestions.length})</span>
        </button>
      </div>

      {/* Tab Content */}
      {tab === 'events' ? (
        events.length === 0 ? (
          <div className="rounded-[28px] kemet-card-solid p-10 text-center space-y-2.5">
            <Calendar className="w-7 h-7 mx-auto text-[#E6B84D]/80" />
            <h2 className="font-display font-semibold text-base text-white">
              No upcoming events yet
            </h2>
            <p className="text-xs text-[#F5F2EF]/70 max-w-sm mx-auto leading-relaxed">
              Create a field trip, museum visit, or online archaeological talk for the community.
            </p>
            <button
              type="button"
              onClick={() => setEventModalOpen(true)}
              className="mt-1 min-h-[40px] px-5 rounded-full bg-[#F5F2EF] text-[#0D0052] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create first event</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((evt) => (
              <EventCard
                key={evt.id}
                event={evt}
                currentUserId={user.id}
                onDelete={onDeleteEvent}
                onOpenMember={onOpenMember}
              />
            ))}
          </div>
        )
      ) : quizQuestions.length === 0 ? (
        <div className="rounded-[28px] kemet-card-solid p-10 text-center space-y-2.5">
          <HelpCircle className="w-7 h-7 mx-auto text-[#E6B84D]/80" />
          <h2 className="font-display font-semibold text-base text-white">
            No quiz questions yet
          </h2>
          <p className="text-xs text-[#F5F2EF]/70 max-w-sm mx-auto leading-relaxed">
            Challenge fellow members with a multiple-choice question about ancient Egypt.
          </p>
          <button
            type="button"
            onClick={() => setQuizModalOpen(true)}
            className="mt-1 min-h-[40px] px-5 rounded-full bg-[#F5F2EF] text-[#0D0052] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add first question</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {quizQuestions.map((qz) => (
            <QuizCard
              key={qz.id}
              quiz={qz}
              currentUserId={user.id}
              onDelete={onDeleteQuiz}
            />
          ))}
        </div>
      )}

      {/* Create Event Modal */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Create event"
          onClick={() => setEventModalOpen(false)}
        >
          <form
            onSubmit={handleEventSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-[#0C004D] border border-[#F5F2EF]/15 shadow-2xl p-5 space-y-3.5 animate-smke-pop"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-white">Create Event</h2>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                aria-label={t.close}
                className="w-8 h-8 rounded-full text-[#F5F2EF]/75 hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              maxLength={120}
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="Event title (e.g. Grand Egyptian Museum Walk)"
              className="kemet-input w-full h-11 rounded-2xl px-4 text-sm"
            />
            <input
              type="text"
              required
              maxLength={64}
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              placeholder="Date & time (e.g. Friday, May 16 · 10:00 AM)"
              className="kemet-input w-full h-11 rounded-2xl px-4 text-sm"
            />
            <input
              type="text"
              maxLength={160}
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
              placeholder="Location or Online link"
              className="kemet-input w-full h-11 rounded-2xl px-4 text-sm"
            />
            <textarea
              rows={3}
              maxLength={800}
              value={eventDesc}
              onChange={(e) => setEventDesc(e.target.value)}
              placeholder="Short description..."
              className="kemet-input w-full rounded-2xl p-3.5 text-sm resize-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="px-4 py-2 rounded-full text-xs text-[#F5F2EF]/75 hover:bg-white/10 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEvent || !eventTitle.trim() || !eventDate.trim()}
                className="px-5 py-2 rounded-full bg-[#F5F2EF] text-[#0D0052] font-display font-bold text-xs disabled:opacity-45 cursor-pointer"
              >
                {savingEvent ? '...' : 'Publish Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Quiz Modal */}
      {quizModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Add quiz question"
          onClick={() => setQuizModalOpen(false)}
        >
          <form
            onSubmit={handleQuizSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-[28px] bg-[#0C004D] border border-[#F5F2EF]/15 shadow-2xl p-5 space-y-3.5 animate-smke-pop"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-white">Add Quiz Question</h2>
              <button
                type="button"
                onClick={() => setQuizModalOpen(false)}
                aria-label={t.close}
                className="w-8 h-8 rounded-full text-[#F5F2EF]/75 hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              required
              rows={2}
              maxLength={300}
              value={quizPrompt}
              onChange={(e) => setQuizPrompt(e.target.value)}
              placeholder="Write your archaeological question..."
              className="kemet-input w-full rounded-2xl p-3.5 text-sm resize-none"
            />

            <div className="space-y-2">
              <p className="text-[11px] font-medium text-[#F5F2EF]/70 px-1">
                Tap the circle next to the correct answer:
              </p>
              {quizOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuizCorrect(idx)}
                    aria-label={`Mark option ${idx + 1} as correct`}
                    className={`w-7 h-7 rounded-full border-2 inline-flex items-center justify-center shrink-0 cursor-pointer ${
                      quizCorrect === idx
                        ? 'border-[#4ADE80] bg-[#4ADE80] text-[#0D0052]'
                        : 'border-[#F5F2EF]/35 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="text"
                    maxLength={120}
                    value={opt}
                    onChange={(e) => {
                      const next = [...quizOptions];
                      next[idx] = e.target.value;
                      setQuizOptions(next);
                    }}
                    placeholder={`Option ${idx + 1}`}
                    className="kemet-input flex-1 h-10 rounded-full px-4 text-xs"
                  />
                  {quizOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = quizOptions.filter((_, i) => i !== idx);
                        setQuizOptions(next);
                        if (quizCorrect >= next.length) setQuizCorrect(0);
                      }}
                      className="text-[#FFBABA] hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {quizOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setQuizOptions([...quizOptions, ''])}
                  className="text-xs font-semibold text-[#E6B84D] hover:underline px-2 cursor-pointer"
                >
                  + Add option
                </button>
              )}
            </div>

            <textarea
              rows={2}
              maxLength={400}
              value={quizExplanation}
              onChange={(e) => setQuizExplanation(e.target.value)}
              placeholder="Optional explanation shown after answering..."
              className="kemet-input w-full rounded-2xl p-3 text-xs resize-none"
            />

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQuizModalOpen(false)}
                className="px-4 py-2 rounded-full text-xs text-[#F5F2EF]/75 hover:bg-white/10 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={
                  savingQuiz ||
                  !quizPrompt.trim() ||
                  quizOptions.filter((o) => o.trim()).length < 2
                }
                className="px-5 py-2 rounded-full bg-[#F5F2EF] text-[#0D0052] font-display font-bold text-xs disabled:opacity-45 cursor-pointer"
              >
                {savingQuiz ? '...' : 'Publish Question'}
              </button>
            </div>
          </form>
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
  onOpenMember?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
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
  onOpenMember,
  onHashtagClick,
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
                onOpenMember={onOpenMember}
                onHashtagClick={onHashtagClick}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

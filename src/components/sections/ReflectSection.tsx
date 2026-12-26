import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  Bookmark,
  Calendar,
  Feather,
  HeartHandshake,
  Info,
  LogIn,
  Mic,
  ShieldCheck,
} from 'lucide-react';
import {
  DiaryEntry,
  InnerAiServerStatus,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
  SavedMemory,
  VoiceJournal,
} from '../../types/garden';
import { fetchAiServerStatus } from '../../services/innerGardenAiService';
import { PersonalDiaryView } from '../myspace/PersonalDiaryView';
import { MemoriesView } from '../myspace/MemoriesView';
import { ReflectionHistoryView } from '../myspace/ReflectionHistoryView';
import { VoiceJournalTab } from '../innergarden/VoiceJournalTab';
import { MemoryReflectionTab } from '../innergarden/MemoryReflectionTab';
import { PrivacyConsentBanner } from '../innergarden/PrivacyConsentBanner';

type ReflectTabId =
  | 'diary'
  | 'voice_ai'
  | 'weekly_memory'
  | 'memories'
  | 'timeline';

interface ReflectSectionProps {
  currentUser: User | null;
  hasPremiumAccess: boolean;
  diaryEntries: DiaryEntry[];
  voiceJournals: VoiceJournal[];
  memories: SavedMemory[];
  innerEntries: InnerJournalEntry[];
  innerReflections: InnerReflectionMemory[];
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  onOpenSignIn: () => void;
  onOpenUpgrade: (featureName?: string) => void;
  onOpenCrisisSupport: () => void;
}

export const ReflectSection: React.FC<ReflectSectionProps> = ({
  currentUser,
  hasPremiumAccess,
  diaryEntries,
  voiceJournals,
  memories,
  innerEntries,
  innerReflections,
  innerPrivacyPrefs,
  onOpenSignIn,
  onOpenCrisisSupport,
}) => {
  const [activeTab, setActiveTab] = useState<ReflectTabId>('diary');
  const [aiStatus, setAiStatus] = useState<InnerAiServerStatus | null>(null);
  const [consentFeedback, setConsentFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) return;
    fetchAiServerStatus()
      .then(setAiStatus)
      .catch(() => {});
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-lg mx-auto text-center space-y-5">
          <span className="w-12 h-12 rounded-2xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.22)] text-[#C4B5FD] inline-flex items-center justify-center mx-auto">
            <BookOpen className="w-5 h-5" />
          </span>
          <div className="space-y-2">
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA]">
              A private space to hear yourself clearly.
            </h2>
            <p className="text-sm text-[#A9A0BE] leading-relaxed">
              Sign in privately to access your personal diary, voice-to-text
              journaling, saved keepsakes, and reflection timeline.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="unsaid-btn-primary h-10 px-5 text-xs sm:text-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In Privately</span>
            </button>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="h-10 px-4 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-[#FECDD3] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Crisis Support</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: {
    id: ReflectTabId;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'diary', label: 'Private Diary', icon: BookOpen },
    { id: 'voice_ai', label: 'Voice Journal', icon: Mic },
    { id: 'weekly_memory', label: 'Reflections', icon: Feather },
    { id: 'memories', label: 'Saved Kindness', icon: Bookmark },
    { id: 'timeline', label: 'Timeline', icon: Calendar },
  ];

  const renderUnavailableNotice = (title: string, description: string) => (
    <div className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] p-6 sm:p-8 max-w-2xl space-y-4">
      <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
        <Info className="w-4 h-4" />
        <span>Consent-gated journaling feature</span>
      </div>
      <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
        {title}
      </h3>
      <p className="text-sm text-[#A9A0BE] leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setActiveTab('diary')}
          className="unsaid-btn-primary h-10 px-4 text-xs"
        >
          Open Private Diary
        </button>
      </div>
    </div>
  );

  return (
    <div className="px-5 sm:px-8 py-7 sm:py-9 space-y-6">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[rgba(196,181,253,0.10)]">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA]">
            Your private journal
          </h2>
          <p className="text-sm text-[#A9A0BE] leading-relaxed">
            Strictly isolated to your account. Write freely, record voice notes
            for text transcription, or revisit kind words you saved.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="self-start md:self-auto h-9 px-3.5 rounded-xl bg-[rgba(253,164,175,0.08)] hover:bg-[rgba(253,164,175,0.14)] border border-[rgba(253,164,175,0.22)] text-[#FECDD3] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <HeartHandshake className="w-3.5 h-3.5" />
          <span>Crisis Support</span>
        </button>
      </header>

      {/* Single-line horizontally scrollable sub-tabs */}
      <div
        role="tablist"
        aria-label="Journal tools"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[rgba(196,181,253,0.08)]"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-[rgba(139,92,246,0.20)] border-[rgba(196,181,253,0.32)] text-[#F3F0FA]'
                  : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Explicit Consent Banner on AI tabs */}
      {(activeTab === 'voice_ai' || activeTab === 'weekly_memory') &&
        hasPremiumAccess && (
          <div className="space-y-2">
            <PrivacyConsentBanner
              userId={currentUser.uid}
              prefs={innerPrivacyPrefs}
              aiStatus={aiStatus}
              onFeedback={setConsentFeedback}
            />
            {consentFeedback && (
              <p className="text-xs text-[#C4B5FD] px-1">{consentFeedback}</p>
            )}
          </div>
        )}

      <div>
        {activeTab === 'diary' && (
          <PersonalDiaryView userId={currentUser.uid} entries={diaryEntries} />
        )}

        {activeTab === 'voice_ai' &&
          (hasPremiumAccess ? (
            <VoiceJournalTab
              userId={currentUser.uid}
              entries={innerEntries}
              prefs={innerPrivacyPrefs}
              aiStatus={aiStatus}
            />
          ) : (
            renderUnavailableNotice(
              'Voice-to-text journaling',
              'Optional voice transcription is currently gated behind account access and explicit audio consent. Your written Private Diary is available right now without limits.'
            )
          ))}

        {activeTab === 'weekly_memory' &&
          (hasPremiumAccess ? (
            <MemoryReflectionTab
              userId={currentUser.uid}
              entries={innerEntries}
              reflections={innerReflections}
              prefs={innerPrivacyPrefs}
            />
          ) : (
            renderUnavailableNotice(
              'Consent-based weekly reflections',
              'AI-assisted reflections only read entries you explicitly opt in and are arriving with the next data phase. Keep writing privately in your diary anytime.'
            )
          ))}

        {activeTab === 'memories' && (
          <MemoriesView userId={currentUser.uid} memories={memories} />
        )}

        {activeTab === 'timeline' && (
          <ReflectionHistoryView
            diaryEntries={diaryEntries}
            voiceJournals={voiceJournals}
            memories={memories}
          />
        )}
      </div>

      <footer className="flex items-start gap-2.5 pt-3 border-t border-[rgba(196,181,253,0.08)] text-xs text-[#847B9C]">
        <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Journaling supports personal reflection and clarity — it does not
          diagnose conditions or replace professional care. Export or delete
          your private vault anytime from Profile.
        </p>
      </footer>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  Bookmark,
  Calendar,
  HeartHandshake,
  Lock,
  LogIn,
  Mic,
  ShieldCheck,
  Sparkles,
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
  onOpenUpgrade,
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
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="rounded-2xl bg-white border border-[#E7E2D8] p-7 sm:p-10 text-center space-y-5">
          <span className="w-11 h-11 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] inline-flex items-center justify-center mx-auto">
            <BookOpen className="w-5 h-5" />
          </span>
          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
              Pillar III · Reflect
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
              A strictly private place to hear yourself clearly.
            </h2>
            <p className="text-sm text-[#5C6660] leading-relaxed">
              Sign in to unlock your private written diary (always free), saved kindness keepsakes, chronological emotional timeline, and opt-in AI voice journaling & weekly reflections.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="px-4 py-2.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Need Free Crisis Support?</span>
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
    isPremium?: boolean;
  }[] = [
    { id: 'diary', label: 'Private Diary', icon: BookOpen },
    {
      id: 'voice_ai',
      label: 'Voice & AI Journal',
      icon: Mic,
      isPremium: true,
    },
    {
      id: 'weekly_memory',
      label: 'Weekly Reflections',
      icon: Sparkles,
      isPremium: true,
    },
    { id: 'memories', label: 'Saved Kindness', icon: Bookmark },
    { id: 'timeline', label: 'Timeline', icon: Calendar },
  ];

  const renderPremiumGate = (featureTitle: string, description: string) => (
    <div className="rounded-2xl bg-white border border-[#E7E2D8] p-7 sm:p-9 max-w-2xl space-y-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2F5241]">
        <Lock className="w-3.5 h-3.5" />
        <span>Secret Garden · 30-Day Free Trial (No Card Required)</span>
      </div>
      <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
        {featureTitle}
      </h3>
      <p className="text-sm text-[#5C6660] leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => onOpenUpgrade(featureTitle)}
          className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
        >
          Start 30-Day Free Trial (₹0)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('diary')}
          className="px-4 py-2.5 rounded-lg border border-[#E2DDD2] text-xs font-medium text-[#1E2421] hover:bg-[#F5F2EB] cursor-pointer"
        >
          Continue with Free Text Diary
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 sm:py-10 space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E7E2D8]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
            Pillar III · Reflect · Owner-Only Private Vault
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
            Your private reflection sanctuary.
          </h2>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Everything here is isolated strictly to your account. Written diary entries and saved keepsakes are free forever; AI voice transcription and weekly reflection memory are consent-gated and included in Secret Garden.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="self-start md:self-auto px-3.5 py-2 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <HeartHandshake className="w-3.5 h-3.5" />
          <span>Always-Free Crisis Support</span>
        </button>
      </header>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E7E2D8] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2F5241] text-white'
                  : 'bg-white border border-[#E7E2D8] text-[#4C5650] hover:border-[#CFC8B9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.isPremium && !hasPremiumAccess && (
                <Lock className="w-3 h-3 opacity-75" />
              )}
            </button>
          );
        })}
      </div>

      {/* Consent Banner shown on AI tabs */}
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
              <p className="text-xs text-[#2F5241] font-medium px-1">
                {consentFeedback}
              </p>
            )}
          </div>
        )}

      {/* Active Workspace Tab */}
      <div>
        {activeTab === 'diary' && (
          <PersonalDiaryView userId={currentUser.uid} entries={diaryEntries} />
        )}

        {activeTab === 'voice_ai' &&
          (hasPremiumAccess
            ? (
                <VoiceJournalTab
                  userId={currentUser.uid}
                  entries={innerEntries}
                  prefs={innerPrivacyPrefs}
                  aiStatus={aiStatus}
                />
              )
            : renderPremiumGate(
                'AI Voice Journaling & Gentle Transcription',
                'Speak aloud when typing feels heavy. Secret Garden transcribes your private voice notes with Gemini (only when you explicitly consent) and lets you save audio, transcript, or both in your owner-only vault.'
              ))}

        {activeTab === 'weekly_memory' &&
          (hasPremiumAccess
            ? (
                <MemoryReflectionTab
                  userId={currentUser.uid}
                  entries={innerEntries}
                  reflections={innerReflections}
                  prefs={innerPrivacyPrefs}
                />
              )
            : renderPremiumGate(
                'Consent-Based Weekly Reflections & AI Memory',
                'Notice quiet shifts in your inner world over weeks and months. AI only reads entries you explicitly opt in, never diagnoses you, and lets you edit or erase any reflection anytime.'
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

      {/* Non-clinical & Privacy Boundary Reminder */}
      <footer className="flex items-start gap-2.5 pt-2 text-xs text-[#6B756F]">
        <ShieldCheck className="w-4 h-4 text-[#2F5241] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Reflect supports personal self-awareness and emotional organisation—it does not diagnose mental health conditions or replace licensed human care. You can export or permanently erase your private vault anytime in Profile.
        </p>
      </footer>
    </div>
  );
};

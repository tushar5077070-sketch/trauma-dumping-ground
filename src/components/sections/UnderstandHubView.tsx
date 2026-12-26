import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { BookOpen, Compass, MessageCircleHeart, TrendingUp } from 'lucide-react';
import type {
  DailyCheckIn,
  DiaryEntry,
  GrowthItem,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
  SavedMemory,
  UnsaidSection,
  VoiceJournal,
} from '../../types/garden';
import { ListenSection } from './ListenSection';
import { ReflectSection } from './ReflectSection';
import { GrowSection } from './GrowSection';
import { DiscoverSection } from './DiscoverSection';

export type UnderstandTab = 'ai_listener' | 'journal' | 'check_ins' | 'insights';

interface UnderstandHubViewProps {
  initialTab?: UnderstandTab;
  currentUser: User | null;
  hasPremiumAccess: boolean;
  diaryEntries: DiaryEntry[];
  voiceJournals: VoiceJournal[];
  memories: SavedMemory[];
  innerEntries: InnerJournalEntry[];
  innerReflections: InnerReflectionMemory[];
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  dailyCheckIns: DailyCheckIn[];
  growthItems: GrowthItem[];
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
  onNavigateLegacy: (section: UnsaidSection) => void;
}

const TABS: {
  id: UnderstandTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'ai_listener', label: 'AI Listener', icon: MessageCircleHeart },
  { id: 'journal', label: 'Journal & Voice', icon: BookOpen },
  { id: 'check_ins', label: 'Check-Ins', icon: Compass },
  { id: 'insights', label: 'Insights', icon: TrendingUp },
];

export const UnderstandHubView: React.FC<UnderstandHubViewProps> = ({
  initialTab = 'ai_listener',
  currentUser,
  hasPremiumAccess,
  diaryEntries,
  voiceJournals,
  memories,
  innerEntries,
  innerReflections,
  innerPrivacyPrefs,
  dailyCheckIns,
  growthItems,
  onOpenSignIn,
  onOpenCrisisSupport,
  onNavigateLegacy,
}) => {
  const [activeTab, setActiveTab] = useState<UnderstandTab>(initialTab);

  // Sync when parent deep-links directly into AI Listener
  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-10 space-y-6">
      <header className="space-y-4 pb-5 border-b border-[rgba(196,181,253,0.10)]">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F3F0FA] leading-tight">
            Understand
          </h1>
          <p className="text-[15px] text-[#B1A8C5] leading-relaxed max-w-2xl">
            Your private sanctuary for talking things through, writing or
            transcribing voice notes, and tracking how you feel over time.
          </p>
        </div>

        {/* Clean Segmented Tab Bar */}
        <div
          role="tablist"
          aria-label="Understand tools"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)]"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-[rgba(139,92,246,0.22)] text-[#F3F0FA]'
                    : 'text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Preserved Working Sections Wrapped in High-Contrast Sanctuary Frame */}
      <div className="rounded-3xl bg-[#FAF8F4] text-[#1E2421] border border-[rgba(196,181,253,0.18)] overflow-hidden shadow-[0_18px_48px_-20px_rgba(0,0,0,0.8)]">
        {activeTab === 'ai_listener' && (
          <ListenSection
            currentUser={currentUser}
            onOpenSignIn={onOpenSignIn}
            onOpenCrisisSupport={onOpenCrisisSupport}
          />
        )}

        {activeTab === 'journal' && (
          <ReflectSection
            currentUser={currentUser}
            hasPremiumAccess={hasPremiumAccess}
            diaryEntries={diaryEntries}
            voiceJournals={voiceJournals}
            memories={memories}
            innerEntries={innerEntries}
            innerReflections={innerReflections}
            innerPrivacyPrefs={innerPrivacyPrefs}
            onOpenSignIn={onOpenSignIn}
            onOpenUpgrade={() => {}}
            onOpenCrisisSupport={onOpenCrisisSupport}
          />
        )}

        {activeTab === 'check_ins' && (
          <GrowSection
            currentUser={currentUser}
            growthItems={growthItems}
            onOpenSignIn={onOpenSignIn}
            onOpenCrisisSupport={onOpenCrisisSupport}
          />
        )}

        {activeTab === 'insights' && (
          <DiscoverSection
            currentUser={currentUser}
            hasPremiumAccess={hasPremiumAccess}
            dailyCheckIns={dailyCheckIns}
            innerEntries={innerEntries}
            innerReflections={innerReflections}
            innerPrivacyPrefs={innerPrivacyPrefs}
            onOpenSignIn={onOpenSignIn}
            onOpenUpgrade={() => {}}
            onNavigate={onNavigateLegacy}
          />
        )}
      </div>
    </div>
  );
};

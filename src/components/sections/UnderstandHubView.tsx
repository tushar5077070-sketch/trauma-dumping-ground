import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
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
  notifyCheckInReminders?: boolean;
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
  notifyCheckInReminders = true,
  onOpenSignIn,
  onOpenCrisisSupport,
  onNavigateLegacy,
}) => {
  const [activeTab, setActiveTab] = useState<UnderstandTab>(initialTab);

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
            Your private space to talk things through, write or transcribe voice
            notes, and notice how you feel over time.
          </p>
        </div>

        {/* Single-line horizontally scrollable tab bar on mobile */}
        <div
          role="tablist"
          aria-label="Understand tools"
          className="flex items-center gap-1 p-1 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] overflow-x-auto max-w-full sm:inline-flex"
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
                className={`h-10 sm:h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[rgba(139,92,246,0.24)] text-[#F3F0FA]'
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

      {/* Unified Dark Obsidian & Violet Surface */}
      <div className="rounded-3xl unsaid-card overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'ai_listener' && (
              <ListenSection
                currentUser={currentUser}
                onOpenSignIn={onOpenSignIn}
                onOpenCrisisSupport={onOpenCrisisSupport}
                onOpenConnect={() => onNavigateLegacy('connect')}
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
                dailyCheckIns={dailyCheckIns}
                notifyCheckInReminders={notifyCheckInReminders}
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
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

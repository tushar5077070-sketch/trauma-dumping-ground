import React, { useMemo } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, Compass, LogIn } from 'lucide-react';
import {
  CHECK_IN_MOODS,
  DailyCheckIn,
  DISCOVERY_PROMPTS,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
  UnsaidSection,
} from '../../types/garden';
import { EmotionalPatternsTab } from '../innergarden/EmotionalPatternsTab';

interface DiscoverSectionProps {
  currentUser: User | null;
  hasPremiumAccess: boolean;
  dailyCheckIns: DailyCheckIn[];
  innerEntries: InnerJournalEntry[];
  innerReflections: InnerReflectionMemory[];
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  onOpenSignIn: () => void;
  onOpenUpgrade: (featureName?: string) => void;
  onNavigate: (section: UnsaidSection) => void;
}

export const DiscoverSection: React.FC<DiscoverSectionProps> = ({
  currentUser,
  dailyCheckIns,
  innerEntries,
  innerReflections,
  innerPrivacyPrefs,
  onOpenSignIn,
  onNavigate,
}) => {
  const moodDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    dailyCheckIns.forEach((c) => {
      counts.set(c.mood, (counts.get(c.mood) || 0) + 1);
    });
    const total = dailyCheckIns.length || 1;
    return CHECK_IN_MOODS.map((m) => ({
      ...m,
      count: counts.get(m.id) || 0,
      pct: Math.round(((counts.get(m.id) || 0) / total) * 100),
    }))
      .filter((m) => m.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [dailyCheckIns]);

  if (!currentUser) {
    return (
      <div className="px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-lg mx-auto text-center space-y-5">
          <span className="w-12 h-12 rounded-2xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.22)] text-[#C4B5FD] inline-flex items-center justify-center mx-auto">
            <Compass className="w-5 h-5" />
          </span>
          <div className="space-y-2">
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA]">
              Understand your emotional rhythm over time.
            </h2>
            <p className="text-sm text-[#A9A0BE] leading-relaxed">
              Sign in privately to view your check-in patterns, guided
              self-discovery prompts, and personal reflection insights.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="unsaid-btn-primary h-10 px-5 text-xs sm:text-sm"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to View Insights</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 sm:px-8 py-7 sm:py-9 space-y-8">
      <header className="pb-5 border-b border-[rgba(196,181,253,0.10)] space-y-1.5 max-w-2xl">
        <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA]">
          Patterns & quiet clarity
        </h2>
        <p className="text-sm text-[#A9A0BE] leading-relaxed">
          Notice what recurs across your own check-ins and reflections — never
          labels, never clinical diagnoses.
        </p>
      </header>

      {/* Check-In Rhythm */}
      <section className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#F3F0FA]">
              Your check-in rhythm
            </h3>
            <p className="text-xs text-[#8D84A5] mt-0.5">
              Built strictly from your own private daily check-ins.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#958CB0]">
            {dailyCheckIns.length}{' '}
            {dailyCheckIns.length === 1 ? 'check-in' : 'check-ins'}
          </span>
        </div>

        {dailyCheckIns.length === 0 ? (
          <div className="p-5 rounded-xl bg-white/[0.02] border border-[rgba(196,181,253,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#A9A0BE]">
              Log your first mood in Check-Ins to begin seeing your rhythm here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('grow')}
              className="unsaid-btn-primary self-start sm:self-center h-9 px-4 text-xs shrink-0"
            >
              Log a Check-In
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {moodDistribution.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.08)] space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#EDE9FE] inline-flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: item.dotColor }}
                        aria-hidden="true"
                      />
                      {item.id}
                    </span>
                    <span className="font-mono tabular-nums text-[#958CB0]">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.pct}%`,
                        backgroundColor: item.dotColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="divide-y divide-[rgba(196,181,253,0.08)] border-t border-[rgba(196,181,253,0.08)] pt-2">
              {dailyCheckIns.slice(0, 5).map((entry) => (
                <div
                  key={entry.checkInId}
                  className="py-2.5 flex items-baseline justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#F3F0FA]">
                      {entry.mood}
                    </span>
                    {entry.note && (
                      <span className="text-[#958CB0] ml-2">
                        — {entry.note}
                      </span>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-[#7D7594] shrink-0">
                    {entry.dateKey}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Guided Prompts */}
      <section className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-[#F3F0FA]">
            Guided reflection prompts
          </h3>
          <p className="text-xs text-[#8D84A5] mt-0.5">
            Carry any prompt into your private journal whenever you have five quiet minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DISCOVERY_PROMPTS.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[#C4B5FD]">
                  {item.pillar}
                </p>
                <p className="font-editorial text-xl font-semibold text-[#F3F0FA] leading-snug">
                  {item.question}
                </p>
                <p className="text-xs text-[#958CB0] leading-relaxed">
                  {item.hint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reflect')}
                className="self-start text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] inline-flex items-center gap-1 cursor-pointer min-h-[32px]"
              >
                <span>Write in journal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Reflections Over Time */}
      {innerReflections.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold text-[#F3F0FA]">
              Your saved reflections over time
            </h3>
            <p className="text-xs text-[#8D84A5] mt-0.5">
              Generated strictly from journal entries you explicitly opted in.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {innerReflections.slice(0, 4).map((refl) => (
              <div
                key={refl.reflectionId}
                className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-4 space-y-2"
              >
                <p className="text-[11px] text-[#C4B5FD] tabular-nums">
                  {refl.periodType === 'monthly' ? 'Monthly' : 'Weekly'} ·{' '}
                  {refl.periodLabel}
                </p>
                <h4 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                  {refl.title}
                </h4>
                <p className="text-xs text-[#B1A8C5] leading-relaxed line-clamp-3">
                  {refl.reflectionText}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Emotional Pattern Tracker */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[#C4B5FD]" />
          <h3 className="text-base font-semibold text-[#F3F0FA]">
            Descriptive emotional patterns
          </h3>
        </div>

        <EmotionalPatternsTab
          userId={currentUser.uid}
          entries={innerEntries}
          reflections={innerReflections}
          prefs={innerPrivacyPrefs}
        />
      </section>
    </div>
  );
};

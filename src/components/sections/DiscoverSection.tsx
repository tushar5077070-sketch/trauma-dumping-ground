import React, { useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Compass,
  Lock,
  LogIn,
  Sparkles,
} from 'lucide-react';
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
  hasPremiumAccess,
  dailyCheckIns,
  innerEntries,
  innerReflections,
  innerPrivacyPrefs,
  onOpenSignIn,
  onOpenUpgrade,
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
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="rounded-2xl bg-white border border-[#E7E2D8] p-7 sm:p-10 text-center space-y-5">
          <span className="w-11 h-11 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] inline-flex items-center justify-center mx-auto">
            <Compass className="w-5 h-5" />
          </span>
          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
              Pillar VI · Discover
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
              Understand your emotional landscape over time.
            </h2>
            <p className="text-sm text-[#5C6660] leading-relaxed">
              Sign in to view your private emotional check-in rhythm, guided values & strengths prompts, and consent-based emotional pattern insights.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to Explore Discover</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 sm:py-10 space-y-8">
      {/* Header */}
      <header className="pb-6 border-b border-[#E7E2D8] space-y-1.5 max-w-2xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
          Pillar VI · Discover · Self-Awareness Without Labels
        </p>
        <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
          Patterns, values, and quiet clarity.
        </h2>
        <p className="text-sm text-[#5C6660] leading-relaxed">
          Reflect on what recurs across your check-ins and journal entries so you can recognise your own strengths, boundaries, and needs—never clinical diagnoses.
        </p>
      </header>

      {/* Free Check-In Emotional Rhythm Overview */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Your Check-In Rhythm
            </h3>
            <p className="text-xs text-[#5C6660] mt-0.5">
              Generated strictly from your own optional daily check-ins.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#5C6660]">
            {dailyCheckIns.length}{' '}
            {dailyCheckIns.length === 1 ? 'check-in' : 'check-ins'} recorded
          </span>
        </div>

        {dailyCheckIns.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#FAF8F4] border border-[#EBE6DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#5C6660]">
              Write privately in Reflect whenever you want to capture how you are feeling and trace your emotional rhythm over time.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('reflect')}
              className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-[#2F5241] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Open Reflect
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {moodDistribution.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[#FAF8F4] border border-[#EBE6DC] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E2421] inline-flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: item.dotColor }}
                      />
                      {item.id}
                    </span>
                    <span className="font-mono tabular-nums text-[#5C6660]">
                      {item.count} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E7E2D8] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${item.pct}%`,
                        backgroundColor: item.dotColor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Recent check-in notes */}
            <div className="divide-y divide-[#EFEBE2] border-t border-[#EFEBE2] pt-2">
              {dailyCheckIns.slice(0, 5).map((entry) => (
                <div
                  key={entry.checkInId}
                  className="py-2.5 flex items-baseline justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#1E2421]">
                      {entry.mood}
                    </span>
                    {entry.note && (
                      <span className="text-[#5C6660] ml-2">
                        — {entry.note}
                      </span>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-[#7A847E] shrink-0">
                    {entry.dateKey}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Guided Values, Strengths & Relationships Discovery */}
      <section className="space-y-3">
        <div>
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            Guided Self-Discovery Reflections
          </h3>
          <p className="text-xs text-[#5C6660] mt-0.5">
            Take any of these prompts into your private Reflect diary whenever you have five quiet minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DISCOVERY_PROMPTS.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-[#E7E2D8] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#2F5241]">
                  {item.pillar}
                </p>
                <p className="font-editorial text-xl font-semibold text-[#1E2421] leading-snug">
                  {item.question}
                </p>
                <p className="text-xs text-[#5C6660] leading-relaxed">
                  {item.hint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reflect')}
                className="self-start text-xs font-medium text-[#2F5241] hover:underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Reflect privately</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Advanced AI Emotional Patterns (Secret Garden Trial / Premium) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#7A6FA8]" />
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            Deep Emotional Pattern Tracker
          </h3>
        </div>

        {hasPremiumAccess ? (
          <EmotionalPatternsTab
            userId={currentUser.uid}
            entries={innerEntries}
            reflections={innerReflections}
            prefs={innerPrivacyPrefs}
          />
        ) : (
          <div className="rounded-2xl bg-white border border-[#E7E2D8] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-xs font-semibold text-[#2F5241] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Secret Garden · 30-Day Free Trial (No Card Required)</span>
              </p>
              <p className="text-sm text-[#5C6660] leading-relaxed">
                Unlock consent-based AI theme extraction across your opted-in voice and text journals to notice recurring life themes and gentle emotional shifts over weeks and months.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenUpgrade('Deep Emotional Pattern Tracker')}
              className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium whitespace-nowrap cursor-pointer shrink-0"
            >
              Start 30-Day Free Trial
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

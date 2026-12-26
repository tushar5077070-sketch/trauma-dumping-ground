import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  Check,
  Info,
  Loader2,
} from 'lucide-react';
import {
  ExtractedThemeItem,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
} from '../../types/garden';
import {
  classifyEmotionWithGemini,
  extractThemesWithGemini,
} from '../../services/innerGardenAiService';
import { updateInnerJournalEntry } from '../../services/innerGardenService';
import { addDaysIso, getTodayIsoDate } from '../../services/secretGardenService';

interface EmotionalPatternsTabProps {
  userId: string;
  entries: InnerJournalEntry[];
  reflections: InnerReflectionMemory[];
  prefs: InnerPrivacyPrefs | null;
}

export const EmotionalPatternsTab: React.FC<EmotionalPatternsTabProps> = ({
  userId,
  entries,
  reflections,
  prefs,
}) => {
  const [trendWindow, setTrendWindow] = useState<'weekly' | 'monthly'>('weekly');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extractedThemes, setExtractedThemes] = useState<ExtractedThemeItem[]>(
    []
  );

  const aiConsent = Boolean(prefs?.allowAiProcessingConsent);

  const optedInWithText = useMemo(
    () =>
      entries.filter(
        (e) =>
          e.allowAiAnalysis &&
          e.transcript &&
          e.transcript.trim().length >= 5
      ),
    [entries]
  );

  const entriesNeedingAnalysis = useMemo(
    () => optedInWithText.filter((e) => !e.primaryEmotion),
    [optedInWithText]
  );

  const analyzedEntries = useMemo(
    () =>
      entries.filter(
        (e) => Boolean(e.primaryEmotion) || e.emotions.length > 0
      ),
    [entries]
  );

  const handleAnalyzeOptedIn = async () => {
    if (!aiConsent) {
      setErrorMsg(
        'Please enable AI consent before analyzing opted-in entries.'
      );
      return;
    }
    if (optedInWithText.length === 0) {
      setErrorMsg(
        'No opted-in entries with text found. Opt in entries in Voice Journal or Reflections first.'
      );
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const targetList =
        entriesNeedingAnalysis.length > 0
          ? entriesNeedingAnalysis.slice(0, 12)
          : optedInWithText.slice(0, 12);

      for (const entry of targetList) {
        const res = await classifyEmotionWithGemini({
          text: entry.transcript,
          aiConsent: true,
        });
        await updateInnerJournalEntry(userId, entry.entryId, {
          primaryEmotion: res.primaryEmotion,
          emotions: res.emotions,
          emotionConfidenceNote: res.interpretationNote,
        });
      }

      const themeRes = await extractThemesWithGemini({
        entries: optedInWithText.map((e) => ({
          id: e.entryId,
          date: e.recordedDate,
          text: e.transcript,
        })),
        aiConsent: true,
      });
      setExtractedThemes(themeRes.themes);

      setStatusMsg(
        `Interpreted ${targetList.length} opted-in ${
          targetList.length === 1 ? 'entry' : 'entries'
        } and refreshed themes.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to analyze opted-in entries right now.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const emotionFrequency = useMemo(() => {
    const counts = new Map<
      string,
      { label: string; count: number; intensitySum: number }
    >();

    for (const entry of analyzedEntries) {
      const items =
        entry.emotions.length > 0
          ? entry.emotions
          : entry.primaryEmotion
          ? [{ label: entry.primaryEmotion, intensity: 60 }]
          : [];

      for (const item of items) {
        const key = item.label.trim();
        if (!key) continue;
        const curr = counts.get(key) || { label: key, count: 0, intensitySum: 0 };
        curr.count += 1;
        curr.intensitySum += item.intensity;
        counts.set(key, curr);
      }
    }

    return Array.from(counts.values())
      .map((item) => ({
        label: item.label,
        count: item.count,
        avgIntensity: Math.round(item.intensitySum / item.count),
      }))
      .sort((a, b) => b.count - a.count || b.avgIntensity - a.avgIntensity)
      .slice(0, 7);
  }, [analyzedEntries]);

  const displayThemes = useMemo(() => {
    if (extractedThemes.length > 0) {
      return extractedThemes.map((t) => ({
        theme: t.theme,
        count: t.frequency,
        description: t.description,
      }));
    }

    const themeMap = new Map<string, number>();
    for (const e of entries) {
      for (const t of e.themes || []) {
        themeMap.set(t, (themeMap.get(t) || 0) + 1);
      }
    }
    for (const r of reflections) {
      for (const t of r.recurringThemes || []) {
        themeMap.set(t, (themeMap.get(t) || 0) + 1);
      }
    }
    return Array.from(themeMap.entries())
      .map(([theme, count]) => ({ theme, count, description: '' }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [extractedThemes, entries, reflections]);

  const trendSeries = useMemo(() => {
    const days = trendWindow === 'weekly' ? 7 : 30;
    const today = getTodayIsoDate();
    const startIso = addDaysIso(new Date(), -(days - 1));

    const byDate = new Map<
      string,
      { date: string; avgIntensity: number; count: number; primary: string }
    >();

    for (let i = 0; i < days; i++) {
      const iso = addDaysIso(new Date(), -(days - 1 - i));
      byDate.set(iso, { date: iso, avgIntensity: 0, count: 0, primary: '' });
    }

    for (const e of analyzedEntries) {
      const d = e.recordedDate;
      if (!d || d < startIso || d > today) continue;
      const bucket = byDate.get(d);
      if (!bucket) continue;
      const entryIntensity =
        e.emotions[0]?.intensity ?? (e.primaryEmotion ? 60 : 0);
      if (entryIntensity > 0) {
        const nextCount = bucket.count + 1;
        bucket.avgIntensity = Math.round(
          (bucket.avgIntensity * bucket.count + entryIntensity) / nextCount
        );
        bucket.count = nextCount;
        bucket.primary = e.primaryEmotion || bucket.primary;
      }
    }

    return Array.from(byDate.values());
  }, [analyzedEntries, trendWindow]);

  const activeTrendDays = trendSeries.filter((p) => p.count > 0);

  const milestones = useMemo(() => {
    const totalMinutesSpoken = Math.round(
      entries.reduce((acc, e) => acc + (e.durationSeconds || 0), 0) / 60
    );
    const distinctDays = new Set(
      entries.map((e) => e.recordedDate).filter(Boolean)
    ).size;

    return [
      {
        label: 'Entries saved',
        value: `${entries.length}`,
        achieved: entries.length >= 1,
        note: entries.length >= 1 ? 'Vault started' : 'Waiting for first entry',
      },
      {
        label: 'Days checked in',
        value: `${distinctDays}`,
        achieved: distinctDays >= 3,
        note: distinctDays >= 3 ? 'Steady rhythm' : '3 days unlocks note',
      },
      {
        label: 'Minutes spoken',
        value: `${totalMinutesSpoken}m`,
        achieved: totalMinutesSpoken >= 1,
        note: totalMinutesSpoken >= 1 ? 'Voice active' : 'Record a note',
      },
      {
        label: 'Reflections',
        value: `${reflections.length}`,
        achieved: reflections.length >= 1,
        note: reflections.length >= 1 ? 'Timeline begun' : 'Generate anytime',
      },
    ];
  }, [entries, reflections]);

  const hasEnoughChartData = analyzedEntries.length >= 2;
  const maxFreq = Math.max(1, ...emotionFrequency.map((e) => e.count));

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] flex items-start gap-3">
        <Info className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
        <p className="text-xs text-[#B1A8C5] leading-relaxed">
          <strong className="text-[#F3F0FA]">Approximate estimates only:</strong>{' '}
          Emotional tone labels and trends come strictly from your opted-in
          entries and are never a clinical assessment or diagnosis.
        </p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.22)] text-xs text-[#EDE9FE]">
          <Check className="w-4 h-4 text-[#C4B5FD] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-xs text-[#FECDD3]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs sm:text-sm font-semibold text-[#F3F0FA]">
            Analyze opted-in journal entries
          </p>
          <p className="text-xs text-[#8D84A5]">
            <span className="font-mono tabular-nums text-[#EDE9FE]">
              {analyzedEntries.length}
            </span>{' '}
            interpreted ·{' '}
            <span className="font-mono tabular-nums text-[#EDE9FE]">
              {entriesNeedingAnalysis.length}
            </span>{' '}
            awaiting
          </p>
        </div>

        <button
          type="button"
          disabled={isAnalyzing || !aiConsent || optedInWithText.length === 0}
          onClick={handleAnalyzeOptedIn}
          className="unsaid-btn-primary h-10 px-4 text-xs shrink-0"
        >
          {isAnalyzing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <BarChart3 className="w-4 h-4" />
          )}
          <span>
            {isAnalyzing
              ? 'Interpreting...'
              : entriesNeedingAnalysis.length > 0
              ? 'Interpret Entries'
              : 'Refresh Patterns'}
          </span>
        </button>
      </div>

      {/* Milestones */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {milestones.map((m) => (
          <div
            key={m.label}
            className="p-4 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <Award
                className={`w-4 h-4 ${
                  m.achieved ? 'text-[#C4B5FD]' : 'text-[#4E4566]'
                }`}
              />
              <span className="font-mono text-xl font-medium text-[#F3F0FA] tabular-nums">
                {m.value}
              </span>
            </div>
            <p className="text-xs font-medium text-[#EDE9FE]">{m.label}</p>
            <p className="text-[11px] text-[#847B9C]">{m.note}</p>
          </div>
        ))}
      </div>

      {!hasEnoughChartData ? (
        <div className="p-9 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2.5">
          <BarChart3 className="w-7 h-7 text-[#C4B5FD] mx-auto opacity-75" />
          <h3 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
            Waiting for at least 2 interpreted entries
          </h3>
          <p className="text-xs sm:text-sm text-[#958CB0] max-w-lg mx-auto leading-relaxed">
            Charts only show real patterns from your own private entries — never
            placeholder graphs.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-4">
            <div className="space-y-0.5">
              <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                Frequently expressed tones
              </h3>
              <p className="text-[11px] text-[#8D84A5]">
                Count & average intensity across interpreted entries
              </p>
            </div>

            <div className="space-y-3">
              {emotionFrequency.map((item) => {
                const widthPct = Math.max(
                  10,
                  Math.round((item.count / maxFreq) * 100)
                );
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#EDE9FE]">
                        {item.label}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#8D84A5]">
                        {item.count} · {item.avgIntensity}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#8B5CF6] transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                  {trendWindow === 'weekly' ? '7-day trend' : '30-day trend'}
                </h3>
                <p className="text-[11px] text-[#8D84A5] tabular-nums">
                  {activeTrendDays.length} active{' '}
                  {activeTrendDays.length === 1 ? 'day' : 'days'}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)]">
                {(['weekly', 'monthly'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={trendWindow === w}
                    onClick={() => setTrendWindow(w)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-medium cursor-pointer ${
                      trendWindow === w
                        ? 'bg-[rgba(139,92,246,0.24)] text-[#F3F0FA]'
                        : 'text-[#958CB0]'
                    }`}
                  >
                    {w === 'weekly' ? '7d' : '30d'}
                  </button>
                ))}
              </div>
            </div>

            {activeTrendDays.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-[#100D18] text-xs text-[#8D84A5]">
                No interpreted entries dated inside this window yet.
              </div>
            ) : (
              <div className="space-y-3">
                <svg
                  viewBox="0 0 360 140"
                  role="img"
                  aria-label="Emotional intensity trend over dates"
                  className="w-full h-36 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.10)]"
                >
                  <line
                    x1="24"
                    y1="25"
                    x2="344"
                    y2="25"
                    stroke="#2A233D"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1="24"
                    y1="68"
                    x2="344"
                    y2="68"
                    stroke="#2A233D"
                    strokeDasharray="3 3"
                  />
                  <line x1="24" y1="112" x2="344" y2="112" stroke="#3D3256" />

                  <text x="4" y="29" fontSize="8" fill="#847B9C">
                    100
                  </text>
                  <text x="8" y="72" fontSize="8" fill="#847B9C">
                    50
                  </text>
                  <text x="12" y="115" fontSize="8" fill="#847B9C">
                    0
                  </text>

                  {activeTrendDays.length >= 2 && (
                    <polyline
                      fill="none"
                      stroke="#A78BFA"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={trendSeries
                        .map((pt, idx) => {
                          if (pt.count === 0) return null;
                          const x =
                            28 +
                            (idx / Math.max(1, trendSeries.length - 1)) * 310;
                          const y = 112 - (pt.avgIntensity / 100) * 85;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .filter(Boolean)
                        .join(' ')}
                    />
                  )}

                  {trendSeries.map((pt, idx) => {
                    if (pt.count === 0) return null;
                    const x =
                      28 + (idx / Math.max(1, trendSeries.length - 1)) * 310;
                    const y = 112 - (pt.avgIntensity / 100) * 85;
                    return (
                      <g key={pt.date}>
                        <circle
                          cx={x}
                          cy={y}
                          r={4.5}
                          fill="#C4B5FD"
                          stroke="#100D18"
                          strokeWidth={2}
                        >
                          <title>
                            {`${pt.date}: ${pt.primary || 'Reflective'} (${pt.avgIntensity}%)`}
                          </title>
                        </circle>
                      </g>
                    );
                  })}
                </svg>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#958CB0]">
                  {activeTrendDays.map((d) => (
                    <span key={d.date} className="font-mono tabular-nums">
                      {d.date.slice(5)}:{' '}
                      <strong className="font-sans text-[#EDE9FE]">
                        {d.primary}
                      </strong>{' '}
                      ({d.avgIntensity}%)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="lg:col-span-2 p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-3">
            <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
              Recurring themes
            </h3>
            {displayThemes.length === 0 ? (
              <p className="text-xs text-[#8D84A5]">
                No themes extracted yet. Refresh patterns above or generate a
                reflection.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {displayThemes.map((t) => (
                  <div
                    key={t.theme}
                    className="p-3.5 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.10)] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#EDE9FE]">
                        {t.theme}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#C4B5FD]">
                        {t.count}x
                      </span>
                    </div>
                    {t.description && (
                      <p className="text-[11px] text-[#958CB0] leading-relaxed">
                        {t.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

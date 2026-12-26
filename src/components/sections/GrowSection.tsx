import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Check,
  CheckCircle2,
  Circle,
  LogIn,
  Plus,
  Sprout,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  CHECK_IN_MOODS,
  CheckInMood,
  DailyCheckIn,
  GrowthItem,
  GrowthItemKind,
} from '../../types/garden';
import {
  createGrowthItem,
  deleteGrowthItem,
  logGrowthPractice,
  saveTodayCheckIn,
} from '../../services/unsaidEcosystemService';

interface GrowSectionProps {
  currentUser: User | null;
  growthItems: GrowthItem[];
  dailyCheckIns?: DailyCheckIn[];
  notifyCheckInReminders?: boolean;
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
}

const CONFIDENCE_EXERCISES = [
  {
    id: 'quiet-win',
    title: 'Name one quiet win',
    prompt:
      'A small boundary you kept, a task you finished while tired, or a kind choice you made this week.',
    kind: 'milestone' as GrowthItemKind,
  },
  {
    id: 'gentle-habit',
    title: 'A 5-minute unplugged pause',
    prompt:
      'Step away from screens for five minutes each afternoon to notice your breathing.',
    kind: 'habit' as GrowthItemKind,
  },
  {
    id: 'steady-goal',
    title: 'Speak gently to yourself',
    prompt:
      'Replace one harsh inner criticism today with a realistic, compassionate sentence.',
    kind: 'goal' as GrowthItemKind,
  },
];

function getLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const GrowSection: React.FC<GrowSectionProps> = ({
  currentUser,
  growthItems,
  dailyCheckIns = [],
  notifyCheckInReminders = true,
  onOpenSignIn,
  onOpenCrisisSupport,
}) => {
  const todayKey = getLocalDateKey();
  const todayExisting = useMemo(
    () => dailyCheckIns.find((c) => c.dateKey === todayKey) || null,
    [dailyCheckIns, todayKey]
  );

  const [selectedMood, setSelectedMood] = useState<CheckInMood>(
    todayExisting?.mood || CHECK_IN_MOODS[0].id
  );
  const [checkInNote, setCheckInNote] = useState(todayExisting?.note || '');
  const [savingCheckIn, setSavingCheckIn] = useState(false);
  const [checkInSavedMsg, setCheckInSavedMsg] = useState<string | null>(null);
  const skipKey = currentUser
    ? `unsaid_checkin_skip_${currentUser.uid}_${todayKey}`
    : '';
  const [skippedToday, setSkippedToday] = useState(false);

  React.useEffect(() => {
    if (!skipKey) {
      setSkippedToday(false);
      return;
    }
    try {
      setSkippedToday(window.localStorage.getItem(skipKey) === '1');
    } catch {
      setSkippedToday(false);
    }
  }, [skipKey]);

  const handleSkipToday = () => {
    if (!skipKey) return;
    try {
      window.localStorage.setItem(skipKey, '1');
    } catch {
      // Ignore storage errors
    }
    setSkippedToday(true);
    setCheckInSavedMsg(null);
  };

  const handleUndoSkip = () => {
    if (!skipKey) return;
    try {
      window.localStorage.removeItem(skipKey);
    } catch {
      // Ignore storage errors
    }
    setSkippedToday(false);
  };

  const [kind, setKind] = useState<GrowthItemKind>('habit');
  const [title, setTitle] = useState('');
  const [reflection, setReflection] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | GrowthItemKind>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  React.useEffect(() => {
    if (todayExisting) {
      setSelectedMood(todayExisting.mood);
      setCheckInNote(todayExisting.note || '');
    }
  }, [todayExisting?.checkInId, todayExisting?.mood, todayExisting?.note]);

  const filteredItems = useMemo(() => {
    if (filterKind === 'all') return growthItems;
    return growthItems.filter((item) => item.kind === filterKind);
  }, [growthItems, filterKind]);

  const milestonesCount = useMemo(
    () =>
      growthItems.filter((g) => g.kind === 'milestone' || g.isCompleted).length,
    [growthItems]
  );

  const totalPractices = useMemo(
    () => growthItems.reduce((sum, g) => sum + (g.completedCount || 0), 0),
    [growthItems]
  );

  if (!currentUser) {
    return (
      <div className="px-5 sm:px-8 py-12 sm:py-16">
        <div className="max-w-lg mx-auto text-center space-y-5">
          <span className="w-12 h-12 rounded-2xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.22)] text-[#C4B5FD] inline-flex items-center justify-center mx-auto">
            <Sprout className="w-5 h-5" />
          </span>
          <div className="space-y-2">
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA]">
              Daily check-ins without streak pressure.
            </h2>
            <p className="text-sm text-[#A9A0BE] leading-relaxed">
              Sign in privately to log how you feel each day, keep gentle habits,
              and notice quiet personal progress over time.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="unsaid-btn-primary h-10 px-5 text-xs sm:text-sm"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to Start</span>
          </button>
        </div>
      </div>
    );
  }

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCheckIn(true);
    setCheckInSavedMsg(null);
    try {
      await saveTodayCheckIn(currentUser.uid, selectedMood, checkInNote);
      setCheckInSavedMsg('Check-in saved privately for today.');
      window.setTimeout(() => setCheckInSavedMsg(null), 3000);
    } catch (err) {
      setCheckInSavedMsg(
        err instanceof Error ? err.message : 'Could not save check-in.'
      );
    } finally {
      setSavingCheckIn(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim()) {
      setErrorMsg('Please write a short title first.');
      return;
    }
    setIsSaving(true);
    try {
      await createGrowthItem(currentUser.uid, {
        kind,
        title,
        reflection,
      });
      setTitle('');
      setReflection('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save right now.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handlePractice = async (item: GrowthItem) => {
    setBusyId(item.itemId);
    try {
      await logGrowthPractice(currentUser.uid, item);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    setBusyId(itemId);
    try {
      await deleteGrowthItem(currentUser.uid, itemId);
    } finally {
      setBusyId(null);
    }
  };

  const applyExercise = (ex: (typeof CONFIDENCE_EXERCISES)[number]) => {
    setKind(ex.kind);
    setTitle(ex.title);
    setReflection(ex.prompt);
  };

  return (
    <div className="px-5 sm:px-8 py-7 sm:py-9 space-y-8">
      {/* Daily Emotional Check-In — Live One-Tap Widget */}
      <section className="rounded-2xl bg-gradient-to-br from-[rgba(139,92,246,0.12)] via-white/[0.02] to-transparent border border-[rgba(196,181,253,0.20)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
              How are you arriving today?
            </h2>
            <p className="text-xs text-[#958CB0] mt-0.5">
              {todayExisting
                ? `Logged earlier today as ${todayExisting.mood} — update anytime.`
                : skippedToday
                ? 'Skipped for today. No pressure — check in whenever you feel like it.'
                : !notifyCheckInReminders
                ? 'Check-in reminders are paused in Profile settings — you can still log a check-in anytime.'
                : 'A calm, optional daily check-in. No streaks, scores, or pressure.'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#8D84A5]">
            {todayKey}
          </span>
        </div>

        {skippedToday && !todayExisting ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)]">
            <p className="text-xs text-[#B1A8C5]">
              Taking a quiet break from check-ins today is always okay.
            </p>
            <button
              type="button"
              onClick={handleUndoSkip}
              className="unsaid-btn-secondary h-8 px-3 text-xs shrink-0"
            >
              Check In Anyway
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveCheckIn} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CHECK_IN_MOODS.map((mood) => {
                const active = selectedMood === mood.id;
                return (
                  <button
                    key={mood.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMood(mood.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-[rgba(139,92,246,0.24)] border-[rgba(196,181,253,0.42)] text-[#F3F0FA]'
                        : 'bg-white/[0.025] border-[rgba(196,181,253,0.10)] text-[#B1A8C5] hover:border-[rgba(196,181,253,0.24)] hover:text-[#EDE9FE]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: mood.dotColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{mood.id}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                maxLength={240}
                value={checkInNote}
                onChange={(e) => setCheckInNote(e.target.value)}
                placeholder="Optional one-line note on what shaped your mood..."
                className="unsaid-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
              />
              <div className="flex items-center gap-2 shrink-0">
                {!todayExisting && (
                  <button
                    type="button"
                    onClick={handleSkipToday}
                    className="unsaid-btn-secondary h-11 sm:h-auto sm:py-2.5 px-4 text-xs"
                  >
                    Skip Today
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingCheckIn}
                  className="unsaid-btn-primary h-11 sm:h-auto sm:py-2.5 px-5 text-xs flex-1 sm:flex-none"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {savingCheckIn
                      ? 'Saving...'
                      : todayExisting
                      ? 'Update Check-In'
                      : 'Save Check-In'}
                  </span>
                </button>
              </div>
            </div>

            {checkInSavedMsg && (
              <p className="text-xs text-[#C4B5FD]">{checkInSavedMsg}</p>
            )}
          </form>
        )}

        {/* Recent Check-Ins History */}
        {dailyCheckIns.length > 0 && (
          <div className="pt-4 border-t border-[rgba(196,181,253,0.12)] space-y-2.5">
            <p className="text-xs font-medium text-[#958CB0] tabular-nums">
              Previous check-ins ({dailyCheckIns.length})
            </p>
            <div className="divide-y divide-[rgba(196,181,253,0.08)] max-h-56 overflow-y-auto unsaid-scroll pr-1">
              {dailyCheckIns.slice(0, 14).map((entry) => {
                const moodMeta = CHECK_IN_MOODS.find((m) => m.id === entry.mood);
                return (
                  <div
                    key={entry.checkInId}
                    className="py-2.5 flex items-baseline justify-between gap-4 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: moodMeta?.dotColor || '#C4B5FD' }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#F3F0FA] shrink-0">
                        {entry.mood}
                      </span>
                      {entry.note && (
                        <span className="text-[#958CB0] truncate">
                          — {entry.note}
                        </span>
                      )}
                    </div>
                    <span className="font-mono tabular-nums text-[#7D7594] shrink-0">
                      {entry.dateKey}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Header for Personal Intentions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[rgba(196,181,253,0.10)]">
        <div className="space-y-1 max-w-xl">
          <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
            Gentle intentions & quiet wins
          </h3>
          <p className="text-xs sm:text-sm text-[#A9A0BE] leading-relaxed">
            Missing a day never resets anything here. Return whenever you have space.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs tabular-nums text-[#B1A8C5] shrink-0">
          <div>
            <span className="text-[#847B9C] block text-[11px]">Practiced</span>
            <span className="text-lg font-semibold text-[#F3F0FA]">
              {totalPractices}
            </span>
          </div>
          <div className="w-px h-7 bg-[rgba(196,181,253,0.14)]" aria-hidden="true" />
          <div>
            <span className="text-[#847B9C] block text-[11px]">Milestones</span>
            <span className="text-lg font-semibold text-[#C4B5FD]">
              {milestonesCount}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add Intention + Grounding Starters */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] p-5 space-y-4"
          >
            <h4 className="text-sm font-semibold text-[#F3F0FA]">
              Add a personal intention
            </h4>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'habit', label: 'Habit' },
                  { id: 'goal', label: 'Goal' },
                  { id: 'milestone', label: 'Milestone' },
                ] as { id: GrowthItemKind; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={kind === opt.id}
                  onClick={() => setKind(opt.id)}
                  className={`h-9 px-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    kind === opt.id
                      ? 'bg-[rgba(139,92,246,0.20)] border-[rgba(196,181,253,0.32)] text-[#F3F0FA]'
                      : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === 'habit'
                    ? 'e.g., 10 minutes of daylight'
                    : kind === 'goal'
                    ? 'e.g., Set one clear boundary'
                    : 'e.g., Asked for help today'
                }
                className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              <textarea
                rows={3}
                maxLength={600}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="Why does this matter to you? (optional)"
                className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-xs sm:text-sm resize-none"
              />
            </div>

            {errorMsg && <p className="text-xs text-[#FECDD3]">{errorMsg}</p>}

            <button
              type="submit"
              disabled={isSaving}
              className="unsaid-btn-primary w-full h-10 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Intention'}</span>
            </button>
          </form>

          <div className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#CFC6E4]">
                Gentle starters
              </p>
              <button
                type="button"
                onClick={onOpenCrisisSupport}
                className="text-xs text-[#C4B5FD] hover:text-[#EDE9FE] inline-flex items-center gap-1 cursor-pointer"
              >
                <Wind className="w-3.5 h-3.5" />
                <span>4-7-8 Breath</span>
              </button>
            </div>
            <div className="space-y-2">
              {CONFIDENCE_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => applyExercise(ex)}
                  className="w-full text-left p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-[rgba(196,181,253,0.08)] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#EDE9FE]">
                    {ex.title}
                  </p>
                  <p className="text-[11px] text-[#958CB0] mt-0.5 leading-relaxed">
                    {ex.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Active List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${growthItems.length})` },
                { id: 'habit', label: 'Habits' },
                { id: 'goal', label: 'Goals' },
                { id: 'milestone', label: 'Milestones' },
              ] as { id: 'all' | GrowthItemKind; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={filterKind === tab.id}
                onClick={() => setFilterKind(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  filterKind === tab.id
                    ? 'bg-[rgba(139,92,246,0.20)] border-[rgba(196,181,253,0.32)] text-[#F3F0FA]'
                    : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] p-9 text-center space-y-2">
              <Award className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
              <h4 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
                Open, calm, and unhurried.
              </h4>
              <p className="text-xs sm:text-sm text-[#958CB0] max-w-md mx-auto">
                Add a gentle habit, goal, or milestone whenever you feel ready.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const isBusy = busyId === item.itemId;
                return (
                  <div
                    key={item.itemId}
                    className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-[11px] text-[#8D84A5] capitalize">
                        {item.kind}
                        {item.lastPracticedDate && (
                          <span className="tabular-nums">
                            {' '}
                            · Last tended {item.lastPracticedDate}
                          </span>
                        )}
                      </p>

                      <h4
                        className={`text-sm sm:text-base font-semibold ${
                          item.isCompleted && item.kind === 'goal'
                            ? 'text-[#8D84A5] line-through'
                            : 'text-[#F3F0FA]'
                        }`}
                      >
                        {item.title}
                      </h4>

                      {item.reflection && (
                        <p className="text-xs text-[#A9A0BE] leading-relaxed">
                          {item.reflection}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.kind === 'habit' ? (
                        <button
                          type="button"
                          onClick={() => handlePractice(item)}
                          disabled={isBusy}
                          className="h-9 px-3 rounded-xl bg-[rgba(139,92,246,0.14)] hover:bg-[rgba(139,92,246,0.24)] border border-[rgba(196,181,253,0.22)] text-[#EDE9FE] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Practiced ({item.completedCount})</span>
                        </button>
                      ) : item.kind === 'goal' ? (
                        <button
                          type="button"
                          onClick={() => handlePractice(item)}
                          disabled={isBusy}
                          className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                            item.isCompleted
                              ? 'bg-[rgba(110,231,183,0.12)] border-[rgba(110,231,183,0.28)] text-emerald-200'
                              : 'bg-white/[0.03] border-[rgba(196,181,253,0.16)] text-[#CFC6E4]'
                          }`}
                        >
                          {item.isCompleted ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>{item.isCompleted ? 'Reached' : 'Mark Reached'}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-amber-200/90 px-2">
                          <Award className="w-3.5 h-3.5" />
                          <span>Kept</span>
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(item.itemId)}
                        disabled={isBusy}
                        aria-label={`Delete ${item.title}`}
                        className="w-9 h-9 rounded-xl text-[#8D84A5] hover:text-[#FDA4AF] hover:bg-[rgba(253,164,175,0.08)] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

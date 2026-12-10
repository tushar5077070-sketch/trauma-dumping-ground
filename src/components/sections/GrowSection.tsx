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
import { GrowthItem, GrowthItemKind } from '../../types/garden';
import {
  createGrowthItem,
  deleteGrowthItem,
  logGrowthPractice,
} from '../../services/unsaidEcosystemService';

interface GrowSectionProps {
  currentUser: User | null;
  growthItems: GrowthItem[];
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
}

const CONFIDENCE_EXERCISES = [
  {
    id: 'quiet-win',
    title: 'Name One Quiet Win',
    prompt:
      'Think of one small boundary you kept, one task you finished while tired, or one kind choice you made this week.',
    kind: 'milestone' as GrowthItemKind,
  },
  {
    id: 'gentle-habit',
    title: 'A 5-Minute Unplugged Pause',
    prompt:
      'Step away from comparison and screens for five minutes each afternoon to notice your breathing.',
    kind: 'habit' as GrowthItemKind,
  },
  {
    id: 'steady-goal',
    title: 'Speak to Yourself Like a Friend',
    prompt:
      'Replace one harsh inner criticism today with a realistic, compassionate sentence.',
    kind: 'goal' as GrowthItemKind,
  },
];

export const GrowSection: React.FC<GrowSectionProps> = ({
  currentUser,
  growthItems,
  onOpenSignIn,
  onOpenCrisisSupport,
}) => {
  const [kind, setKind] = useState<GrowthItemKind>('habit');
  const [title, setTitle] = useState('');
  const [reflection, setReflection] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | GrowthItemKind>('all');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="rounded-2xl bg-white border border-[#E7E2D8] p-7 sm:p-10 text-center space-y-5">
          <span className="w-11 h-11 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] inline-flex items-center justify-center mx-auto">
            <Sprout className="w-5 h-5" />
          </span>
          <div className="space-y-2 max-w-lg mx-auto">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
              Pillar IV · Grow
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
              Steady emotional growth, never a scoreboard.
            </h2>
            <p className="text-sm text-[#5C6660] leading-relaxed">
              Sign in to keep private personal goals, gentle positive habits, and quiet milestones—with zero streak-loss anxiety or competitive rankings.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to Start Growing</span>
          </button>
        </div>
      </div>
    );
  }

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
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 sm:py-10 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E7E2D8]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
            Pillar IV · Grow · Private & Non-Competitive
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
            Quiet progress at your own rhythm.
          </h2>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Cultivate gentle habits, meaningful goals, and personal milestones. Missing a day never resets your worth—every small return counts.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[#4C5650] shrink-0">
          <div className="px-3.5 py-2 rounded-lg bg-white border border-[#E7E2D8]">
            <span className="text-[#6B756F] block text-[10px] uppercase">
              Moments Practiced
            </span>
            <span className="text-base font-semibold text-[#1E2421]">
              {totalPractices}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-white border border-[#E7E2D8]">
            <span className="text-[#6B756F] block text-[10px] uppercase">
              Milestones
            </span>
            <span className="text-base font-semibold text-[#2F5241]">
              {milestonesCount}
            </span>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Add New Growth Intention + Self-Awareness Exercises */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl bg-white border border-[#E7E2D8] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Plant a Growth Intention
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'habit', label: 'Positive Habit' },
                  { id: 'goal', label: 'Gentle Goal' },
                  { id: 'milestone', label: 'Milestone' },
                ] as { id: GrowthItemKind; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setKind(opt.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    kind === opt.id
                      ? 'bg-[#EAF0EC] border-[#2F5241] text-[#1F3A2D]'
                      : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#5C6660]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <input
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === 'habit'
                    ? 'e.g., Step outside for 10 minutes of daylight'
                    : kind === 'goal'
                    ? 'e.g., Set one clear boundary this week'
                    : 'e.g., Asked for help when I needed it'
                }
                className="w-full rounded-lg bg-[#FAF8F4] border border-[#E2DDD2] px-3.5 py-2.5 text-sm text-[#1E2421] placeholder:text-[#98A09B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F5241]/25"
              />
              <textarea
                rows={3}
                maxLength={600}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="Why does this matter to you? (optional)"
                className="w-full rounded-lg bg-[#FAF8F4] border border-[#E2DDD2] px-3.5 py-2 text-xs sm:text-sm text-[#1E2421] placeholder:text-[#98A09B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F5241]/25 resize-none"
              />
            </div>

            {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save to My Growth Journey'}</span>
            </button>
          </form>

          {/* Confidence & Self-Awareness Starters */}
          <div className="rounded-2xl bg-white border border-[#E7E2D8] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6660]">
                Confidence & Grounding Starters
              </p>
              <button
                type="button"
                onClick={onOpenCrisisSupport}
                className="text-[11px] font-medium text-[#2F5241] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Wind className="w-3 h-3" />
                <span>4-7-8 Breath</span>
              </button>
            </div>
            <div className="space-y-2">
              {CONFIDENCE_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => applyExercise(ex)}
                  className="w-full text-left p-3 rounded-xl bg-[#FAF8F4] hover:bg-[#F2EFE8] border border-[#EBE6DC] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#1E2421]">
                    {ex.title}
                  </p>
                  <p className="text-[11px] text-[#5C6660] mt-0.5 leading-relaxed">
                    {ex.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Active Growth List */}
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
                onClick={() => setFilterKind(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  filterKind === tab.id
                    ? 'bg-[#2F5241] text-white border-[#2F5241]'
                    : 'bg-white border-[#E7E2D8] text-[#4C5650]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E7E2D8] p-9 text-center space-y-2">
              <Award className="w-7 h-7 text-[#C88A3B] mx-auto opacity-80" />
              <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Your growth space is calm and open.
              </h3>
              <p className="text-xs sm:text-sm text-[#5C6660] max-w-md mx-auto">
                Add one gentle habit, personal goal, or quiet milestone on the left—or tap a starter prompt to begin.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const isBusy = busyId === item.itemId;
                return (
                  <div
                    key={item.itemId}
                    className="rounded-2xl bg-white border border-[#E7E2D8] p-4 sm:p-5 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#F3F0E9] text-[#4C5650]">
                          {item.kind}
                        </span>
                        {item.lastPracticedDate && (
                          <span className="text-[11px] font-mono tabular-nums text-[#7A847E]">
                            Last tended {item.lastPracticedDate}
                          </span>
                        )}
                      </div>

                      <h4
                        className={`text-sm sm:text-base font-semibold ${
                          item.isCompleted && item.kind === 'goal'
                            ? 'text-[#5C6660] line-through'
                            : 'text-[#1E2421]'
                        }`}
                      >
                        {item.title}
                      </h4>

                      {item.reflection && (
                        <p className="text-xs text-[#5C6660] leading-relaxed">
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
                          className="px-3 py-1.5 rounded-lg bg-[#EAF0EC] hover:bg-[#DCE7DF] text-[#1F3A2D] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer font-mono tabular-nums"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Practiced ({item.completedCount})</span>
                        </button>
                      ) : item.kind === 'goal' ? (
                        <button
                          type="button"
                          onClick={() => handlePractice(item)}
                          disabled={isBusy}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                            item.isCompleted
                              ? 'bg-[#EAF0EC] border-[#C9DBD0] text-[#1F3A2D]'
                              : 'bg-white border-[#E2DDD2] text-[#4C5650] hover:bg-[#FAF8F4]'
                          }`}
                        >
                          {item.isCompleted ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#2F5241]" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>{item.isCompleted ? 'Reached' : 'Mark Reached'}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FBF6EE] border border-[#EFE1C9] text-[11px] font-medium text-[#9A6522]">
                          <Award className="w-3.5 h-3.5" />
                          <span>Celebrated</span>
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(item.itemId)}
                        disabled={isBusy}
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 rounded-lg text-[#8A938D] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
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

import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Heart,
  HeartHandshake,
  LogIn,
  Sprout,
  Sun,
} from 'lucide-react';
import {
  AmbientMeadowFlower,
  CHECK_IN_MOODS,
  CheckInMood,
  DailyCheckIn,
  EMOTIONAL_INTENTIONS,
  GardenCustomisationSettings,
  Story,
  UnsaidSection,
  UserEmotionalPreferences,
} from '../../types/garden';
import { getTodayIsoDate } from '../../services/secretGardenService';
import { saveTodayCheckIn } from '../../services/unsaidEcosystemService';
import { detectCrisisSignals } from '../../utils/crisisSupport';
import { soundscape } from '../../utils/soundscape';
import { LivingGardenCanvas } from '../LivingGardenCanvas';

interface HomeSectionProps {
  stories: Story[];
  currentUser: User | null;
  preferences: UserEmotionalPreferences | null;
  dailyCheckIns: DailyCheckIn[];
  highlightedStoryId: string | null;
  gardenCustomisation: GardenCustomisationSettings;
  onSelectStory: (story: Story) => void;
  onSelectEmptyFlower: (flower: AmbientMeadowFlower) => void;
  onReadRandomStory: () => void;
  onPlantSeed: () => void;
  onNavigate: (section: UnsaidSection) => void;
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
  onOpenOnboarding: () => void;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  stories,
  currentUser,
  preferences,
  dailyCheckIns,
  highlightedStoryId,
  gardenCustomisation,
  onSelectStory,
  onSelectEmptyFlower,
  onReadRandomStory,
  onPlantSeed,
  onNavigate,
  onOpenSignIn,
  onOpenCrisisSupport,
  onOpenOnboarding,
}) => {
  const todayIso = getTodayIsoDate();
  const todayCheckIn = useMemo(
    () => dailyCheckIns.find((c) => c.dateKey === todayIso) || null,
    [dailyCheckIns, todayIso]
  );

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [selectedMood, setSelectedMood] = useState<CheckInMood>(
    todayCheckIn?.mood || 'Calm'
  );
  const [note, setNote] = useState(todayCheckIn?.note || '');
  const [isSavingCheckIn, setIsSavingCheckIn] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const primaryIntention = useMemo(() => {
    const firstId = preferences?.intentions?.[0];
    return (
      EMOTIONAL_INTENTIONS.find((opt) => opt.id === firstId) ||
      EMOTIONAL_INTENTIONS[0]
    );
  }, [preferences]);

  const greetingName = useMemo(() => {
    if (preferences?.anonymousAlias) return preferences.anonymousAlias;
    const first = currentUser?.displayName?.trim().split(/\s+/)[0];
    return first || '';
  }, [preferences, currentUser]);

  const totalWarmth = useMemo(
    () => stories.reduce((sum, s) => sum + (s.warmthCount || 0), 0),
    [stories]
  );

  const handleOpenCheckIn = () => {
    if (!currentUser) {
      onOpenSignIn();
      return;
    }
    setSelectedMood(todayCheckIn?.mood || 'Calm');
    setNote(todayCheckIn?.note || '');
    setSavedNotice(null);
    setCheckInError(null);
    setCheckInOpen((prev) => !prev);
  };

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenSignIn();
      return;
    }
    setIsSavingCheckIn(true);
    setCheckInError(null);
    setSavedNotice(null);
    try {
      await saveTodayCheckIn(currentUser.uid, selectedMood, note);
      setSavedNotice('Saved quietly to your private emotional timeline.');
      setTimeout(() => {
        setCheckInOpen(false);
      }, 900);
    } catch {
      setCheckInError('Could not save your check-in right now. Please try again.');
    } finally {
      setIsSavingCheckIn(false);
    }
  };

  const showDistressCare =
    detectCrisisSignals(note) ||
    selectedMood === 'Overwhelmed' ||
    selectedMood === 'Heavy' ||
    selectedMood === 'Lonely';

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Living Interactive Flower Meadow ("More warmth = More bloom") */}
      <LivingGardenCanvas
        stories={stories}
        onSelectStory={onSelectStory}
        onSelectEmptyFlower={onSelectEmptyFlower}
        highlightedStoryId={highlightedStoryId}
        gardenCustomisation={gardenCustomisation}
      />

      {/* Calm Sky Sanctuary Overlay (strictly in upper sky so flowers below remain unobstructed) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 max-h-[56%] z-30 flex flex-col items-center px-4 sm:px-8 pt-4 sm:pt-7">
        <div className="pointer-events-auto w-full max-w-2xl text-center space-y-2.5 sm:space-y-3">
          {/* Quiet Contextual Line */}
          <p
            className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.16em] text-white/90"
            style={{ textShadow: '0 2px 10px rgba(20, 62, 96, 0.35)' }}
          >
            {currentUser && greetingName
              ? `Welcome back, ${greetingName} · More warmth = More bloom`
              : 'An Emotional Sanctuary · More warmth = More bloom'}
          </p>

          <h2
            className="font-editorial text-3xl sm:text-5xl font-semibold text-white tracking-tight leading-[1.08]"
            style={{
              textWrap: 'balance',
              textShadow: '0 4px 24px rgba(24, 74, 112, 0.36)',
            }}
          >
            Some feelings deserve a place.
          </h2>

          <p
            className="text-xs sm:text-sm md:text-[15px] text-white/95 max-w-lg mx-auto leading-relaxed"
            style={{
              textWrap: 'balance',
              textShadow: '0 2px 12px rgba(24, 74, 112, 0.32)',
            }}
          >
            {currentUser && preferences?.intentions?.length
              ? primaryIntention.dailyPrompt
              : 'Express what feels heavy, receive gentle warmth from others, or step into private reflection at your own pace.'}
          </p>

          {/* Primary Calm Action Row */}
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundscape.playBloomChord();
                onPlantSeed();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1F3A2D]/92 hover:bg-[#182E24] text-white text-xs sm:text-sm font-medium border border-white/20 shadow-sm transition-colors cursor-pointer"
            >
              <Sprout className="w-3.5 h-3.5 text-emerald-200" />
              <span>Plant a Feeling</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundscape.playBloomChord();
                if (stories.length > 0) {
                  onReadRandomStory();
                } else {
                  onPlantSeed();
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/24 hover:bg-white/36 backdrop-blur-md text-white text-xs sm:text-sm font-medium border border-white/40 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>
                {stories.length > 0 ? 'Read a Random Flower' : 'Be First to Plant'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenCheckIn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/92 hover:bg-white text-[#1E2421] text-xs sm:text-sm font-medium border border-white shadow-xs transition-colors cursor-pointer"
            >
              <Sun className="w-3.5 h-3.5 text-[#C88A3B]" />
              <span>
                {todayCheckIn
                  ? `Checked in: ${todayCheckIn.mood}`
                  : 'Optional Check-In'}
              </span>
              {checkInOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#5C6660]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#5C6660]" />
              )}
            </button>
          </div>

          {/* Quiet Meadow Vitality Strip */}
          <div
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-white/90 pt-0.5"
            style={{ textShadow: '0 1px 8px rgba(20, 62, 96, 0.35)' }}
          >
            <span className="font-mono tabular-nums">
              {stories.length} {stories.length === 1 ? 'flower' : 'flowers'} blooming
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Heart className="w-3 h-3 fill-amber-200 text-amber-200" />
              {totalWarmth} warmth shared
            </span>
            {currentUser ? (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="underline underline-offset-4 hover:text-white cursor-pointer"
                >
                  Personalise Home
                </button>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-white cursor-pointer"
                >
                  <LogIn className="w-3 h-3" />
                  <span>Sign in for private Reflect & Grow</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Optional Daily Check-In Drawer (Zero Streak Anxiety) */}
        {checkInOpen && currentUser && (
          <form
            onSubmit={handleSaveCheckIn}
            className="pointer-events-auto mt-3 w-full max-w-xl rounded-2xl bg-[#FAF8F4]/98 backdrop-blur-xl border border-[#E7E2D8] shadow-xl p-4 sm:p-5 text-left space-y-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  How are you arriving today?
                </h3>
                <p className="text-xs text-[#5C6660] mt-0.5">
                  Completely optional, strictly private, and never tracked as a streak.
                </p>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#6B756F]">
                {todayIso}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CHECK_IN_MOODS.map((mood) => {
                const active = selectedMood === mood.id;
                return (
                  <button
                    key={mood.id}
                    type="button"
                    onClick={() => setSelectedMood(mood.id)}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-2 ${
                      active
                        ? `${mood.toneClass} ring-1 ring-[#2F5241]/30 font-semibold`
                        : 'bg-white border-[#E7E2D8] text-[#37413C] hover:border-[#CFC8B9]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: mood.dotColor }}
                    />
                    <span className="text-xs truncate">{mood.id}</span>
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional one-line note for yourself (private)..."
              className="w-full rounded-lg bg-white border border-[#E2DDD2] px-3 py-2 text-xs sm:text-sm text-[#1E2421] placeholder:text-[#98A09B] focus:outline-none focus:ring-2 focus:ring-[#2F5241]/25"
            />

            {showDistressCare && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-xs text-[#6B2D33]">
                <span className="inline-flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5 text-[#8B484E]" />
                  <span>
                    Carrying a lot today? You can write privately in Reflect or view free human helplines.
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckInOpen(false);
                      onNavigate('reflect');
                    }}
                    className="underline underline-offset-2 font-medium cursor-pointer"
                  >
                    Open Reflect
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCrisisSupport}
                    className="font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Free Helplines
                  </button>
                </div>
              </div>
            )}

            {checkInError && (
              <p className="text-xs text-rose-700">{checkInError}</p>
            )}
            {savedNotice && (
              <p className="text-xs text-[#2F5241] font-medium flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>{savedNotice}</span>
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setCheckInOpen(false)}
                className="text-xs text-[#5C6660] hover:text-[#1E2421] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSavingCheckIn}
                className="px-4 py-2 rounded-lg bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                {isSavingCheckIn ? 'Saving...' : 'Save Check-In'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

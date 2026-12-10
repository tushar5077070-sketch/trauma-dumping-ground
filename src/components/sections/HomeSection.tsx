import React, { useMemo } from 'react';
import { User } from 'firebase/auth';
import { Compass, Ear, Heart, LogIn, Sprout } from 'lucide-react';
import {
  AmbientMeadowFlower,
  DailyCheckIn,
  EMOTIONAL_INTENTIONS,
  GardenCustomisationSettings,
  Story,
  UnsaidSection,
  UserEmotionalPreferences,
} from '../../types/garden';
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
  highlightedStoryId,
  gardenCustomisation,
  onSelectStory,
  onSelectEmptyFlower,
  onReadRandomStory,
  onPlantSeed,
  onNavigate,
  onOpenSignIn,
  onOpenOnboarding,
}) => {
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
                onNavigate('listen');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/92 hover:bg-white text-[#1F3A2D] text-xs sm:text-sm font-medium border border-white/60 shadow-sm transition-colors cursor-pointer"
            >
              <Ear className="w-3.5 h-3.5 text-[#2F5241]" />
              <span>Someone to Listen</span>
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
                {stories.length > 0
                  ? 'Read a Random Flower'
                  : 'Be First to Plant'}
              </span>
            </button>
          </div>

          {/* Quiet Meadow Vitality Strip */}
          <div
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-white/90 pt-0.5"
            style={{ textShadow: '0 1px 8px rgba(20, 62, 96, 0.35)' }}
          >
            <span className="font-mono tabular-nums">
              {stories.length} {stories.length === 1 ? 'flower' : 'flowers'}{' '}
              blooming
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
                  <span>Sign in for private Reflect &amp; Grow</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

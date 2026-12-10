import React, { useMemo, useState } from 'react';
import {
  Compass,
  EyeOff,
  Flower2,
  Heart,
  MessageCircleHeart,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  Sprout,
} from 'lucide-react';
import { SEED_OPTIONS, SeedType, Story } from '../../types/garden';
import { SeedIconIllustration } from '../FlowerIllustration';

interface ExpressSectionProps {
  stories: Story[];
  hiddenStoryIds: string[];
  ownPlantedStoryIds: Set<string>;
  onSelectStory: (story: Story) => void;
  onReadRandomStory: () => void;
  onPlantSeed: () => void;
  onHideStory: (storyId: string) => void;
  onResetHiddenStories: () => void;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededShuffle<T>(items: T[], getKey: (item: T) => string, seed: number): T[] {
  // Sort deterministically by key first so real-time warmth updates don't jump cards mid-read
  const result = [...items].sort((a, b) => getKey(a).localeCompare(getKey(b)));
  let state = seed >>> 0;
  const nextRand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export const ExpressSection: React.FC<ExpressSectionProps> = ({
  stories,
  hiddenStoryIds,
  ownPlantedStoryIds,
  onSelectStory,
  onReadRandomStory,
  onPlantSeed,
  onHideStory,
  onResetHiddenStories,
}) => {
  const [seedFilter, setSeedFilter] = useState<'all' | SeedType>('all');
  const [sortBy, setSortBy] = useState<'shuffled' | 'recent' | 'warmth'>(
    'shuffled'
  );
  const [shuffleNonce, setShuffleNonce] = useState<number>(() =>
    Math.floor(Math.random() * 2_000_000_000)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedWarnings, setRevealedWarnings] = useState<Set<string>>(
    () => new Set()
  );

  const hiddenSet = useMemo(() => new Set(hiddenStoryIds), [hiddenStoryIds]);

  const handleReshuffle = () => {
    setSortBy('shuffled');
    setShuffleNonce((prev) => {
      const next = Math.floor(Math.random() * 2_000_000_000);
      return next === prev ? prev + 1 : next;
    });
  };

  const visibleStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = stories.filter((story) => {
      if (hiddenSet.has(story.storyId)) return false;
      if (seedFilter !== 'all' && story.seedType !== seedFilter) return false;
      if (q && !story.content.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'shuffled') {
      const mixedSeed = hashString(`${shuffleNonce}:${seedFilter}`);
      return seededShuffle(list, (s) => s.storyId, mixedSeed);
    }

    if (sortBy === 'warmth') {
      return [...list].sort(
        (a, b) =>
          b.warmthCount +
          b.messageCount * 2 -
          (a.warmthCount + a.messageCount * 2)
      );
    }
    return list;
  }, [stories, hiddenSet, seedFilter, searchQuery, sortBy, shuffleNonce]);

  const toggleWarningReveal = (storyId: string) => {
    setRevealedWarnings((prev) => {
      const next = new Set(prev);
      next.add(storyId);
      return next;
    });
  };

  const formatRelativeDate = (date: Date): string => {
    const diffMs = Date.now() - date.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getBloomLabel = (story: Story): string => {
    const score = story.warmthCount + story.messageCount * 2;
    if (score >= 8) return 'In full bloom';
    if (score >= 2) return 'Warming into bloom';
    return 'Taking root';
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 sm:py-10 space-y-8">
      {/* Editorial Section Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E7E2D8]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
            Pillar I · Express · Free Forever
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421] leading-tight">
            Shared quietly in the meadow.
          </h2>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Read real feelings planted anonymously by visitors around the world, send gentle warmth to help their flowers bloom, or leave what you have been carrying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReadRandomStory}
            disabled={visibleStories.length === 0}
            className="px-4 py-2.5 rounded-lg bg-white border border-[#E2DDD2] hover:bg-[#F5F2EB] disabled:opacity-50 text-xs font-medium text-[#1E2421] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>Random Flower</span>
          </button>
          <button
            type="button"
            onClick={onPlantSeed}
            className="px-4 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sprout className="w-3.5 h-3.5 text-emerald-200" />
            <span>Plant a Seed</span>
          </button>
        </div>
      </header>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSeedFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              seedFilter === 'all'
                ? 'bg-[#2F5241] text-white border-[#2F5241]'
                : 'bg-white text-[#4C5650] border-[#E7E2D8] hover:border-[#CFC8B9]'
            }`}
          >
            All Seeds ({stories.filter((s) => !hiddenSet.has(s.storyId)).length})
          </button>
          {SEED_OPTIONS.map((seed) => (
            <button
              key={seed.id}
              type="button"
              onClick={() => setSeedFilter(seed.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                seedFilter === seed.id
                  ? 'bg-[#2F5241] text-white border-[#2F5241]'
                  : 'bg-white text-[#4C5650] border-[#E7E2D8] hover:border-[#CFC8B9]'
              }`}
            >
              {seed.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-[#7A847E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search feelings..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-[#E7E2D8] text-xs text-[#1E2421] placeholder:text-[#98A09B] focus:outline-none focus:ring-2 focus:ring-[#2F5241]/20"
            />
          </div>

          <button
            type="button"
            onClick={handleReshuffle}
            disabled={visibleStories.length < 2}
            title="Shuffle stories into a fresh order"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:bg-[#F5F2EB] disabled:opacity-45 text-xs font-medium text-[#1E2421] transition-colors cursor-pointer shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>Shuffle</span>
          </button>

          <select
            aria-label="Sort community flowers"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'shuffled' | 'recent' | 'warmth')
            }
            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E2D8] text-xs text-[#37413C] focus:outline-none cursor-pointer"
          >
            <option value="shuffled">Shuffled</option>
            <option value="recent">Newest</option>
            <option value="warmth">Most Warmth</option>
          </select>
        </div>
      </div>

      {/* Hidden Stories Restore Notice */}
      {hiddenStoryIds.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white border border-[#E7E2D8] text-xs text-[#5C6660]">
          <span>
            You have hidden {hiddenStoryIds.length}{' '}
            {hiddenStoryIds.length === 1 ? 'story' : 'stories'} from your feed.
          </span>
          <button
            type="button"
            onClick={onResetHiddenStories}
            className="inline-flex items-center gap-1 font-medium text-[#2F5241] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Restore hidden</span>
          </button>
        </div>
      )}

      {/* Stories Feed */}
      {visibleStories.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E7E2D8] p-10 text-center space-y-3">
          <Flower2 className="w-8 h-8 text-[#2F5241] mx-auto opacity-75" />
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            {stories.length === 0
              ? 'The meadow is waiting for its first story.'
              : 'No flowers match this filter right now.'}
          </h3>
          <p className="text-sm text-[#5C6660] max-w-md mx-auto">
            {stories.length === 0
              ? 'Plant the first anonymous feeling and let it take root gently.'
              : 'Try clearing your search or switching back to all seeds.'}
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {stories.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSeedFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-lg border border-[#E2DDD2] text-xs font-medium text-[#1E2421] hover:bg-[#F5F2EB] cursor-pointer"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onPlantSeed}
                className="px-4 py-2 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
              >
                Plant the First Seed
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleStories.map((story) => {
            const seedMeta =
              SEED_OPTIONS.find((s) => s.id === story.seedType) ||
              SEED_OPTIONS[0];
            const isOwn = ownPlantedStoryIds.has(story.storyId);
            const hasWarning = Boolean(story.contentWarning?.trim());
            const isMasked =
              hasWarning && !revealedWarnings.has(story.storyId);

            return (
              <article
                key={story.storyId}
                className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[#D3CCBE] transition-colors"
              >
                <div className="space-y-3">
                  {/* Meta Header */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SeedIconIllustration seedType={story.seedType} size={30} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1E2421] truncate">
                          {isOwn ? 'Your Anonymous Flower' : 'Anonymous Soul'}
                        </p>
                        <p className="text-[11px] text-[#6B756F]">
                          {seedMeta.name} · {getBloomLabel(story)}
                        </p>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono tabular-nums text-[#7A847E] shrink-0">
                      {formatRelativeDate(story.createdAt)}
                    </span>
                  </div>

                  {/* Story Body (Respecting Content Warnings) */}
                  {isMasked ? (
                    <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] space-y-2">
                      <p className="text-xs font-semibold text-[#8B484E]">
                        Content Note: {story.contentWarning}
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleWarningReveal(story.storyId)}
                        className="text-xs font-medium text-[#2F5241] underline underline-offset-4 cursor-pointer"
                      >
                        Reveal story when ready
                      </button>
                    </div>
                  ) : (
                    <p className="font-editorial text-lg sm:text-[19px] text-[#1E2421] leading-relaxed line-clamp-5 select-text">
                      “{story.content}”
                    </p>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-[#F0ECE3] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 text-xs text-[#5C6660] font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 text-[#A46B24]">
                      <Heart className="w-3.5 h-3.5 fill-[#C88A3B] text-[#C88A3B]" />
                      {story.warmthCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircleHeart className="w-3.5 h-3.5 text-[#2F5241]" />
                      {story.messageCount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() => onHideStory(story.storyId)}
                        title="Hide this story from your feed"
                        className="p-1.5 rounded-lg text-[#7A847E] hover:text-[#1E2421] hover:bg-[#F5F2EB] transition-colors cursor-pointer"
                        aria-label="Hide this story"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectStory(story)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#FAF8F4] hover:bg-[#EAF0EC] border border-[#E2DDD2] hover:border-[#C9DBD0] text-xs font-medium text-[#1F3A2D] transition-colors cursor-pointer"
                    >
                      Read & Send Warmth
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Calm Moderation & Trust Note */}
      <footer className="flex items-start gap-2.5 pt-2 text-xs text-[#6B756F]">
        <ShieldCheck className="w-4 h-4 text-[#2F5241] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          All community posts pass dual-layer safety screening against harassment, doxxing, explicit content, and symbol spam before blooming. No follower counts or popularity rankings exist here.
        </p>
      </footer>
    </div>
  );
};

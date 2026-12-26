import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Compass,
  EyeOff,
  Feather,
  MessageSquare,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
} from 'lucide-react';
import type { Story } from '../../types/garden';
import {
  EXPRESS_CATEGORIES,
  ExpressCategoryId,
  getAnonymousAvatarGradient,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../../utils/expressCategories';

interface ExpressSectionProps {
  stories: Story[];
  isLoading?: boolean;
  hiddenStoryIds: string[];
  ownPlantedStoryIds: Set<string>;
  onSelectStory: (story: Story) => void;
  onReadRandomStory: () => void;
  onExpressYourself: () => void;
  onTalkToAiListener: () => void;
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

function seededShuffle<T>(
  items: T[],
  getKey: (item: T) => string,
  seed: number
): T[] {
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

function formatRelativeDate(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const ExpressSection: React.FC<ExpressSectionProps> = ({
  stories,
  isLoading = false,
  hiddenStoryIds,
  ownPlantedStoryIds,
  onSelectStory,
  onReadRandomStory,
  onExpressYourself,
  onTalkToAiListener,
  onHideStory,
  onResetHiddenStories,
}) => {
  const [categoryFilter, setCategoryFilter] =
    useState<ExpressCategoryId>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'shuffled'>('recent');
  const [shuffleNonce, setShuffleNonce] = useState<number>(() =>
    Math.floor(Math.random() * 2_000_000_000)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedWarnings, setRevealedWarnings] = useState<Set<string>>(
    () => new Set()
  );

  const hiddenSet = useMemo(() => new Set(hiddenStoryIds), [hiddenStoryIds]);

  const unhiddenStories = useMemo(
    () => stories.filter((s) => !hiddenSet.has(s.storyId)),
    [stories, hiddenSet]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<ExpressCategoryId, number> = {
      all: unhiddenStories.length,
      just_sharing: 0,
      need_listener: 0,
      need_advice: 0,
      something_good: 0,
    };
    for (const story of unhiddenStories) {
      counts[getStoryDisplayCategory(story)] += 1;
    }
    return counts;
  }, [unhiddenStories]);

  const visibleStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = unhiddenStories.filter((story) => {
      if (
        categoryFilter !== 'all' &&
        getStoryDisplayCategory(story) !== categoryFilter
      ) {
        return false;
      }
      if (q && !story.content.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'shuffled') {
      const mixedSeed = hashString(`${shuffleNonce}:${categoryFilter}`);
      return seededShuffle(list, (s) => s.storyId, mixedSeed);
    }

    return [...list].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }, [unhiddenStories, categoryFilter, searchQuery, sortBy, shuffleNonce]);

  const handleReshuffle = () => {
    setSortBy('shuffled');
    setShuffleNonce((prev) => {
      const next = Math.floor(Math.random() * 2_000_000_000);
      return next === prev ? prev + 1 : next;
    });
  };

  const toggleWarningReveal = (storyId: string) => {
    setRevealedWarnings((prev) => {
      const next = new Set(prev);
      next.add(storyId);
      return next;
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-10 sm:space-y-12">
      {/* Redesigned Landing / Express Hero */}
      <section className="relative rounded-3xl unsaid-card overflow-hidden px-6 py-9 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full bg-[rgba(139,92,246,0.16)] blur-3xl"
        />

        <div className="relative z-10 max-w-2xl space-y-5">
          <h1
            className="font-editorial text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight text-[#F3F0FA] leading-[1.06]"
            style={{ textWrap: 'balance' }}
          >
            Some Feelings Deserve a Place.
          </h1>

          <p className="text-[15px] sm:text-base text-[#B1A8C5] leading-relaxed max-w-[58ch]">
            A quiet, anonymous space to say what you have been holding, offer
            someone a thoughtful reply, or reflect privately with no likes,
            followers, or pressure to perform.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onExpressYourself}
              className="h-11 px-6 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 shadow-[0_12px_30px_-12px_rgba(124,58,237,0.75)] cursor-pointer whitespace-nowrap"
            >
              <Feather className="w-4 h-4 shrink-0" />
              <span>Express Yourself</span>
            </button>

            <button
              type="button"
              onClick={onTalkToAiListener}
              className="h-11 px-5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.985] border border-[rgba(196,181,253,0.20)] hover:border-[rgba(196,181,253,0.34)] text-[#EDE9FE] text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-[#C4B5FD] shrink-0" />
              <span>Talk to AI Listener</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-[#847B9C]">
            <span>Anonymous by design</span>
            <span aria-hidden="true">·</span>
            <span>No public photos or follower counts</span>
            <span aria-hidden="true">·</span>
            <span>Moderated for safety</span>
          </div>
        </div>
      </section>

      {/* Anonymous Sharing Feed Section */}
      <section className="space-y-6" aria-labelledby="express-feed-heading">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[rgba(196,181,253,0.10)]">
          <div className="space-y-1">
            <h2
              id="express-feed-heading"
              className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F3F0FA]"
            >
              Shared quietly
            </h2>
            <p className="text-sm text-[#958CB0]">
              Read honest words from people passing through similar moments.
            </p>
          </div>

          <button
            type="button"
            onClick={onReadRandomStory}
            disabled={visibleStories.length === 0}
            className="self-start sm:self-auto h-9 px-3.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] disabled:opacity-40 border border-[rgba(196,181,253,0.14)] text-xs font-medium text-[#DDD6FE] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span>Read a Random Entry</span>
          </button>
        </div>

        {/* Category Filter Tabs & Search Controls */}
        <div className="flex flex-col gap-3">
          <div
            role="tablist"
            aria-label="Filter by sharing category"
            className="flex items-center gap-1.5 overflow-x-auto unsaid-scroll pb-1"
          >
            {EXPRESS_CATEGORIES.map((category) => {
              const isSelected = categoryFilter === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setCategoryFilter(category.id)}
                  className={`h-9 px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer border ${
                    isSelected
                      ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.34)] text-[#F3F0FA]'
                      : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#9F96B8] hover:text-[#F3F0FA] hover:bg-white/[0.05]'
                  }`}
                >
                  <span>{category.shortLabel}</span>
                  <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-70">
                    {categoryCounts[category.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#7C7492] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shared feelings..."
                aria-label="Search shared feelings"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#100D18] border border-[rgba(196,181,253,0.12)] text-xs text-[#F3F0FA] placeholder:text-[#6F6686] focus:border-[rgba(167,139,250,0.45)] transition-colors"
              />
            </div>

            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Feed order"
                className="inline-flex items-center p-0.5 rounded-lg bg-[#100D18] border border-[rgba(196,181,253,0.12)]"
              >
                <button
                  type="button"
                  onClick={() => setSortBy('recent')}
                  className={`h-8 px-3 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    sortBy === 'recent'
                      ? 'bg-[rgba(139,92,246,0.20)] text-[#F3F0FA]'
                      : 'text-[#8F86A8] hover:text-[#F3F0FA]'
                  }`}
                >
                  Recent
                </button>
                <button
                  type="button"
                  onClick={handleReshuffle}
                  disabled={visibleStories.length < 2}
                  className={`h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                    sortBy === 'shuffled'
                      ? 'bg-[rgba(139,92,246,0.20)] text-[#F3F0FA]'
                      : 'text-[#8F86A8] hover:text-[#F3F0FA]'
                  }`}
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Shuffle</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Hidden Entries Restore Banner */}
        {hiddenStoryIds.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] text-xs text-[#A9A0BE]">
            <span>
              {hiddenStoryIds.length}{' '}
              {hiddenStoryIds.length === 1 ? 'entry is' : 'entries are'} hidden
              from your view.
            </span>
            <button
              type="button"
              onClick={onResetHiddenStories}
              className="inline-flex items-center gap-1 font-medium text-[#C4B5FD] hover:text-[#EDE9FE] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore</span>
            </button>
          </div>
        )}

        {/* Loading Skeleton State */}
        {isLoading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            aria-label="Loading shared entries"
          >
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl unsaid-card p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full unsaid-skeleton" />
                    <div className="space-y-1.5">
                      <div className="w-24 h-3 rounded unsaid-skeleton" />
                      <div className="w-32 h-2.5 rounded unsaid-skeleton" />
                    </div>
                  </div>
                  <div className="w-12 h-2.5 rounded unsaid-skeleton" />
                </div>
                <div className="space-y-2 pt-1">
                  <div className="w-full h-3.5 rounded unsaid-skeleton" />
                  <div className="w-11/12 h-3.5 rounded unsaid-skeleton" />
                  <div className="w-2/3 h-3.5 rounded unsaid-skeleton" />
                </div>
                <div className="pt-3 border-t border-[rgba(196,181,253,0.08)] flex justify-between items-center">
                  <div className="w-24 h-3 rounded unsaid-skeleton" />
                  <div className="w-20 h-7 rounded-lg unsaid-skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleStories.length === 0 ? (
          /* Calm Empty State */
          <div className="rounded-2xl unsaid-card px-6 py-12 text-center space-y-4">
            <span className="w-11 h-11 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.18)] text-[#C4B5FD] mx-auto flex items-center justify-center">
              <Feather className="w-5 h-5" />
            </span>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="text-lg font-semibold text-[#F3F0FA]">
                {stories.length === 0
                  ? 'A quiet space, waiting for its first words.'
                  : 'Nothing matches this view right now.'}
              </h3>
              <p className="text-sm text-[#958CB0] leading-relaxed">
                {stories.length === 0
                  ? 'Share something honest anonymously and give it a gentle place to rest.'
                  : 'Try switching back to All categories or clearing your search.'}
              </p>
            </div>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
              {stories.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    setSearchQuery('');
                  }}
                  className="h-9 px-4 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-[rgba(196,181,253,0.18)] text-xs font-medium text-[#EDE9FE] cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onExpressYourself}
                className="h-9 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
              >
                Express Yourself
              </button>
            </div>
          </div>
        ) : (
          /* Non-Competitive Anonymous Sharing Cards */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleStories.map((story, idx) => {
              const catId = getStoryDisplayCategory(story);
              const catMeta = getCategoryMeta(catId);
              const isOwn = ownPlantedStoryIds.has(story.storyId);
              const hasWarning = Boolean(story.contentWarning?.trim());
              const isMasked =
                hasWarning && !revealedWarnings.has(story.storyId);
              const avatarGradient = getAnonymousAvatarGradient(
                story.anonymousId || story.storyId
              );
              const initials = isOwn ? 'YO' : 'AN';

              return (
                <motion.article
                  key={story.storyId}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(idx * 0.03, 0.24),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="rounded-2xl unsaid-card-interactive p-5 sm:p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    {/* Clean Unboxed Metadata Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-8 h-8 rounded-full bg-gradient-to-br ${avatarGradient} border border-white/10 text-[10px] font-mono font-medium text-white/90 flex items-center justify-center shrink-0`}
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#EDE9FE] truncate">
                            {isOwn ? 'You (anonymous)' : 'Anonymous'}
                          </p>
                          <p className="text-[12px] text-[#847B9C] truncate">
                            <span className={catMeta.textAccent}>
                              {catMeta.shortLabel}
                            </span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono tabular-nums text-[11px]">
                              {formatRelativeDate(story.createdAt)}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Content Body (Respecting Content Warnings) */}
                    {isMasked ? (
                      <div className="rounded-xl bg-[#161322] border border-[rgba(244,63,94,0.22)] p-4 space-y-2.5">
                        <p className="text-xs font-medium text-[#FDA4AF]">
                          Content note: {story.contentWarning}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleWarningReveal(story.storyId)}
                          className="text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] underline underline-offset-4 cursor-pointer"
                        >
                          Reveal when ready
                        </button>
                      </div>
                    ) : (
                      <p className="font-editorial text-[20px] sm:text-[21px] text-[#EDE9FE] leading-[1.48] line-clamp-5 select-text">
                        “{story.content}”
                      </p>
                    )}
                  </div>

                  {/* Calm Footer — Zero Popularity/Like Counters */}
                  <div className="pt-3.5 border-t border-[rgba(196,181,253,0.08)] flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#8D84A5]">
                      <MessageSquare className="w-3.5 h-3.5 text-[#958CB0]" />
                      <span className="tabular-nums">
                        {story.messageCount === 0
                          ? 'No replies yet'
                          : `${story.messageCount} ${
                              story.messageCount === 1
                                ? 'supportive reply'
                                : 'supportive replies'
                            }`}
                      </span>
                    </span>

                    <div className="flex items-center gap-1.5">
                      {!isOwn && (
                        <button
                          type="button"
                          onClick={() => onHideStory(story.storyId)}
                          title="Hide this entry from your feed"
                          aria-label="Hide this entry"
                          className="w-9 h-9 rounded-lg text-[#7C7492] hover:text-[#EDE9FE] hover:bg-white/[0.06] inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectStory(story)}
                        className="h-9 px-3.5 rounded-lg bg-[rgba(139,92,246,0.12)] hover:bg-[rgba(139,92,246,0.22)] border border-[rgba(196,181,253,0.20)] text-xs font-medium text-[#DDD6FE] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Read & Reply
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* Quiet Safety Note */}
      <footer className="flex items-start gap-2.5 pt-2 pb-4 text-xs text-[#847B9C]">
        <ShieldCheck className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
        <p className="leading-relaxed max-w-2xl">
          Every shared thought passes automated safety moderation to help keep
          Unsaid free of real names, contact info, harassment, and spam. No
          popularity rankings or follower counts are used here.
        </p>
      </footer>
    </div>
  );
};

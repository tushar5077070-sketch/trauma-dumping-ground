import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  Ban,
  ChevronDown,
  ChevronUp,
  Compass,
  EyeOff,
  Feather,
  MessageSquare,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Story } from '../../types/garden';
import {
  EXPRESS_CATEGORIES,
  ExpressCategoryId,
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../../utils/expressCategories';
import {
  getSupportPreferenceMeta,
  type ExpressPost,
} from '../../types/express';

interface ExpressSectionProps {
  expressPosts: ExpressPost[];
  expressLoading?: boolean;
  expressLoadingMore?: boolean;
  expressHasMore?: boolean;
  expressError?: string | null;
  categoryFilter: ExpressCategoryId;
  onCategoryFilterChange: (next: ExpressCategoryId) => void;
  ownExpressPostIds: Set<string>;
  blockedAuthorIds: Set<string>;
  blockedCount: number;
  onOpenBlockedManager: () => void;
  onSelectExpressPost: (post: ExpressPost) => void;
  onEditExpressPost: (post: ExpressPost) => void;
  onLoadMoreExpressPosts: () => void;
  onRefreshExpressPosts: () => void;
  onCreateExpressPost: () => void;
  onTalkToAiListener: () => void;
  // Legacy stories preserved read-only without automatic migration
  legacyStories: Story[];
  legacyLoading?: boolean;
  hiddenLegacyStoryIds: string[];
  ownLegacyStoryIds: Set<string>;
  onSelectLegacyStory: (story: Story) => void;
  onHideLegacyStory: (storyId: string) => void;
  onResetHiddenLegacyStories: () => void;
}

export const ExpressSection: React.FC<ExpressSectionProps> = ({
  expressPosts,
  expressLoading = false,
  expressLoadingMore = false,
  expressHasMore = false,
  expressError = null,
  categoryFilter,
  onCategoryFilterChange,
  ownExpressPostIds,
  blockedAuthorIds,
  blockedCount,
  onOpenBlockedManager,
  onSelectExpressPost,
  onEditExpressPost,
  onLoadMoreExpressPosts,
  onRefreshExpressPosts,
  onCreateExpressPost,
  onTalkToAiListener,
  legacyStories,
  legacyLoading = false,
  hiddenLegacyStoryIds,
  ownLegacyStoryIds,
  onSelectLegacyStory,
  onHideLegacyStory,
  onResetHiddenLegacyStories,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedWarnings, setRevealedWarnings] = useState<Set<string>>(
    () => new Set()
  );
  const [showLegacyArchive, setShowLegacyArchive] = useState(false);

  const activeCategoryMeta = getCategoryMeta(categoryFilter);

  const unblockedExpressPosts = useMemo(
    () => expressPosts.filter((p) => !blockedAuthorIds.has(p.authorUnsaidId)),
    [expressPosts, blockedAuthorIds]
  );

  const hiddenByBlockCount = expressPosts.length - unblockedExpressPosts.length;

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unblockedExpressPosts
      .filter((post) => {
        if (categoryFilter !== 'all' && post.category !== categoryFilter) {
          return false;
        }
        if (q) {
          const hay = `${post.content} ${post.authorDisplayName} ${post.authorUnsaidId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [unblockedExpressPosts, categoryFilter, searchQuery]);

  const hiddenLegacySet = useMemo(
    () => new Set(hiddenLegacyStoryIds),
    [hiddenLegacyStoryIds]
  );

  const visibleLegacyStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return legacyStories
      .filter((s) => !hiddenLegacySet.has(s.storyId))
      .filter((s) => {
        if (
          categoryFilter !== 'all' &&
          getStoryDisplayCategory(s) !== categoryFilter
        ) {
          return false;
        }
        if (q && !s.content.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [legacyStories, hiddenLegacySet, categoryFilter, searchQuery]);

  const toggleWarningReveal = (id: string) => {
    setRevealedWarnings((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-8 sm:py-10 lg:px-10">
      {/* Calm Obsidian Hero */}
      <section className="unsaid-card relative overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-11">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-[240px] w-[520px] -translate-x-1/2 rounded-full bg-[rgba(139,92,246,0.16)] blur-3xl"
        />

        <div className="relative z-10 max-w-2xl space-y-5">
          <h1
            className="font-editorial text-[38px] font-semibold leading-[1.05] tracking-tight text-[#F3F0FA] sm:text-5xl lg:text-[56px]"
            style={{ textWrap: 'balance' }}
          >
            Some Feelings Deserve a Place.
          </h1>

          <p className="max-w-[58ch] text-[15px] leading-relaxed text-[#B1A8C5] sm:text-base">
            Share thoughts using your Unsaid ID, tell people whether you want
            someone to listen or offer perspective, and read quietly with no
            likes, follower counts, or popularity rankings.
          </p>

          <div className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={onCreateExpressPost}
              className="unsaid-btn-primary inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-6 text-sm font-semibold"
            >
              <Feather className="h-4 w-4 shrink-0" />
              <span>Write a Post</span>
            </button>

            <button
              type="button"
              onClick={onTalkToAiListener}
              className="unsaid-btn-secondary inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-sm font-medium"
            >
              <Compass className="h-4 w-4 shrink-0 text-[#C4B5FD]" />
              <span>Talk to AI Listener</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1 text-xs text-[#847B9C]">
            <span>No Google name or photo shown publicly</span>
            <span aria-hidden="true">·</span>
            <span>No likes or follower counts</span>
            <span aria-hidden="true">·</span>
            <span>Server-side safety checks</span>
          </div>
        </div>
      </section>

      {/* Main Express Feed */}
      <section className="space-y-5" aria-labelledby="express-feed-heading">
        <div className="flex flex-col justify-between gap-3 border-b border-[rgba(196,181,253,0.10)] pb-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h2
              id="express-feed-heading"
              className="text-xl font-semibold tracking-tight text-[#F3F0FA] sm:text-2xl"
            >
              Shared quietly
            </h2>
            <p className="text-sm text-[#958CB0]">
              {activeCategoryMeta.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {blockedCount > 0 && (
              <button
                type="button"
                onClick={onOpenBlockedManager}
                className="unsaid-btn-secondary inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium text-[#D8D0E8]"
              >
                <Ban className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>Blocked ({blockedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRefreshExpressPosts}
              disabled={expressLoading}
              aria-label="Refresh feed"
              className="unsaid-btn-secondary inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium text-[#DDD6FE] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#C4B5FD] ${
                  expressLoading ? 'animate-spin' : ''
                }`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs & Search */}
        <div className="flex flex-col gap-3">
          <div
            role="tablist"
            aria-label="Filter Express posts by category"
            className="unsaid-scroll -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1"
          >
            {EXPRESS_CATEGORIES.map((category) => {
              const isSelected = categoryFilter === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onCategoryFilterChange(category.id)}
                  className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border px-3.5 text-xs font-medium transition-all duration-150 ${
                    isSelected
                      ? `${category.activeBg} ${category.activeBorder} text-[#F3F0FA]`
                      : 'border-[rgba(196,181,253,0.10)] bg-white/[0.02] text-[#9F96B8] hover:bg-white/[0.05] hover:text-[#F3F0FA]'
                  }`}
                >
                  {category.id !== 'all' && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: category.dotColor }}
                    />
                  )}
                  <span>{category.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7C7492]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posts or Unsaid IDs..."
                aria-label="Search posts or Unsaid IDs"
                className="unsaid-input h-10 w-full rounded-lg pl-9 pr-9 text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#847B9C] hover:bg-white/[0.06] hover:text-[#F3F0FA]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-[#8E869E]">
              <span>Sorted newest first</span>
              {hiddenByBlockCount > 0 && (
                <span>· {hiddenByBlockCount} hidden by block list</span>
              )}
            </div>
          </div>
        </div>

        {/* Error State */}
        {expressError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(248,113,113,0.28)] bg-[rgba(239,68,68,0.08)] p-4 text-xs text-[#FCA5A5]"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#F87171]" />
              <span>{expressError}</span>
            </div>
            <button
              type="button"
              onClick={onRefreshExpressPosts}
              className="cursor-pointer rounded-lg border border-[rgba(255,255,255,0.14)] px-3 py-1.5 text-xs font-medium text-[#F5F3FA] hover:bg-white/[0.06]"
            >
              Try again
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {expressLoading ? (
          <div
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
            aria-label="Loading Express posts"
          >
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="unsaid-card space-y-4 rounded-2xl p-6"
              >
                <div className="flex items-center gap-3">
                  <div className="unsaid-skeleton h-9 w-9 rounded-xl" />
                  <div className="space-y-1.5">
                    <div className="unsaid-skeleton h-3 w-28 rounded" />
                    <div className="unsaid-skeleton h-2.5 w-36 rounded" />
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  <div className="unsaid-skeleton h-3.5 w-full rounded" />
                  <div className="unsaid-skeleton h-3.5 w-11/12 rounded" />
                  <div className="unsaid-skeleton h-3.5 w-2/3 rounded" />
                </div>
                <div className="flex items-center justify-between border-t border-[rgba(196,181,253,0.08)] pt-3.5">
                  <div className="unsaid-skeleton h-3 w-24 rounded" />
                  <div className="unsaid-skeleton h-8 w-24 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="unsaid-card space-y-4 rounded-2xl px-6 py-12 text-center sm:py-14">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(196,181,253,0.18)] bg-[rgba(139,92,246,0.12)] text-[#C4B5FD]">
              <Feather className="h-5 w-5" />
            </span>
            <div className="mx-auto max-w-md space-y-1.5">
              <h3 className="text-lg font-semibold text-[#F3F0FA]">
                {searchQuery.trim() || categoryFilter !== 'all'
                  ? 'No posts match this filter yet.'
                  : 'Express is quiet right now.'}
              </h3>
              <p className="text-sm leading-relaxed text-[#958CB0]">
                {searchQuery.trim() || categoryFilter !== 'all'
                  ? 'Try switching back to All categories, clearing your search, or starting a new conversation.'
                  : 'Write the first post in the new Express space using your Unsaid ID.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {(searchQuery.trim() || categoryFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    onCategoryFilterChange('all');
                    setSearchQuery('');
                  }}
                  className="unsaid-btn-secondary h-10 cursor-pointer rounded-xl px-4 text-xs font-medium"
                >
                  Clear filters
                </button>
              )}
              <button
                type="button"
                onClick={onCreateExpressPost}
                className="unsaid-btn-primary h-10 cursor-pointer rounded-xl px-5 text-xs font-semibold"
              >
                Write a Post
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {visiblePosts.map((post, idx) => {
                const catMeta = getCategoryMeta(post.category);
                const supportMeta = getSupportPreferenceMeta(
                  post.supportPreference
                );
                const isOwn = ownExpressPostIds.has(post.postId);
                const identityLabel =
                  post.authorDisplayName.trim() || post.authorUnsaidId;
                const monogram = post.authorDisplayName.trim()
                  ? post.authorDisplayName.trim().slice(0, 2).toUpperCase()
                  : post.authorUnsaidId.slice(4, 6);
                const avatarGradient = getAnonymousAvatarGradient(
                  post.authorUnsaidId
                );
                const hasWarning = Boolean(post.contentWarning.trim());
                const isMasked =
                  hasWarning && !revealedWarnings.has(post.postId);

                return (
                  <motion.article
                    key={post.postId}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(idx * 0.025, 0.2),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="unsaid-card-interactive flex flex-col justify-between gap-5 rounded-2xl p-5 sm:p-6"
                  >
                    <div className="space-y-3.5">
                      {/* Identity & Category Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br ${avatarGradient} text-[11px] font-semibold text-white/95`}
                          >
                            {monogram}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-[#EDE9FE]">
                              {identityLabel}
                              {isOwn && (
                                <span className="ml-1.5 text-[11px] font-normal text-[#A78BFA]">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="flex items-center gap-1.5 truncate text-[11px] text-[#847B9C]">
                              <span className="font-mono text-[#A69DC0]">
                                {post.authorUnsaidId}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatRelativeTimeCompact(post.createdAt)}
                              </span>
                              {post.isEdited && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Edited</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#1A1624] px-2.5 py-1 text-[11px] font-medium text-[#DDD6FE]">
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: catMeta.dotColor }}
                          />
                          {catMeta.shortLabel}
                        </span>
                      </div>

                      <p className="text-[11px] font-medium text-[#A78BFA]">
                        {supportMeta.shortLabel}
                      </p>

                      {isMasked ? (
                        <div className="space-y-2.5 rounded-xl border border-[rgba(245,158,11,0.24)] bg-[#17131E] p-4">
                          <p className="text-xs font-medium text-[#FDE68A]">
                            Content note: {post.contentWarning}
                          </p>
                          <button
                            type="button"
                            onClick={() => toggleWarningReveal(post.postId)}
                            className="cursor-pointer text-xs font-medium text-[#C4B5FD] underline underline-offset-4 hover:text-[#EDE9FE]"
                          >
                            Reveal when ready
                          </button>
                        </div>
                      ) : (
                        <p className="line-clamp-5 select-text whitespace-pre-wrap text-[15px] leading-[1.68] text-[#EDE9F7]">
                          {post.content}
                        </p>
                      )}
                    </div>

                    {/* Footer — No Likes / Warmth / Followers */}
                    <div className="flex items-center justify-between gap-2 border-t border-[rgba(196,181,253,0.08)] pt-3.5">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs text-[#8D84A5]">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#958CB0]" />
                        <span className="truncate tabular-nums">
                          {post.replyCount === 0
                            ? 'No replies yet'
                            : `${post.replyCount} ${
                                post.replyCount === 1
                                  ? 'supportive reply'
                                  : 'supportive replies'
                              }`}
                        </span>
                      </span>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {isOwn && (
                          <button
                            type="button"
                            onClick={() => onEditExpressPost(post)}
                            aria-label="Edit post"
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#9F98AF] transition hover:bg-white/[0.06] hover:text-[#F5F3FA]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectExpressPost(post)}
                          className="h-9 cursor-pointer whitespace-nowrap rounded-lg border border-[rgba(196,181,253,0.20)] bg-[rgba(139,92,246,0.13)] px-3.5 text-xs font-medium text-[#DDD6FE] transition-colors hover:bg-[rgba(139,92,246,0.24)] hover:text-white"
                        >
                          Read &amp; Reply
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            {expressHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={onLoadMoreExpressPosts}
                  disabled={expressLoadingMore}
                  className="unsaid-btn-secondary inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-6 text-xs font-medium text-[#DDD6FE] disabled:opacity-50"
                >
                  {expressLoadingMore ? (
                    <>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#C4B5FD]/30 border-t-[#C4B5FD]" />
                      Loading more...
                    </>
                  ) : (
                    <span>Load more posts</span>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Legacy Read-Only Compatibility Section (Zero Auto-Migration) */}
      {(legacyLoading || legacyStories.length > 0) && (
        <section className="rounded-2xl border border-[rgba(196,181,253,0.10)] bg-[#0F0C16]/80">
          <button
            type="button"
            onClick={() => setShowLegacyArchive((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left"
          >
            <div className="flex items-center gap-2.5">
              <Archive className="h-4 w-4 text-[#9F98AF]" />
              <div>
                <p className="text-sm font-medium text-[#DCD6EA]">
                  Earlier archive entries ({visibleLegacyStories.length})
                </p>
                <p className="text-[11px] text-[#847B9C]">
                  Preserved from before the Express upgrade without altering or migrating legacy data.
                </p>
              </div>
            </div>
            {showLegacyArchive ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#9F98AF]" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#9F98AF]" />
            )}
          </button>

          {showLegacyArchive && (
            <div className="space-y-4 border-t border-[rgba(196,181,253,0.08)] p-5">
              {hiddenLegacyStoryIds.length > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-[rgba(255,255,255,0.07)] bg-[#14111D] px-3.5 py-2 text-xs text-[#9F98AF]">
                  <span>
                    {hiddenLegacyStoryIds.length} archive{' '}
                    {hiddenLegacyStoryIds.length === 1 ? 'entry' : 'entries'} hidden.
                  </span>
                  <button
                    type="button"
                    onClick={onResetHiddenLegacyStories}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#C4B5FD] hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restore
                  </button>
                </div>
              )}

              {visibleLegacyStories.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#8E869E]">
                  No archive entries match the current filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {visibleLegacyStories.map((story) => {
                    const catMeta = getCategoryMeta(
                      getStoryDisplayCategory(story)
                    );
                    const isOwn = ownLegacyStoryIds.has(story.storyId);
                    return (
                      <article
                        key={story.storyId}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-[rgba(255,255,255,0.07)] bg-[#14111D] p-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E869E]">
                            <span className="inline-flex items-center gap-1.5 text-[#C4B5FD]">
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: catMeta.dotColor }}
                              />
                              {catMeta.shortLabel}
                            </span>
                            <span>
                              {isOwn ? 'You · ' : ''}
                              {formatRelativeTimeCompact(story.createdAt)}
                            </span>
                          </div>
                          <p className="line-clamp-3 text-sm leading-relaxed text-[#DCD6EA]">
                            {story.content}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-[rgba(255,255,255,0.05)] pt-2.5 text-[11px] text-[#8E869E]">
                          <span>{story.messageCount} replies</span>
                          <div className="flex items-center gap-1.5">
                            {!isOwn && (
                              <button
                                type="button"
                                onClick={() => onHideLegacyStory(story.storyId)}
                                aria-label="Hide archive entry"
                                className="cursor-pointer rounded-lg p-1.5 text-[#7C7492] hover:bg-white/[0.06] hover:text-white"
                              >
                                <EyeOff className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectLegacyStory(story)}
                              className="cursor-pointer rounded-lg border border-[rgba(255,255,255,0.1)] px-2.5 py-1 text-[11px] font-medium text-[#DDD6FE] hover:bg-white/[0.06]"
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Honest Safety Footer */}
      <footer className="flex items-start gap-2.5 pb-4 pt-2 text-xs text-[#847B9C]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" />
        <p className="max-w-2xl leading-relaxed">
          Posts and replies pass automated safety checks to reduce personal names,
          contact info, abuse, and spam. Your Unsaid ID is displayed instead of
          your Google account, though no online platform can promise absolute
          anonymity.
        </p>
      </footer>
    </div>
  );
};

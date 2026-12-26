import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Feather,
  Flag,
  Lock,
  MessageCircleHeart,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Story } from '../../types/garden';
import {
  ExpressCategoryId,
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../../utils/expressCategories';

interface ConnectHubViewProps {
  stories: Story[];
  onSelectStory: (story: Story) => void;
  onExpressYourself: () => void;
  onOpenExpress: () => void;
}

const DISCOVERY_FILTERS: { id: 'all' | ExpressCategoryId; label: string }[] = [
  { id: 'all', label: 'All Voices' },
  { id: 'need_listener', label: 'Need a Listener' },
  { id: 'need_advice', label: 'Need Advice' },
  { id: 'just_sharing', label: 'Just Sharing' },
];

export const ConnectHubView: React.FC<ConnectHubViewProps> = ({
  stories,
  onSelectStory,
  onExpressYourself,
  onOpenExpress,
}) => {
  const [filter, setFilter] = useState<'all' | ExpressCategoryId>('all');

  const discoveryPosts = useMemo(() => {
    const filtered =
      filter === 'all'
        ? stories
        : stories.filter((s) => getStoryDisplayCategory(s) === filter);
    return filtered.slice(0, 6);
  }, [stories, filter]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-10">
      <header className="space-y-2 pb-6 border-b border-[rgba(196,181,253,0.10)]">
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F3F0FA] leading-tight">
          Connect
        </h1>
        <p className="text-[15px] text-[#B1A8C5] leading-relaxed max-w-2xl">
          Discover people through real feelings and shared conversations — never
          profile photos, follower counts, or unsolicited stranger messages.
        </p>
      </header>

      {/* Live Anonymous Discovery */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#F3F0FA]">
              Discover voices right now
            </h2>
            <p className="text-xs text-[#8D84A5] mt-0.5">
              Read what people are carrying and respond with quiet, supportive words.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenExpress}
            className="self-start sm:self-auto text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap min-h-[36px]"
          >
            <span>Browse all in Express</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Discovery Filter Chips */}
        <div
          role="group"
          aria-label="Filter discovery posts"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {DISCOVERY_FILTERS.map((item) => {
            const isActive = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(item.id)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.30)] text-[#F3F0FA]'
                    : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE] hover:border-[rgba(196,181,253,0.22)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {discoveryPosts.length === 0 ? (
          <div className="rounded-2xl unsaid-card p-8 sm:p-10 text-center space-y-3">
            <Users className="w-6 h-6 text-[#A78BFA] mx-auto" />
            <p className="text-sm text-[#B1A8C5]">
              {filter === 'all'
                ? 'No anonymous posts are available right now.'
                : 'No posts match this filter yet. Try another category or share something yourself.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {filter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="unsaid-btn-secondary h-10 px-4 text-xs"
                >
                  Show All Voices
                </button>
              )}
              <button
                type="button"
                onClick={onExpressYourself}
                className="unsaid-btn-primary h-10 px-4 text-xs"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>Share a Thought</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {discoveryPosts.map((story) => {
              const catMeta = getCategoryMeta(getStoryDisplayCategory(story));
              const avatarGradient = getAnonymousAvatarGradient(story.storyId);
              const monogram = `U${story.storyId.slice(-2).toUpperCase()}`;

              return (
                <article
                  key={story.storyId}
                  className="rounded-2xl unsaid-card p-5 flex flex-col justify-between gap-4 hover:border-[rgba(196,181,253,0.22)] transition-colors"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        aria-hidden="true"
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${avatarGradient} border border-[rgba(196,181,253,0.20)] flex items-center justify-center font-mono text-[11px] font-medium text-white shrink-0`}
                      >
                        {monogram}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F3F0FA]">
                          Anonymous Voice
                        </p>
                        <p className="text-[11px] text-[#8D84A5] flex items-center gap-1.5 mt-0.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: catMeta.dotColor }}
                            aria-hidden="true"
                          />
                          <span className={catMeta.textAccent}>
                            {catMeta.shortLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatRelativeTimeCompact(story.createdAt)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="font-editorial text-xl text-[#EDE9FE] leading-snug line-clamp-3">
                      “{story.content}”
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-[rgba(196,181,253,0.08)]">
                    <span className="text-xs text-[#8D84A5] tabular-nums">
                      {story.messageCount === 0
                        ? 'Be the first to reply'
                        : `${story.messageCount} ${
                            story.messageCount === 1
                              ? 'supportive reply'
                              : 'supportive replies'
                          }`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectStory(story)}
                      className="h-9 px-3.5 rounded-xl bg-[rgba(139,92,246,0.14)] hover:bg-[rgba(139,92,246,0.24)] border border-[rgba(196,181,253,0.22)] text-xs font-medium text-[#F3F0FA] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <MessageCircleHeart className="w-3.5 h-3.5 text-[#C4B5FD]" />
                      <span>Reply Kindly</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Honest Preview of Mutual-Consent Connection Architecture */}
      <section className="space-y-4 pt-4 border-t border-[rgba(196,181,253,0.10)]">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#F3F0FA]">
            How private friendships work in Unsaid
          </h2>
          <p className="text-xs text-[#8D84A5] leading-relaxed max-w-2xl">
            Private messaging unlocks only after mutual acceptance. Friend
            requests and 1-to-1 messaging arrive with the upcoming v3 data phase —
            below is how each request state is designed to protect your comfort.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Pending Request State Specification */}
          <div className="rounded-2xl unsaid-card p-5 space-y-3 border-dashed border-[rgba(251,191,36,0.24)] bg-[rgba(251,191,36,0.03)]">
            <div className="flex items-center gap-2 text-amber-200">
              <Clock className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold">Pending request state</h3>
            </div>
            <p className="text-xs text-[#B1A8C5] leading-relaxed">
              When someone sends a connection request by Unsaid ID, it waits
              silently for review. Chat stays completely locked while pending so
              no stranger can send unsolicited messages.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-[#958CB0] pt-1">
              <Lock className="w-3.5 h-3.5 text-amber-200/80 shrink-0" />
              <span>Private messaging locked until accepted</span>
            </div>
          </div>

          {/* Accepted Friend State Specification */}
          <div className="rounded-2xl unsaid-card p-5 space-y-3 border-[rgba(110,231,183,0.22)] bg-[rgba(110,231,183,0.03)]">
            <div className="flex items-center gap-2 text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold">Accepted mutual friend</h3>
            </div>
            <p className="text-xs text-[#B1A8C5] leading-relaxed">
              Only when both people explicitly accept does a private, calm
              message thread open between their permanent Unsaid IDs — still
              without emails, phone numbers, or real-world photos.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-[#958CB0] pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-200/80 shrink-0" />
              <span>Messaging unlocked · Block or report anytime</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl unsaid-card p-4 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-[#F3F0FA]">
                Symmetric Blocking
              </h3>
              <p className="text-xs text-[#958CB0] leading-relaxed">
                Blocking someone immediately hides future posts and requests on
                both sides without announcing it publicly.
              </p>
            </div>
          </div>

          <div className="rounded-2xl unsaid-card p-4 flex items-start gap-3">
            <Flag className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-[#F3F0FA]">
                One-Tap Reporting
              </h3>
              <p className="text-xs text-[#958CB0] leading-relaxed">
                Every public post in Express includes a private report option
                that goes straight to safety moderation.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

import React from 'react';
import { ArrowRight, Feather, Lock, ShieldCheck, Users } from 'lucide-react';
import type { Story } from '../../types/garden';
import {
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../../utils/expressCategories';

interface ConnectHubViewProps {
  stories: Story[];
  onSelectStory: (story: Story) => void;
  onExpressYourself: () => void;
  onOpenExpress: () => void;
}

export const ConnectHubView: React.FC<ConnectHubViewProps> = ({
  stories,
  onSelectStory,
  onExpressYourself,
  onOpenExpress,
}) => {
  const recentNeedsListening = stories
    .filter((s) => getStoryDisplayCategory(s) === 'need_listener')
    .slice(0, 3);
  const replyCandidates =
    recentNeedsListening.length > 0 ? recentNeedsListening : stories.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-10">
      <header className="space-y-2 pb-6 border-b border-[rgba(196,181,253,0.10)]">
        <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#F3F0FA] leading-tight">
          Connect
        </h1>
        <p className="text-[15px] text-[#B1A8C5] leading-relaxed max-w-2xl">
          Meaningful friendships built on shared feelings—not follower counts,
          photos, or unsolicited messages.
        </p>
      </header>

      {/* Live Ways to Offer Support Right Now */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#F3F0FA]">
              Conversations looking for warmth
            </h2>
            <p className="text-xs text-[#8D84A5] mt-0.5">
              Start by leaving a kind, supportive reply on a real anonymous post.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenExpress}
            className="self-start sm:self-auto text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>Browse all in Express</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {replyCandidates.length === 0 ? (
          <div className="rounded-2xl unsaid-card p-8 text-center space-y-3">
            <Users className="w-6 h-6 text-[#A78BFA] mx-auto" />
            <p className="text-sm text-[#B1A8C5]">
              No anonymous posts are available right now. Share something in
              Express to begin.
            </p>
            <button
              type="button"
              onClick={onExpressYourself}
              className="h-9 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>Express Yourself</span>
            </button>
          </div>
        ) : (
          <div className="rounded-2xl unsaid-card divide-y divide-[rgba(196,181,253,0.08)]">
            {replyCandidates.map((story) => {
              const catMeta = getCategoryMeta(getStoryDisplayCategory(story));
              return (
                <div
                  key={story.storyId}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-editorial text-xl text-[#EDE9FE] leading-snug line-clamp-2">
                      “{story.content}”
                    </p>
                    <p className="text-xs text-[#847B9C]">
                      <span className={catMeta.textAccent}>
                        {catMeta.shortLabel}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="tabular-nums">
                        {story.messageCount}{' '}
                        {story.messageCount === 1
                          ? 'supportive reply'
                          : 'supportive replies'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectStory(story)}
                    className="self-start sm:self-center h-9 px-4 rounded-lg bg-[rgba(139,92,246,0.14)] hover:bg-[rgba(139,92,246,0.24)] border border-[rgba(196,181,253,0.22)] text-xs font-medium text-[#EDE9FE] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Reply Kindly
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Honest Preview of Mutual-Consent Connection Architecture (Next Phase) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl unsaid-card p-5 space-y-2.5">
          <Users className="w-5 h-5 text-[#C4B5FD]" />
          <h3 className="text-sm font-semibold text-[#F3F0FA]">
            Friend Requests
          </h3>
          <p className="text-xs text-[#958CB0] leading-relaxed">
            Discover people through shared interests and posts using permanent
            Unsaid IDs. Connecting in the upcoming data phase will require an
            explicit request.
          </p>
        </div>

        <div className="rounded-2xl unsaid-card p-5 space-y-2.5">
          <Lock className="w-5 h-5 text-[#C4B5FD]" />
          <h3 className="text-sm font-semibold text-[#F3F0FA]">
            Mutual-Consent Messaging
          </h3>
          <p className="text-xs text-[#958CB0] leading-relaxed">
            Unrestricted stranger DMs are disabled. Private messaging will open
            only after both people accept each other&apos;s request.
          </p>
        </div>

        <div className="rounded-2xl unsaid-card p-5 space-y-2.5">
          <ShieldCheck className="w-5 h-5 text-[#C4B5FD]" />
          <h3 className="text-sm font-semibold text-[#F3F0FA]">
            Blocking & Reporting
          </h3>
          <p className="text-xs text-[#958CB0] leading-relaxed">
            Symmetric blocking and one-tap reporting controls are built into the
            v3 schema so you always control who can reach you.
          </p>
        </div>
      </section>
    </div>
  );
};

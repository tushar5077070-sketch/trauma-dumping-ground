import React from 'react';
import {
  ArrowRight,
  Heart,
  MessageCircleHeart,
  ShieldCheck,
  Sprout,
  Users,
} from 'lucide-react';
import {
  EMOTION_CIRCLES_CATALOG,
  Story,
  UnsaidSection,
} from '../../types/garden';

interface ConnectSectionProps {
  stories: Story[];
  onPlantSeed: () => void;
  onSelectStory: (story: Story) => void;
  onNavigate: (section: UnsaidSection) => void;
}

export const ConnectSection: React.FC<ConnectSectionProps> = ({
  stories,
  onPlantSeed,
  onSelectStory,
  onNavigate,
}) => {
  const recentWarmStories = stories.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 sm:py-10 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E7E2D8]">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2F5241]">
            Pillar II · Connect · Zero Follower Counts
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
            Quiet belonging without social comparison.
          </h2>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Connect is built around shared human seasons—not popularity metrics. Explore emotion-based circles, support anonymous stories with kind notes, and prepare for mutual-consent peer conversations.
          </p>
        </div>

        <button
          type="button"
          onClick={onPlantSeed}
          className="self-start md:self-auto px-4 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Sprout className="w-3.5 h-3.5 text-emerald-200" />
          <span>Share in the Meadow</span>
        </button>
      </header>

      {/* Emotion-Based Circles */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Emotion-Based Circles
            </h3>
            <p className="text-xs text-[#5C6660] mt-0.5">
              Thoughtful spaces organised around real emotional experiences.
            </p>
          </div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#5C6660]">
            4 Quiet Circles
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EMOTION_CIRCLES_CATALOG.map((circle) => (
            <div
              key={circle.id}
              className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-4 ${circle.accentBg}`}
            >
              <div className="space-y-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C6660]">
                  {circle.theme}
                </p>
                <h4 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                  {circle.name}
                </h4>
                <p className="text-xs sm:text-sm text-[#4C5650] leading-relaxed">
                  {circle.description}
                </p>
              </div>

              <div className="pt-3 border-t border-black/8 space-y-3">
                <p className="text-xs italic font-editorial text-base text-[#1E2421]">
                  “{circle.guidingQuestion}”
                </p>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onPlantSeed}
                    className="text-xs font-medium text-[#2F5241] hover:underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Respond anonymously</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('express')}
                    className="text-xs text-[#5C6660] hover:text-[#1E2421] cursor-pointer"
                  >
                    Browse stories
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Ways to Offer Support Right Now */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Offer Kindness Today
            </h3>
            <p className="text-xs text-[#5C6660] mt-0.5">
              Leave a gentle note on someone&apos;s flower—a single warm sentence can soften a heavy evening.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('express')}
            className="text-xs font-medium text-[#2F5241] hover:underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Open Express Feed</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentWarmStories.length === 0 ? (
          <p className="text-sm text-[#5C6660] py-4">
            No flowers have been planted yet. Share the first story to open the circle.
          </p>
        ) : (
          <div className="divide-y divide-[#EFEBE2]">
            {recentWarmStories.map((story) => (
              <div
                key={story.storyId}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-editorial text-lg text-[#1E2421] line-clamp-2">
                    “{story.content}”
                  </p>
                  <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-[#6B756F]">
                    <span className="inline-flex items-center gap-1 text-[#A46B24]">
                      <Heart className="w-3 h-3 fill-[#C88A3B] text-[#C88A3B]" />
                      {story.warmthCount} warmth
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircleHeart className="w-3 h-3 text-[#2F5241]" />
                      {story.messageCount} kind notes
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectStory(story)}
                  className="self-start sm:self-center px-3.5 py-1.5 rounded-lg bg-[#FAF8F4] hover:bg-[#EAF0EC] border border-[#E2DDD2] text-xs font-medium text-[#1F3A2D] whitespace-nowrap cursor-pointer shrink-0"
                >
                  Leave Kind Words
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mutual-Consent Connections Roadmap Note */}
      <section className="rounded-2xl bg-[#F2F5F0] border border-[#DCE5D9] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start gap-4">
        <span className="w-9 h-9 rounded-lg bg-white border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center shrink-0">
          <Users className="w-4 h-4" />
        </span>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#1F3A2D]">
            Mutual-Consent Anonymous Conversations & Blocking
          </p>
          <p className="text-xs sm:text-sm text-[#3E5046] leading-relaxed max-w-prose">
            Unsaid never allows unsolicited DMs, public follower tallies, or profile stalking. In the next Connect milestone, supportive interactions will allow optional connection invitations that open a private anonymous thread only when both people explicitly accept—with one-tap reporting and permanent blocking.
          </p>
          <p className="text-[11px] text-[#5C6660] flex items-center gap-1.5 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>Every public circle post passes dual-layer moderation against harassment and doxxing.</span>
          </p>
        </div>
      </section>
    </div>
  );
};

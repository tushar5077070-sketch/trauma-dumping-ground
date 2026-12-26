import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  ChevronRight,
  Copy,
  Feather,
  HeartHandshake,
  Lock,
  LogIn,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  EMOTIONAL_INTENTIONS,
  PlantedStoryReceipt,
  Story,
  UserEmotionalPreferences,
} from '../../types/garden';
import {
  deriveUnsaidIdPreview,
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../../utils/expressCategories';
import type { PrivacyTrustTab } from '../PrivacyTrustModal';

interface ProfileHubViewProps {
  currentUser: User | null;
  isAdmin: boolean;
  preferences: UserEmotionalPreferences | null;
  ownPlantedStories: PlantedStoryReceipt[];
  stories: Story[];
  onOpenSignIn: () => void;
  onOpenPrivacyTrust: (tab?: PrivacyTrustTab) => void;
  onOpenCrisisSupport: () => void;
  onOpenAdminConsole: () => void;
  onOpenOnboarding: () => void;
  onSelectStory: (story: Story) => void;
}

export const ProfileHubView: React.FC<ProfileHubViewProps> = ({
  currentUser,
  isAdmin,
  preferences,
  ownPlantedStories,
  stories,
  onOpenSignIn,
  onOpenPrivacyTrust,
  onOpenCrisisSupport,
  onOpenAdminConsole,
  onOpenOnboarding,
  onSelectStory,
}) => {
  const [copiedId, setCopiedId] = useState(false);

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
        <div className="rounded-3xl unsaid-card p-8 sm:p-10 text-center space-y-5">
          <span className="w-12 h-12 rounded-2xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.20)] text-[#C4B5FD] mx-auto flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </span>
          <div className="space-y-2 max-w-md mx-auto">
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA]">
              Your anonymous profile
            </h1>
            <p className="text-sm text-[#A9A0BE] leading-relaxed">
              Sign in privately to access your permanent Unsaid ID, privacy
              controls, and saved posts. Your email and real-world photo are
              never shown publicly.
            </p>
          </div>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="unsaid-btn-primary h-11 px-6 text-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In Privately</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const unsaidId = deriveUnsaidIdPreview(currentUser.uid);
  const avatarGradient = getAnonymousAvatarGradient(unsaidId);
  const displayAlias = preferences?.anonymousAlias?.trim() || 'Anonymous Member';
  const savedIntentions = (preferences?.intentions || [])
    .map((id) => EMOTIONAL_INTENTIONS.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(unsaidId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard may be restricted in some preview frames
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-8">
      {/* Anonymous Identity Card — Prominent Unsaid ID, zero Google photo or email */}
      <section className="rounded-3xl unsaid-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div
              aria-hidden="true"
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${avatarGradient} border border-[rgba(196,181,253,0.24)] flex items-center justify-center text-white font-mono text-lg font-medium shrink-0`}
            >
              {displayAlias.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 space-y-1">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#F3F0FA] truncate">
                {displayAlias}
              </h1>
              <p className="text-xs text-[#8D84A5]">
                No public photos · Your real account stays completely hidden
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenOnboarding}
            className="unsaid-btn-secondary self-start sm:self-center h-10 px-4 text-xs whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span>Edit Alias & Interests</span>
          </button>
        </div>

        <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.14)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-medium text-[#8D84A5]">
              Your Unsaid ID
            </p>
            <p className="font-mono text-2xl sm:text-3xl font-medium text-[#EDE9FE] tracking-wide tabular-nums break-all">
              {unsaidId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyId}
            aria-label="Copy Unsaid ID"
            className="unsaid-btn-secondary self-start sm:self-center h-10 px-4 text-xs shrink-0"
          >
            {copiedId ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy ID</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Interests / What You Are Here For */}
      <section className="rounded-2xl unsaid-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#F3F0FA]">
              Your interests
            </h2>
            <p className="text-xs text-[#8D84A5] mt-0.5">
              Private signals that shape a gentler experience for you.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] cursor-pointer whitespace-nowrap min-h-[36px] px-2"
          >
            {savedIntentions.length > 0 ? 'Update' : 'Choose'}
          </button>
        </div>

        {savedIntentions.length === 0 ? (
          <p className="text-xs text-[#958CB0]">
            You have not chosen any interests yet. Add a few to personalize your
            sanctuary.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {savedIntentions.map((item) => (
              <span
                key={item.id}
                className="px-3 py-1.5 rounded-lg bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.18)] text-xs text-[#EDE9FE]"
              >
                {item.label}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Grouped Privacy & Account Settings */}
      <section className="rounded-2xl unsaid-card divide-y divide-[rgba(196,181,253,0.08)] overflow-hidden">
        <div className="px-5 sm:px-6 py-4">
          <h2 className="text-base font-semibold text-[#F3F0FA]">
            Privacy & safety settings
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onOpenPrivacyTrust('overview')}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.025] transition-colors cursor-pointer min-h-[60px]"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#C4B5FD] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#F3F0FA]">
                Privacy & Data Controls
              </p>
              <p className="text-xs text-[#958CB0] mt-0.5 leading-relaxed">
                Review privacy commitments, export your journal data, or wipe your vault.
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#7D7594] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.025] transition-colors cursor-pointer min-h-[60px]"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <HeartHandshake className="w-5 h-5 text-[#FDA4AF] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#F3F0FA]">
                Crisis Support & Helplines
              </p>
              <p className="text-xs text-[#958CB0] mt-0.5 leading-relaxed">
                Free 24/7 support contacts and a calm breathing exercise whenever needed.
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#7D7594] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenSignIn}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.025] transition-colors cursor-pointer min-h-[60px]"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <Lock className="w-5 h-5 text-[#C4B5FD] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#F3F0FA]">
                Account Session
              </p>
              <p className="text-xs text-[#958CB0] mt-0.5 leading-relaxed">
                Manage your active sign-in session or sign out safely on shared devices.
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#7D7594] shrink-0" />
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdminConsole}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-amber-400/[0.04] transition-colors cursor-pointer min-h-[60px]"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-amber-100">
                  Admin Safety Console
                </p>
                <p className="text-xs text-[#958CB0] mt-0.5 leading-relaxed">
                  Review flagged reports without accessing private journals or AI chats.
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-300/70 shrink-0" />
          </button>
        )}
      </section>

      {/* Own Shared Posts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#F3F0FA]">
            Your shared posts
          </h2>
          {ownPlantedStories.length > 0 && (
            <span className="text-xs text-[#8D84A5] tabular-nums">
              {ownPlantedStories.length} total
            </span>
          )}
        </div>

        {ownPlantedStories.length === 0 ? (
          <div className="rounded-2xl unsaid-card p-6 text-sm text-[#958CB0] flex items-center gap-3">
            <Feather className="w-4 h-4 text-[#A78BFA] shrink-0" />
            <span>
              You have not shared anything publicly yet. Posts you share in
              Express appear privately here for you to revisit or remove.
            </span>
          </div>
        ) : (
          <div className="rounded-2xl unsaid-card divide-y divide-[rgba(196,181,253,0.08)]">
            {ownPlantedStories.map((receipt) => {
              const live = stories.find((s) => s.storyId === receipt.storyId);
              const catMeta = live
                ? getCategoryMeta(getStoryDisplayCategory(live))
                : null;
              const dateLabel = live
                ? formatRelativeTimeCompact(live.createdAt)
                : receipt.createdAt
                ? formatRelativeTimeCompact(receipt.createdAt)
                : null;

              return (
                <div
                  key={receipt.storyId}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-editorial text-lg text-[#EDE9FE] line-clamp-2">
                      “{live?.content || receipt.preview}”
                    </p>
                    <p className="text-[11px] text-[#8D84A5] flex items-center flex-wrap gap-1.5">
                      {catMeta && (
                        <>
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: catMeta.dotColor }}
                            aria-hidden="true"
                          />
                          <span className={catMeta.textAccent}>
                            {catMeta.shortLabel}
                          </span>
                        </>
                      )}
                      {dateLabel && (
                        <>
                          {catMeta && <span aria-hidden="true">·</span>}
                          <span className="tabular-nums">{dateLabel}</span>
                        </>
                      )}
                      {live && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {live.messageCount}{' '}
                            {live.messageCount === 1 ? 'reply' : 'replies'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  {live && (
                    <button
                      type="button"
                      onClick={() => onSelectStory(live)}
                      className="unsaid-btn-secondary self-start sm:self-center h-9 px-3.5 text-xs whitespace-nowrap shrink-0"
                    >
                      Open
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

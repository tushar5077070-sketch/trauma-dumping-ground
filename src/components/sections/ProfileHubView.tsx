import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Feather,
  HeartHandshake,
  Lock,
  LogIn,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  PlantedStoryReceipt,
  Story,
  UserEmotionalPreferences,
} from '../../types/garden';
import {
  deriveUnsaidIdPreview,
  getAnonymousAvatarGradient,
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
              className="h-11 px-6 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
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
      {/* Anonymous Identity Card (No Real Photos or Emails Displayed) */}
      <section className="rounded-3xl unsaid-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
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
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm text-[#C4B5FD] tabular-nums">
                {unsaidId}
              </span>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label="Copy Unsaid ID"
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-[rgba(196,181,253,0.14)] text-[11px] font-medium text-[#DDD6FE] cursor-pointer"
              >
                {copiedId ? (
                  <>
                    <Check className="w-3 h-3 text-[#C4B5FD]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-[#847B9C]">
              No public profile photos · Your real identity stays private
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenOnboarding}
          className="self-start sm:self-center h-9 px-4 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-[rgba(196,181,253,0.18)] text-xs font-medium text-[#EDE9FE] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>Edit Alias & Preferences</span>
        </button>
      </section>

      {/* Privacy & Account Controls */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onOpenPrivacyTrust('overview')}
          className="text-left rounded-2xl unsaid-card-interactive p-5 space-y-2 cursor-pointer"
        >
          <ShieldCheck className="w-5 h-5 text-[#C4B5FD]" />
          <h2 className="text-sm font-semibold text-[#F3F0FA]">
            Privacy & Data Controls
          </h2>
          <p className="text-xs text-[#958CB0] leading-relaxed">
            Review privacy commitments, export your personal journal data, or
            permanently wipe your private vault.
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="text-left rounded-2xl unsaid-card-interactive p-5 space-y-2 cursor-pointer"
        >
          <HeartHandshake className="w-5 h-5 text-[#FDA4AF]" />
          <h2 className="text-sm font-semibold text-[#F3F0FA]">
            Crisis Support & Helplines
          </h2>
          <p className="text-xs text-[#958CB0] leading-relaxed">
            Immediate, free 24/7 support contacts and grounding exercises
            whenever you need human help right now.
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenSignIn}
          className="text-left rounded-2xl unsaid-card-interactive p-5 space-y-2 cursor-pointer"
        >
          <Lock className="w-5 h-5 text-[#C4B5FD]" />
          <h2 className="text-sm font-semibold text-[#F3F0FA]">
            Account Session
          </h2>
          <p className="text-xs text-[#958CB0] leading-relaxed">
            Manage your signed-in session, review your posted entries, or sign
            out safely on shared devices.
          </p>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdminConsole}
            className="text-left rounded-2xl unsaid-card-interactive p-5 space-y-2 cursor-pointer border-amber-400/20"
          >
            <ShieldCheck className="w-5 h-5 text-amber-300" />
            <h2 className="text-sm font-semibold text-amber-100">
              Admin Safety Console
            </h2>
            <p className="text-xs text-[#958CB0] leading-relaxed">
              Review flagged reports and moderation incidents without accessing
              private journals or AI conversations.
            </p>
          </button>
        )}
      </section>

      {/* Own Shared Posts */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#F3F0FA]">
          Your shared posts
        </h2>
        {ownPlantedStories.length === 0 ? (
          <div className="rounded-2xl unsaid-card p-6 text-sm text-[#958CB0] flex items-center gap-3">
            <Feather className="w-4 h-4 text-[#A78BFA] shrink-0" />
            <span>
              You have not shared anything publicly yet. Posts you share in
              Express will appear here privately for you.
            </span>
          </div>
        ) : (
          <div className="rounded-2xl unsaid-card divide-y divide-[rgba(196,181,253,0.08)]">
            {ownPlantedStories.map((receipt) => {
              const live = stories.find((s) => s.storyId === receipt.storyId);
              return (
                <div
                  key={receipt.storyId}
                  className="p-4 sm:p-5 flex items-center justify-between gap-4"
                >
                  <p className="font-editorial text-lg text-[#EDE9FE] line-clamp-2 min-w-0">
                    “{live?.content || receipt.preview}”
                  </p>
                  {live && (
                    <button
                      type="button"
                      onClick={() => onSelectStory(live)}
                      className="h-8 px-3.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-[rgba(196,181,253,0.16)] text-xs font-medium text-[#DDD6FE] cursor-pointer whitespace-nowrap shrink-0"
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

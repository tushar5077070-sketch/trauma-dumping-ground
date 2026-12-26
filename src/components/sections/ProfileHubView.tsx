import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Feather,
  Lock,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import type {
  InnerPrivacyPrefs,
  PlantedStoryReceipt,
  Story,
  UserEmotionalPreferences,
} from '../../types/garden';
import type { ExpressPost, ExpressPostReceipt } from '../../types/express';
import type { ConnectProfile } from '../../types/connect';
import {
  deriveUnsaidIdPreview,
  formatRelativeTimeCompact,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../../utils/expressCategories';
import { fetchMyConnectProfile } from '../../services/connectService';
import {
  ensureUniqueUnsaidIdentity,
  subscribeToAccountDeletionRequest,
  type AccountDeletionRequestRecord,
  type ProfileNotificationSettings,
} from '../../services/profileService';
import type { PrivacyTrustTab } from '../PrivacyTrustModal';
import { AbstractUnsaidAvatar } from '../profile/AbstractUnsaidAvatar';
import { ProfileEditorPanel } from '../profile/ProfileEditorPanel';
import { PrivacySettingsSection } from '../profile/PrivacySettingsSection';
import { AccountManagementSection } from '../profile/AccountManagementSection';

interface ProfileHubViewProps {
  currentUser: User | null;
  isAdmin: boolean;
  preferences: UserEmotionalPreferences | null;
  profileSettings: ProfileNotificationSettings | null;
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  ownExpressPostReceipts: ExpressPostReceipt[];
  expressPosts: ExpressPost[];
  ownPlantedStories: PlantedStoryReceipt[];
  stories: Story[];
  onOpenSignIn: () => void;
  onOpenPrivacyTrust: (tab?: PrivacyTrustTab) => void;
  onOpenCrisisSupport: () => void;
  onOpenAdminConsole: () => void;
  onOpenUnderstandTab: (tab: 'ai_listener' | 'journal' | 'check_ins' | 'insights') => void;
  onOpenExpress: () => void;
  onSelectStory: (story: Story) => void;
  onSignOut: () => Promise<void>;
}

const EXPRESS_CAT_LABEL: Record<string, string> = {
  just_sharing: 'Just Sharing',
  need_listener: 'Need a Listener',
  need_advice: 'Need Advice',
  something_good: 'Something Good',
};

const EXPRESS_CAT_DOT: Record<string, string> = {
  just_sharing: '#A78BFA',
  need_listener: '#818CF8',
  need_advice: '#93C5FD',
  something_good: '#D8B4FE',
};

export const ProfileHubView: React.FC<ProfileHubViewProps> = ({
  currentUser,
  isAdmin,
  preferences,
  profileSettings,
  innerPrivacyPrefs,
  ownExpressPostReceipts,
  expressPosts,
  ownPlantedStories,
  stories,
  onOpenSignIn,
  onOpenPrivacyTrust,
  onOpenCrisisSupport,
  onOpenAdminConsole,
  onOpenUnderstandTab,
  onOpenExpress,
  onSelectStory,
  onSignOut,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [unsaidId, setUnsaidId] = useState<string>('');
  const [idClaimLocked, setIdClaimLocked] = useState(false);
  const [connectProfile, setConnectProfile] = useState<ConnectProfile | null>(null);
  const [deletionRequest, setDeletionRequest] =
    useState<AccountDeletionRequestRecord | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setUnsaidId('');
      setIdClaimLocked(false);
      setConnectProfile(null);
      setDeletionRequest(null);
      return;
    }

    const fallbackId = deriveUnsaidIdPreview(currentUser.uid);
    setUnsaidId(fallbackId);

    let active = true;
    ensureUniqueUnsaidIdentity(currentUser.uid).then((res) => {
      if (!active) return;
      setUnsaidId(res.unsaidId);
      setIdClaimLocked(res.isLocked);
    });

    if (currentUser.emailVerified) {
      fetchMyConnectProfile()
        .then((prof) => {
          if (active) setConnectProfile(prof);
        })
        .catch(() => {});
    }

    const unsubDeletion = subscribeToAccountDeletionRequest(
      currentUser.uid,
      (rec) => {
        if (active) setDeletionRequest(rec);
      },
      () => {}
    );

    return () => {
      active = false;
      unsubDeletion();
    };
  }, [currentUser]);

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
              Sign in privately to claim your permanent Unsaid ID, customize your anonymous profile, and manage your privacy controls. Your Google name, photo, and email are never shown publicly.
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

  const effectiveUnsaidId = unsaidId || deriveUnsaidIdPreview(currentUser.uid);
  const displayAlias =
    connectProfile?.displayName?.trim() ||
    preferences?.anonymousAlias?.trim() ||
    'Anonymous Member';
  const accountCreatedAt = currentUser.metadata?.creationTime
    ? new Date(currentUser.metadata.creationTime).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : null;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(effectiveUnsaidId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard may be restricted in some preview frames
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 lg:px-10 py-8 sm:py-12 space-y-7">
      {/* 1. Anonymous Identity Header — zero Google name, photo, email, or Firebase UID */}
      <section className="rounded-3xl unsaid-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <AbstractUnsaidAvatar unsaidId={effectiveUnsaidId} size="xl" />
            <div className="min-w-0 space-y-1">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#F3F0FA] truncate">
                {displayAlias}
              </h1>
              <p className="text-xs text-[#958CB0] leading-relaxed">
                Anonymous identity · Zero real names, photos, emails, or auth IDs exposed
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[#C4B5FD]">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {idClaimLocked
                      ? 'Permanent unique ID locked'
                      : currentUser.emailVerified
                      ? 'Unique anonymous ID'
                      : 'Verify email to lock public ID'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <p className="text-[11px] text-[#8D84A5]">Posts shared</p>
            <p className="font-mono text-2xl font-medium text-[#EDE9FE] tabular-nums">
              {ownExpressPostReceipts.length}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.14)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-medium text-[#8D84A5]">
              Your permanent Unsaid ID
            </p>
            <p className="font-mono text-2xl sm:text-3xl font-medium text-[#EDE9FE] tracking-wide tabular-nums break-all">
              {effectiveUnsaidId}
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

      {/* 2. Profile Editor, Public Preview & Public vs Private Data Map */}
      <ProfileEditorPanel
        unsaidId={effectiveUnsaidId}
        emailVerified={currentUser.emailVerified}
        connectProfile={connectProfile}
        fallbackDisplayName={preferences?.anonymousAlias || ''}
        expressPostCount={ownExpressPostReceipts.length}
        onProfileSaved={(saved) => setConnectProfile(saved)}
      />

      {/* 3. Privacy Settings & Blocked Users */}
      <PrivacySettingsSection
        userId={currentUser.uid}
        unsaidId={effectiveUnsaidId}
        emailVerified={currentUser.emailVerified}
        connectProfile={connectProfile}
        profileSettings={profileSettings}
        innerPrivacyPrefs={innerPrivacyPrefs}
        onConnectProfileChange={(next) => setConnectProfile(next)}
        onOpenUnderstandTab={onOpenUnderstandTab}
      />

      {/* 4. Account Management, Data Export, Deletion Request & Sign Out */}
      <AccountManagementSection
        userId={currentUser.uid}
        unsaidId={effectiveUnsaidId}
        emailVerified={currentUser.emailVerified}
        isAdmin={isAdmin}
        accountCreatedAt={accountCreatedAt}
        deletionRequest={deletionRequest}
        onOpenPrivacyTrust={onOpenPrivacyTrust}
        onOpenCrisisSupport={onOpenCrisisSupport}
        onOpenAdminConsole={onOpenAdminConsole}
        onSignOut={onSignOut}
      />

      {/* 5. Your Shared Posts (v3 Express receipts + legacy archive if any) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#F3F0FA]">
            Your shared Express posts
          </h2>
          {ownExpressPostReceipts.length > 0 && (
            <span className="text-xs text-[#8D84A5] tabular-nums">
              {ownExpressPostReceipts.length} total
            </span>
          )}
        </div>

        {ownExpressPostReceipts.length === 0 ? (
          <div className="rounded-2xl unsaid-card p-6 text-sm text-[#958CB0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Feather className="w-4 h-4 text-[#A78BFA] shrink-0" />
              <span>
                Posts you share anonymously in Express appear privately here for you to revisit or remove.
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenExpress}
              className="unsaid-btn-secondary h-9 px-4 text-xs shrink-0 self-start sm:self-center"
            >
              Go to Express
            </button>
          </div>
        ) : (
          <div className="rounded-2xl unsaid-card divide-y divide-[rgba(196,181,253,0.08)]">
            {ownExpressPostReceipts.map((receipt) => {
              const live = expressPosts.find((p) => p.postId === receipt.postId);
              const dotColor = EXPRESS_CAT_DOT[receipt.category] || '#A78BFA';
              const catLabel = EXPRESS_CAT_LABEL[receipt.category] || 'Just Sharing';
              const dateLabel = formatRelativeTimeCompact(
                live ? live.createdAt : receipt.createdAt
              );
              return (
                <div
                  key={receipt.postId}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-editorial text-lg text-[#EDE9FE] line-clamp-2">
                      “{live?.content || receipt.preview}”
                    </p>
                    <p className="text-[11px] text-[#8D84A5] flex items-center flex-wrap gap-1.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                      <span className="text-[#C4B5FD]">{catLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{dateLabel}</span>
                      {live && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {live.replyCount} {live.replyCount === 1 ? 'reply' : 'replies'}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenExpress}
                    className="unsaid-btn-secondary self-start sm:self-center h-9 px-3.5 text-xs whitespace-nowrap shrink-0"
                  >
                    View in Express
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {ownPlantedStories.length > 0 && (
          <div className="pt-3 space-y-2.5">
            <p className="text-xs font-medium text-[#958CB0]">
              Earlier anonymous archive ({ownPlantedStories.length})
            </p>
            <div className="rounded-2xl unsaid-card divide-y divide-[rgba(196,181,253,0.08)]">
              {ownPlantedStories.map((receipt) => {
                const live = stories.find((s) => s.storyId === receipt.storyId);
                const catMeta = live
                  ? getCategoryMeta(getStoryDisplayCategory(live))
                  : null;
                return (
                  <div
                    key={receipt.storyId}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-editorial text-base text-[#EDE9FE] line-clamp-2">
                        “{live?.content || receipt.preview}”
                      </p>
                      {catMeta && (
                        <p className="text-[11px] text-[#8D84A5] flex items-center gap-1.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: catMeta.dotColor }}
                            aria-hidden="true"
                          />
                          <span>{catMeta.shortLabel}</span>
                        </p>
                      )}
                    </div>
                    {live && (
                      <button
                        type="button"
                        onClick={() => onSelectStory(live)}
                        className="unsaid-btn-secondary self-start sm:self-center h-8 px-3 text-xs shrink-0"
                      >
                        Open
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

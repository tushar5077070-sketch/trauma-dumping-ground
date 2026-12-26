import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  X,
  LogIn,
  LogOut,
  ShieldCheck,
  Monitor,
  AlertCircle,
  Lock,
  Feather,
  Trash2,
  Check,
  Copy,
} from 'lucide-react';
import {
  LoginEvent,
  PlantedStoryReceipt,
  SecretGardenMembership,
  Story,
  UserAccount,
} from '../types/garden';
import {
  isVerifiedAdminUser,
  signInWithGoogleAndRecord,
  signOutUser,
  subscribeToOwnLoginEvents,
  subscribeToOwnUserAccount,
} from '../services/authAccountService';
import {
  deleteOwnStory,
  fetchOwnPlantedStories,
} from '../services/gardenService';
import {
  deriveUnsaidIdPreview,
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../utils/expressCategories';

interface AccountModalProps {
  isOpen: boolean;
  currentUser: User | null;
  secretGardenMembership?: SecretGardenMembership | null;
  ownPlantedStories?: PlantedStoryReceipt[];
  stories?: Story[];
  onSelectStory?: (story: Story) => void;
  onStoryDeleted?: (storyId: string) => void;
  onSyncOwnPlantedStories?: (receipts: PlantedStoryReceipt[]) => void;
  onClose: () => void;
  onOpenAdminConsole: () => void;
  onOpenMySpace?: () => void;
}

function formatDateTime(date: Date): string {
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  currentUser,
  ownPlantedStories = [],
  stories = [],
  onSelectStory,
  onStoryDeleted,
  onSyncOwnPlantedStories,
  onClose,
  onOpenAdminConsole,
}) => {
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [ownEvents, setOwnEvents] = useState<LoginEvent[]>([]);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [confirmRemoveStoryId, setConfirmRemoveStoryId] = useState<string | null>(
    null
  );
  const [removingStoryId, setRemovingStoryId] = useState<string | null>(null);
  const [removeStoryError, setRemoveStoryError] = useState<string | null>(null);
  const [removeStorySuccess, setRemoveStorySuccess] = useState<string | null>(
    null
  );
  const [isRefreshingStories, setIsRefreshingStories] = useState(false);
  const removedStoryIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !currentUser) {
      setAccount(null);
      setOwnEvents([]);
      setConfirmRemoveStoryId(null);
      setRemoveStoryError(null);
      setRemoveStorySuccess(null);
      setCopiedId(false);
      removedStoryIdsRef.current.clear();
      return;
    }

    let cancelled = false;
    setIsRefreshingStories(true);
    fetchOwnPlantedStories(currentUser.uid)
      .then((fresh) => {
        if (!cancelled) {
          const filtered = fresh.filter(
            (r) => !removedStoryIdsRef.current.has(r.storyId)
          );
          onSyncOwnPlantedStories?.(filtered);
        }
      })
      .catch(() => {
        // Keep existing live subscription state
      })
      .finally(() => {
        if (!cancelled) {
          setIsRefreshingStories(false);
        }
      });

    const unsubAccount = subscribeToOwnUserAccount(
      currentUser.uid,
      setAccount,
      () => {}
    );
    const unsubEvents = subscribeToOwnLoginEvents(
      currentUser.uid,
      setOwnEvents,
      () => {}
    );

    return () => {
      cancelled = true;
      unsubAccount();
      unsubEvents();
    };
  }, [isOpen, currentUser, onSyncOwnPlantedStories]);

  if (!isOpen) return null;

  const isAdmin = isVerifiedAdminUser(currentUser);
  const unsaidId = currentUser ? deriveUnsaidIdPreview(currentUser.uid) : null;
  const avatarGradient = unsaidId ? getAnonymousAvatarGradient(unsaidId) : '';

  const handleCopyId = async () => {
    if (!unsaidId) return;
    try {
      await navigator.clipboard.writeText(unsaidId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard may be restricted in some preview frames
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsLoadingAuth(true);
    try {
      await signInWithGoogleAndRecord();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Sign-in was cancelled before completion.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg(
          'Your browser blocked the sign-in popup. Please allow popups for this site and try again.'
        );
      } else {
        setErrorMsg('Could not sign in right now. Please try again.');
      }
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleSignOut = async () => {
    setIsLoadingAuth(true);
    try {
      await signOutUser();
      onClose();
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleRemoveOwnStory = async (storyId: string) => {
    if (confirmRemoveStoryId !== storyId) {
      setConfirmRemoveStoryId(storyId);
      setRemoveStoryError(null);
      setRemoveStorySuccess(null);
      return;
    }
    setRemovingStoryId(storyId);
    setRemoveStoryError(null);
    setRemoveStorySuccess(null);
    try {
      await deleteOwnStory(storyId);
      removedStoryIdsRef.current.add(storyId);
      onStoryDeleted?.(storyId);
      setConfirmRemoveStoryId(null);
      setRemoveStorySuccess(
        'Your post has been permanently removed from Express.'
      );
    } catch (err) {
      let friendly =
        'Could not remove this post right now. Please try again.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          friendly = parsed.error || friendly;
        } catch {
          friendly = err.message || friendly;
        }
      }
      setRemoveStoryError(friendly);
    } finally {
      setRemovingStoryId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="unsaid-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6"
    >
      <div className="unsaid-modal-surface relative w-full max-w-lg rounded-2xl sm:rounded-3xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-3.5 border-b border-[rgba(196,181,253,0.10)]">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#A9A0BE]">
              {currentUser ? 'Private Session & Identity' : 'Private Access'}
            </p>
            <h2
              id="account-modal-heading"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] mt-0.5"
            >
              {currentUser ? 'Your Unsaid Session' : 'Sign In Privately'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full text-[#A9A0BE] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0 -mr-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 px-5 sm:px-7 py-5 overflow-y-auto garden-scroll space-y-4">
          {!currentUser ? (
            <>
              <div className="p-4 rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.16)] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#EDE9FE]">
                  <Lock className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                  <span>Your identity stays hidden on Unsaid</span>
                </div>
                <p className="text-xs text-[#A9A0BE] leading-relaxed">
                  Signing in privately secures your journal, saved reflections,
                  and anonymous Unsaid ID. Your real name, email address, and
                  Google profile photo are never shown anywhere on Unsaid.
                </p>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FDA4AF]" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoadingAuth}
                className="unsaid-btn-primary w-full h-12 px-5 text-sm"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>
                  {isLoadingAuth ? 'Signing in...' : 'Continue Privately with Google'}
                </span>
              </button>
            </>
          ) : (
            <>
              {/* Anonymous Identity Summary (Zero Google photo/name/email exposed) */}
              <div className="p-4 rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.14)] space-y-4">
                <div className="flex items-center gap-3.5">
                  <div
                    aria-hidden="true"
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${avatarGradient} border border-[rgba(196,181,253,0.24)] text-white font-mono text-sm font-medium flex items-center justify-center shrink-0`}
                  >
                    {(unsaidId || 'UN').slice(-2)}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs text-[#8D84A5]">Unsaid ID</p>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/10 text-amber-200 border border-amber-300/25 text-[10px] font-medium">
                          <ShieldCheck className="w-3 h-3" />
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-lg font-medium text-[#EDE9FE] tracking-wide tabular-nums break-all">
                      {unsaidId}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyId}
                    aria-label="Copy Unsaid ID"
                    className="unsaid-btn-secondary h-9 px-3 text-xs shrink-0"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#C4B5FD]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-3 pt-2.5 border-t border-[rgba(196,181,253,0.08)] text-[11px] text-[#8D84A5] flex-wrap">
                  <span className="tabular-nums">
                    {account?.loginCount ?? 1}{' '}
                    {(account?.loginCount ?? 1) === 1
                      ? 'recorded sign-in'
                      : 'recorded sign-ins'}
                  </span>
                  {account?.userAgentSummary && (
                    <span className="inline-flex items-center gap-1">
                      <Monitor className="w-3 h-3 text-[#A78BFA]" />
                      {account.userAgentSummary}
                    </span>
                  )}
                </div>
              </div>

              {/* Private List of User's Own Shared Posts */}
              <div className="p-4 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EDE9FE]">
                    <Feather className="w-3.5 h-3.5 text-[#C4B5FD]" />
                    Your Shared Posts ({ownPlantedStories.length})
                  </span>
                  <span className="text-[11px] text-[#8D84A5]">
                    {isRefreshingStories ? 'Syncing...' : 'Visible only to you'}
                  </span>
                </div>

                {removeStoryError && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#FDA4AF]" />
                    <span>{removeStoryError}</span>
                  </div>
                )}

                {removeStorySuccess && (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.24)] text-xs text-[#EDE9FE]">
                    <Check className="w-3.5 h-3.5 shrink-0 text-[#C4B5FD]" />
                    <span>{removeStorySuccess}</span>
                  </div>
                )}

                {ownPlantedStories.length === 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-[#A9A0BE] leading-relaxed">
                      Every new post you share while signed in appears privately
                      here so you can revisit or remove it anytime while staying
                      anonymous in Express.
                    </p>
                    <p className="text-[11px] text-[#8D84A5] leading-relaxed">
                      Older posts shared before self-removal existed carry no
                      account link and cannot be matched automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {ownPlantedStories.map((receipt) => {
                      const liveStory = stories.find(
                        (s) => s.storyId === receipt.storyId
                      );
                      const catMeta = liveStory
                        ? getCategoryMeta(getStoryDisplayCategory(liveStory))
                        : null;
                      const isConfirming =
                        confirmRemoveStoryId === receipt.storyId;
                      const isRemoving = removingStoryId === receipt.storyId;

                      return (
                        <div
                          key={receipt.storyId}
                          className="p-3.5 rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#8D84A5]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {catMeta && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: catMeta.dotColor }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="font-medium text-[#D6CEF0] truncate">
                                {catMeta?.shortLabel || receipt.seedType}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  liveStory ? 'text-[#C4B5FD]' : 'text-[#7D7594]'
                                }
                              >
                                {liveStory ? 'Live' : 'Removed'}
                              </span>
                            </div>
                            <span className="tabular-nums shrink-0">
                              {formatRelativeTimeCompact(receipt.createdAt)}
                            </span>
                          </div>
                          <p className="font-editorial text-base text-[#EDE9FE] leading-relaxed line-clamp-2">
                            “{liveStory?.content || receipt.preview}”
                          </p>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {liveStory && onSelectStory && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onSelectStory(liveStory);
                                }}
                                className="unsaid-btn-secondary h-9 px-3 text-[11px]"
                              >
                                Open Post
                              </button>
                            )}
                            {isConfirming && (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveStoryId(null)}
                                disabled={isRemoving}
                                className="unsaid-btn-secondary h-9 px-3 text-[11px]"
                              >
                                Cancel
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveOwnStory(receipt.storyId)
                              }
                              disabled={isRemoving}
                              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-[11px] font-medium cursor-pointer transition-colors disabled:opacity-50 ${
                                isConfirming
                                  ? 'bg-[#BE123C] text-white border-[#FDA4AF]/40'
                                  : 'bg-[rgba(244,63,94,0.08)] hover:bg-[rgba(244,63,94,0.16)] text-[#FECDD3] border-[rgba(253,164,175,0.22)]'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {isRemoving
                                  ? 'Removing...'
                                  : isConfirming
                                  ? 'Confirm Remove'
                                  : liveStory
                                  ? 'Remove Post'
                                  : 'Clear Record'}
                              </span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Sign-In Sessions */}
              {ownEvents.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-[#A9A0BE]">
                    Recent Sign-In Activity
                  </h3>
                  <div className="rounded-xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.10)] divide-y divide-[rgba(196,181,253,0.07)]">
                    {ownEvents.slice(0, 3).map((ev) => (
                      <div
                        key={ev.eventId}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[11px] text-[#A9A0BE]"
                      >
                        <span className="truncate">
                          {ev.userAgentSummary || ev.providerId}
                        </span>
                        <span className="shrink-0 text-[#7D7594] tabular-nums">
                          {formatDateTime(ev.loggedInAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminConsole();
                  }}
                  className="w-full h-11 px-4 rounded-xl bg-amber-400/10 hover:bg-amber-400/15 border border-amber-300/25 text-amber-100 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>Open Admin Safety Console</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 px-5 sm:px-7 py-3.5 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)]">
          {currentUser ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isLoadingAuth}
              className="h-10 px-4 rounded-xl border border-[rgba(253,164,175,0.24)] bg-[rgba(244,63,94,0.08)] hover:bg-[rgba(244,63,94,0.16)] text-[#FECDD3] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#8D84A5]">
              Private sign-in · Zero public profile data
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="unsaid-btn-secondary ml-auto h-10 px-4 text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

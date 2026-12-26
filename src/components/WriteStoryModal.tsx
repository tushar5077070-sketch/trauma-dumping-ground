import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Feather,
  HeartHandshake,
  LogIn,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AmbientMeadowFlower,
  SeedType,
  Story,
} from '../types/garden';
import { plantNewStory } from '../services/gardenService';
import { signInWithGoogleAndRecord } from '../services/authAccountService';
import { soundscape } from '../utils/soundscape';
import { detectCrisisSignals } from '../utils/crisisSupport';
import {
  EXPRESS_CATEGORIES,
  getCategoryForSeed,
} from '../utils/expressCategories';

interface WriteStoryModalProps {
  isOpen: boolean;
  currentUser: User | null;
  selectedSeed: SeedType;
  onSelectSeed: (seed: SeedType) => void;
  existingStories: Story[];
  targetFlower?: AmbientMeadowFlower | null;
  onClose: () => void;
  onStoryPlanted: (newStory: Story) => void;
  onOpenCrisisSupport?: () => void;
}

const POST_CATEGORY_CHOICES = EXPRESS_CATEGORIES.filter(
  (c) => c.seedType !== null
) as (typeof EXPRESS_CATEGORIES[number] & { seedType: SeedType })[];

const STARTER_PROMPTS: Record<SeedType, string> = {
  daisy: 'Something I have not said out loud lately is ',
  lavender: 'Today feels heavy because ',
  sunflower: 'A small moment that brought me relief was ',
};

export const WriteStoryModal: React.FC<WriteStoryModalProps> = ({
  isOpen,
  currentUser,
  selectedSeed,
  onSelectSeed,
  existingStories,
  targetFlower,
  onClose,
  onStoryPlanted,
  onOpenCrisisSupport,
}) => {
  const [content, setContent] = useState('');
  const [contentWarning, setContentWarning] = useState('');
  const [showContentWarningInput, setShowContentWarningInput] = useState(false);
  const [anonymousConfirmed, setAnonymousConfirmed] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPublished, setIsPublished] = useState(false);
  const [sessionSharedCount, setSessionSharedCount] = useState(0);
  const [sessionSharedStories, setSessionSharedStories] = useState<Story[]>([]);
  const [useInitialTarget, setUseInitialTarget] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setIsPublished(false);
      setErrorMsg(null);
      setAuthError(null);
      setIsSigningIn(false);
      setIsSubmitting(false);
      setSessionSharedCount(0);
      setSessionSharedStories([]);
      setUseInitialTarget(true);
    }
  }, [isOpen]);

  useEffect(() => {
    if (currentUser) {
      setAuthError(null);
      setIsSigningIn(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const activeCategory = getCategoryForSeed(selectedSeed);
  const charCount = content.length;
  const maxChars = 2000;
  const showsCrisisHelper = detectCrisisSignals(content);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogleAndRecord();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError(
          'Sign-in was cancelled. You can try again whenever you are ready.'
        );
      } else if (msg.includes('popup-blocked')) {
        setAuthError(
          'Your browser blocked the sign-in popup. Please allow popups and try again.'
        );
      } else {
        setAuthError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentUser) {
      setErrorMsg('Please sign in privately before sharing a post.');
      return;
    }

    if (content.trim().length < 5) {
      setErrorMsg('Please write at least a few words (5+ characters) to share.');
      return;
    }

    if (!anonymousConfirmed) {
      setErrorMsg('Please confirm anonymous posting before publishing.');
      return;
    }

    setIsSubmitting(true);
    try {
      const mergedExisting = [...existingStories];
      for (const s of sessionSharedStories) {
        if (!mergedExisting.some((item) => item.storyId === s.storyId)) {
          mergedExisting.push(s);
        }
      }

      const created = await plantNewStory({
        content,
        seedType: selectedSeed,
        contentWarning: showContentWarningInput ? contentWarning : '',
        existingStories: mergedExisting,
        targetFlower: useInitialTarget ? targetFlower : null,
      });

      setSessionSharedStories((prev) => [...prev, created]);
      setSessionSharedCount((c) => c + 1);
      setUseInitialTarget(false);
      onStoryPlanted(created);
      soundscape.playBloomChord();
      setIsPublished(true);
      setIsSubmitting(false);
    } catch (err) {
      let friendlyMessage =
        'Unable to share your post right now. Please try again.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          friendlyMessage = parsed.error || friendlyMessage;
        } catch {
          friendlyMessage = err.message;
        }
      }
      setErrorMsg(friendlyMessage);
      setIsSubmitting(false);
    }
  };

  const handleShareAnother = () => {
    setContent('');
    setContentWarning('');
    setShowContentWarningInput(false);
    setErrorMsg(null);
    setIsSubmitting(false);
    setUseInitialTarget(false);
    setIsPublished(false);
  };

  const handleReturn = () => {
    setContent('');
    setContentWarning('');
    setShowContentWarningInput(false);
    setErrorMsg(null);
    setIsSubmitting(false);
    setIsPublished(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="write-story-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 unsaid-modal-backdrop"
    >
      <AnimatePresence mode="wait">
        {!currentUser ? (
          <motion.div
            key="signin"
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg unsaid-modal-surface rounded-2xl sm:rounded-3xl overflow-hidden"
          >
            <div className="flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-[rgba(196,181,253,0.10)]">
              <div>
                <p className="text-xs text-[#C4B5FD]">
                  Private sign-in · Publicly anonymous posting
                </p>
                <h2
                  id="write-story-heading"
                  className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] mt-1 tracking-tight"
                >
                  Sign in to share your thought
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="w-11 h-11 -mr-2 -mt-1 rounded-xl text-[#958CB0] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 sm:px-7 py-5 sm:py-6 space-y-5">
              <p className="text-sm text-[#B1A8C5] leading-relaxed">
                Sign in privately so Unsaid can stay gentle, calm, and free from spam.
                Your name, email, and profile photo are never shown on your posts.
              </p>

              <div className="flex items-start gap-3 p-4 rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.16)]">
                <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
                <div className="text-xs text-[#D6D0E8] leading-relaxed space-y-1">
                  <p className="font-semibold text-[#F3F0FA]">
                    Anonymous to everyone else, controllable by you
                  </p>
                  <p className="text-[#A9A0BE]">
                    A private receipt in your own account lets you delete your post anytime
                    or check supportive replies.
                  </p>
                </div>
              </div>

              {authError && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.25)] text-xs text-[#FECDD3]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSigningIn}
                  className="unsaid-btn-secondary h-11 px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSigningIn}
                  className="unsaid-btn-primary h-11 px-5 text-xs"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {isSigningIn ? 'Signing in...' : 'Continue with Google'}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        ) : !isPublished ? (
          <motion.form
            key="compose"
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl unsaid-modal-surface rounded-2xl sm:rounded-3xl max-h-[92dvh] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-[rgba(196,181,253,0.10)]">
              <div className="min-w-0">
                <p className="text-xs text-[#8D84A5] flex items-center gap-1.5 flex-wrap">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeCategory.dotColor }}
                    aria-hidden="true"
                  />
                  <span className={activeCategory.textAccent}>
                    {activeCategory.shortLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Completely anonymous</span>
                </p>
                <h2
                  id="write-story-heading"
                  className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] mt-1 tracking-tight leading-snug"
                >
                  What has been sitting with you?
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Close composer"
                className="w-11 h-11 -mr-2 -mt-1 rounded-xl text-[#958CB0] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 px-5 sm:px-7 py-5 overflow-y-auto unsaid-scroll space-y-5">
              {/* Category Selector */}
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-[#CFC6E4]">
                  Choose a space for your post
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {POST_CATEGORY_CHOICES.map((cat) => {
                    const isActive = cat.seedType === selectedSeed;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSelectSeed(cat.seedType)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer min-h-[44px] ${
                          isActive
                            ? `${cat.activeBg} ${cat.activeBorder}`
                            : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] hover:border-[rgba(196,181,253,0.22)] hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.dotColor }}
                              aria-hidden="true"
                            />
                            <span
                              className={`text-xs font-semibold truncate ${
                                isActive ? 'text-[#F3F0FA]' : 'text-[#D6D0E8]'
                              }`}
                            >
                              {cat.shortLabel}
                            </span>
                          </span>
                          {isActive && (
                            <Check className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[#958CB0] mt-1.5 leading-relaxed">
                          {cat.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#7D7594]">
                  Posts phrased as questions also appear under Need Advice automatically.
                </p>
              </div>

              {/* Textarea */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="unsaid-post-textarea"
                    className="text-xs font-medium text-[#CFC6E4]"
                  >
                    Your thoughts
                  </label>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      charCount > maxChars * 0.9
                        ? 'text-amber-300'
                        : 'text-[#7D7594]'
                    }`}
                  >
                    {charCount} / {maxChars}
                  </span>
                </div>

                <textarea
                  id="unsaid-post-textarea"
                  rows={5}
                  maxLength={maxChars}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Write freely. You do not need to polish it or explain everything..."
                  className="unsaid-input w-full rounded-xl px-4 py-3.5 text-sm sm:text-[15px] leading-relaxed resize-y"
                />

                {!content.trim() && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-[#7D7594]">Gentle start:</span>
                    {POST_CATEGORY_CHOICES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onSelectSeed(cat.seedType);
                          setContent(STARTER_PROMPTS[cat.seedType]);
                        }}
                        className="h-7 px-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-[rgba(196,181,253,0.12)] text-[11px] text-[#B1A8C5] hover:text-[#EDE9FE] transition-colors cursor-pointer"
                      >
                        {cat.shortLabel} prompt
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Content Note */}
              <div>
                {!showContentWarningInput ? (
                  <button
                    type="button"
                    onClick={() => setShowContentWarningInput(true)}
                    className="text-xs text-[#958CB0] hover:text-[#DDD6FE] underline underline-offset-4 transition-colors cursor-pointer"
                  >
                    + Add an optional content note
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="content-warning-input"
                        className="text-xs font-medium text-[#CFC6E4]"
                      >
                        Optional content note
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setShowContentWarningInput(false);
                          setContentWarning('');
                        }}
                        className="text-xs text-[#8D84A5] hover:text-[#EDE9FE] cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      id="content-warning-input"
                      type="text"
                      maxLength={120}
                      value={contentWarning}
                      onChange={(e) => setContentWarning(e.target.value)}
                      placeholder="e.g., grief, family conflict, burnout..."
                      className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}
              </div>

              {/* Crisis Support Signal Helper */}
              {showsCrisisHelper && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-xs text-[#FECDD3]">
                  <div className="flex items-start gap-2.5">
                    <HeartHandshake className="w-4 h-4 text-[#FDA4AF] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      It sounds like you may be carrying something really heavy right now.
                      Free, confidential human support is available 24/7.
                    </p>
                  </div>
                  {onOpenCrisisSupport && (
                    <button
                      type="button"
                      onClick={onOpenCrisisSupport}
                      className="h-9 px-3.5 rounded-lg bg-[rgba(253,164,175,0.16)] hover:bg-[rgba(253,164,175,0.24)] border border-[rgba(253,164,175,0.3)] text-[#FFE4E6] text-xs font-medium whitespace-nowrap cursor-pointer shrink-0"
                    >
                      View Helplines
                    </button>
                  )}
                </div>
              )}

              {/* Anonymity Confirmation */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymousConfirmed}
                  onChange={(e) => setAnonymousConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#8B5CF6] cursor-pointer"
                />
                <div className="text-xs text-[#A9A0BE] leading-relaxed">
                  <span className="font-medium text-[#EDE9FE] flex items-center gap-1.5 mb-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                    Publicly anonymous posting
                  </span>
                  Published without your name, email, or photo. Only a private receipt
                  in your own account lets you delete this post later.
                </div>
              </label>

              {errorMsg && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.25)] text-xs text-[#FECDD3]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 flex items-center justify-end gap-2.5 px-5 sm:px-7 py-4 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)]">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="unsaid-btn-secondary h-11 px-4 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="unsaid-btn-primary h-11 px-5 text-xs"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Sharing...' : 'Share Anonymously'}</span>
              </button>
            </div>
          </motion.form>
        ) : (
          <motion.div
            key="published"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md unsaid-modal-surface rounded-3xl p-7 sm:p-9 text-center space-y-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-[rgba(139,92,246,0.16)] border border-[rgba(196,181,253,0.28)] text-[#DDD6FE] mx-auto flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] leading-snug">
                Your words have a place now.
              </h3>
              <p className="text-sm text-[#A9A0BE] leading-relaxed">
                {sessionSharedCount > 1
                  ? `You have shared ${sessionSharedCount} anonymous posts this session. Anyone reading can leave a quiet, supportive reply.`
                  : 'Shared anonymously in Express. Anyone reading can leave a quiet, supportive reply.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleShareAnother}
                className="unsaid-btn-secondary h-11 px-4 text-xs"
              >
                <Feather className="w-3.5 h-3.5" />
                <span>Share Another</span>
              </button>
              <button
                type="button"
                onClick={handleReturn}
                className="unsaid-btn-primary h-11 px-5 text-xs"
              >
                <span>Back to Express</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

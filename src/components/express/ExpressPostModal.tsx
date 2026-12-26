import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  Feather,
  LifeBuoy,
  Lock,
  MessageCircle,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  EXPRESS_CATEGORIES,
  getAnonymousAvatarGradient,
  getCategoryMeta,
} from '../../utils/expressCategories';
import { detectCrisisSignals } from '../../utils/crisisSupport';
import {
  EXPRESS_SUPPORT_PREFERENCES,
  getSupportPreferenceMeta,
  type ExpressPost,
  type ExpressPostCategory,
  type ExpressSupportPreference,
} from '../../types/express';

interface ExpressPostModalProps {
  isOpen: boolean;
  onClose: () => void;
  authorUnsaidId: string;
  authorDisplayName: string;
  isSignedIn: boolean;
  isEmailVerified: boolean;
  onRequestSignIn: () => void;
  onOpenCrisisSupport: () => void;
  editingPost?: ExpressPost | null;
  onSubmitCreate: (payload: {
    content: string;
    category: ExpressPostCategory;
    supportPreference: ExpressSupportPreference;
    contentWarning: string;
    authorDisplayName: string;
  }) => Promise<{ crisisDetected?: boolean }>;
  onSubmitEdit: (payload: {
    postId: string;
    content: string;
    category: ExpressPostCategory;
    supportPreference: ExpressSupportPreference;
    contentWarning: string;
    authorDisplayName: string;
  }) => Promise<{ crisisDetected?: boolean }>;
}

const POST_CATEGORIES: ExpressPostCategory[] = [
  'just_sharing',
  'need_listener',
  'need_advice',
  'something_good',
];

const STARTER_PROMPTS: Record<ExpressPostCategory, string[]> = {
  just_sharing: [
    'Today felt heavier than usual, and I just needed to put it into words...',
    'Something I have been carrying quietly this week is...',
  ],
  need_listener: [
    'I do not need a fix right now—I just want someone to hear that...',
    'It has felt lonely pretending everything is fine when...',
  ],
  need_advice: [
    'I am stuck between two choices and would love a kind perspective on...',
    'How do you gently set a boundary when...',
  ],
  something_good: [
    'A small moment that brought me genuine relief today was...',
    'I did something hard that I am quietly proud of...',
  ],
};

function defaultSupportForCategory(
  category: ExpressPostCategory
): ExpressSupportPreference {
  if (category === 'need_advice') return 'open_to_advice';
  if (category === 'something_good') return 'celebrate';
  return 'listen_only';
}

export const ExpressPostModal: React.FC<ExpressPostModalProps> = ({
  isOpen,
  onClose,
  authorUnsaidId,
  authorDisplayName,
  isSignedIn,
  isEmailVerified,
  onRequestSignIn,
  onOpenCrisisSupport,
  editingPost,
  onSubmitCreate,
  onSubmitEdit,
}) => {
  const isEditing = Boolean(editingPost);
  const [activeTab, setActiveTab] = useState<'compose' | 'preview'>('compose');
  const [category, setCategory] = useState<ExpressPostCategory>('just_sharing');
  const [supportPreference, setSupportPreference] =
    useState<ExpressSupportPreference>('listen_only');
  const [supportTouched, setSupportTouched] = useState(false);
  const [content, setContent] = useState('');
  const [contentWarning, setContentWarning] = useState('');
  const [useDisplayName, setUseDisplayName] = useState(true);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [serverCrisisFlag, setServerCrisisFlag] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('compose');
    setErrorMessage(null);
    setServerCrisisFlag(false);
    setIsSubmitting(false);

    if (editingPost) {
      setCategory(editingPost.category);
      setSupportPreference(editingPost.supportPreference);
      setSupportTouched(true);
      setContent(editingPost.content);
      setContentWarning(editingPost.contentWarning);
      setUseDisplayName(editingPost.authorDisplayName.trim().length > 0);
      setPrivacyConfirmed(true);
    } else {
      setCategory('just_sharing');
      setSupportPreference('listen_only');
      setSupportTouched(false);
      setContent('');
      setContentWarning('');
      setUseDisplayName(authorDisplayName.trim().length > 0);
      setPrivacyConfirmed(false);
    }
  }, [isOpen, editingPost, authorDisplayName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const effectiveDisplayName = useMemo(() => {
    if (!useDisplayName) return '';
    return (isEditing && editingPost?.authorDisplayName
      ? editingPost.authorDisplayName
      : authorDisplayName
    ).trim();
  }, [useDisplayName, isEditing, editingPost, authorDisplayName]);

  const publicIdentityLabel = effectiveDisplayName || authorUnsaidId;
  const monogram = effectiveDisplayName
    ? effectiveDisplayName.slice(0, 2).toUpperCase()
    : authorUnsaidId.slice(4, 6);
  const avatarGradient = getAnonymousAvatarGradient(authorUnsaidId);

  const showCrisisBanner = useMemo(
    () =>
      serverCrisisFlag ||
      detectCrisisSignals(`${content}\n${contentWarning}`),
    [serverCrisisFlag, content, contentWarning]
  );

  const activeCategoryMeta = getCategoryMeta(category);
  const activeSupportMeta = getSupportPreferenceMeta(supportPreference);
  const trimmedLength = content.trim().length;
  const canProceedToSubmit =
    trimmedLength >= 5 &&
    trimmedLength <= 2000 &&
    privacyConfirmed &&
    !isSubmitting;

  const handleCategoryChange = (next: ExpressPostCategory) => {
    setCategory(next);
    if (!supportTouched) {
      setSupportPreference(defaultSupportForCategory(next));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    if (!isEmailVerified) {
      setErrorMessage(
        'Please verify your email address before publishing or editing in Express.'
      );
      return;
    }
    if (trimmedLength < 5) {
      setErrorMessage('Please write at least 5 characters before sharing.');
      return;
    }
    if (!privacyConfirmed) {
      setErrorMessage(
        'Please confirm that your post omits real names and private contact details.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && editingPost) {
        await onSubmitEdit({
          postId: editingPost.postId,
          content: content.trim(),
          category,
          supportPreference,
          contentWarning: contentWarning.trim(),
          authorDisplayName: effectiveDisplayName,
        });
      } else {
        await onSubmitCreate({
          content: content.trim(),
          category,
          supportPreference,
          contentWarning: contentWarning.trim(),
          authorDisplayName: effectiveDisplayName,
        });
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not publish right now. Please try again.';
      const errWithCrisis = err as { crisisDetected?: boolean };
      if (errWithCrisis?.crisisDetected) {
        setServerCrisisFlag(true);
      }
      setErrorMessage(msg);
      setActiveTab('compose');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#06050A]/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="express-composer-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[rgba(255,255,255,0.1)] bg-[#100E16] shadow-[0_32px_90px_rgba(0,0,0,0.75)] sm:rounded-[26px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(255,255,255,0.07)] px-5 pb-4 pt-5 sm:px-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#A78BFA]">
              {isEditing ? 'Edit Express Post' : 'New Express Post'}
            </p>
            <h2
              id="express-composer-title"
              className="mt-1 font-display text-2xl font-medium tracking-[-0.02em] text-[#F5F3FA]"
            >
              {isEditing ? 'Refine your words' : 'Share what is on your mind'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close post composer"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.03)] text-[#B8B1C7] transition hover:border-[rgba(255,255,255,0.2)] hover:text-[#F5F3FA] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/50 disabled:opacity-50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Compose / Preview Switcher */}
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.06)] px-5 py-2.5 sm:px-6">
          <div className="inline-flex rounded-xl border border-[rgba(255,255,255,0.08)] bg-[#0A0810] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('compose')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'compose'
                  ? 'bg-[#221D2E] text-[#F5F3FA]'
                  : 'text-[#9F98AF] hover:text-[#DDD6FE]'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              Compose
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === 'preview'
                  ? 'bg-[#221D2E] text-[#F5F3FA]'
                  : 'text-[#9F98AF] hover:text-[#DDD6FE]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview post
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#9F98AF]">
            <Lock className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span className="truncate font-mono text-[11px] text-[#C4B5FD]">
              {authorUnsaidId}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {!isSignedIn && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(139,92,246,0.28)] bg-[rgba(139,92,246,0.08)] p-4">
                <p className="text-sm text-[#DDD6FE]">
                  Sign in to publish with your Unsaid ID. Your Google name, photo, and email are never shown publicly.
                </p>
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#8B5CF6]"
                >
                  Sign in
                </button>
              </div>
            )}

            {isSignedIn && !isEmailVerified && (
              <div className="flex items-start gap-3 rounded-2xl border border-[rgba(245,158,11,0.3)] bg-[rgba(245,158,11,0.08)] p-4 text-sm text-[#FDE68A]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                <p>
                  Email verification is required before publishing or editing Express posts.
                </p>
              </div>
            )}

            {showCrisisBanner && (
              <div
                role="alert"
                className="rounded-2xl border border-[rgba(167,139,250,0.38)] bg-[rgba(109,40,217,0.14)] p-4"
              >
                <div className="flex items-start gap-3">
                  <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-[#C4B5FD]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#F5F3FA]">
                      You do not have to carry this alone.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#D8D0E8]">
                      If you are feeling overwhelmed or thinking about hurting yourself, free and confidential human support is available right now (India: 14416 / 112 · US &amp; Canada: 988 · UK: 116 123).
                    </p>
                    <button
                      type="button"
                      onClick={onOpenCrisisSupport}
                      className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.35)] bg-[rgba(139,92,246,0.18)] px-3 py-1.5 text-xs font-medium text-[#EDE9FE] transition hover:bg-[rgba(139,92,246,0.28)]"
                    >
                      Open crisis support resources
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'compose' ? (
              <>
                {/* Anonymous Public Identity Box */}
                <div className="rounded-2xl border border-[rgba(255,255,255,0.08)] bg-[#14121C] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${avatarGradient} text-xs font-semibold text-white ring-1 ring-white/10`}
                      >
                        {monogram}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#F5F3FA]">
                          Posting as {publicIdentityLabel}
                        </p>
                        <p className="text-xs text-[#9F98AF]">
                          Unsaid ID: <span className="font-mono text-[#C4B5FD]">{authorUnsaidId}</span>
                        </p>
                      </div>
                    </div>

                    {(authorDisplayName.trim().length > 0 ||
                      (isEditing &&
                        editingPost &&
                        editingPost.authorDisplayName.trim().length > 0)) && (
                      <button
                        type="button"
                        onClick={() => setUseDisplayName((prev) => !prev)}
                        className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          useDisplayName
                            ? 'border-[rgba(167,139,250,0.4)] bg-[rgba(139,92,246,0.16)] text-[#DDD6FE]'
                            : 'border-[rgba(255,255,255,0.1)] bg-transparent text-[#9F98AF] hover:text-[#E5E0F0]'
                        }`}
                      >
                        {useDisplayName ? 'Showing alias + ID' : 'Showing ID only'}
                      </button>
                    )}
                  </div>
                  <p className="mt-2.5 text-[11px] leading-relaxed text-[#8E869E]">
                    Your Google name, photo, and email are never shown publicly. Your account link stays in your private database record so you can edit or delete posts and so safety checks can operate.
                  </p>
                </div>

                {/* Category Selection */}
                <div>
                  <label className="text-xs font-medium text-[#C8C1D6]">
                    Category
                  </label>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {POST_CATEGORIES.map((catId) => {
                      const meta = EXPRESS_CATEGORIES.find((c) => c.id === catId)!;
                      const isActive = category === catId;
                      return (
                        <button
                          key={catId}
                          type="button"
                          onClick={() => handleCategoryChange(catId)}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                            isActive
                              ? `${meta.activeBg} ${meta.activeBorder} text-[#F5F3FA]`
                              : 'border-[rgba(255,255,255,0.08)] bg-[#14121C] text-[#A69EB5] hover:border-[rgba(255,255,255,0.16)] hover:text-[#E5E0F0]'
                          }`}
                        >
                          <span
                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.dotColor }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F5F3FA]">
                              {meta.label}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#9F98AF]">
                              {meta.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Explicit Response Preference */}
                <div>
                  <label className="text-xs font-medium text-[#C8C1D6]">
                    What kind of response would help?
                  </label>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {EXPRESS_SUPPORT_PREFERENCES.map((pref) => {
                      const isActive = supportPreference === pref.id;
                      return (
                        <button
                          key={pref.id}
                          type="button"
                          onClick={() => {
                            setSupportPreference(pref.id);
                            setSupportTouched(true);
                          }}
                          className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                            isActive
                              ? 'border-[rgba(167,139,250,0.45)] bg-[rgba(139,92,246,0.14)] text-[#F5F3FA]'
                              : 'border-[rgba(255,255,255,0.08)] bg-[#14121C] text-[#9F98AF] hover:border-[rgba(255,255,255,0.16)] hover:text-[#E5E0F0]'
                          }`}
                        >
                          <p className="text-xs font-medium text-[#F5F3FA]">
                            {pref.label}
                          </p>
                          <p className="mt-1 text-[11px] leading-snug text-[#9F98AF]">
                            {pref.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Main Post Text */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="express-post-content"
                      className="text-xs font-medium text-[#C8C1D6]"
                    >
                      Your message
                    </label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        trimmedLength > 1900 ? 'text-[#FBBF24]' : 'text-[#7F788E]'
                      }`}
                    >
                      {content.length} / 2000
                    </span>
                  </div>
                  <textarea
                    id="express-post-content"
                    value={content}
                    onChange={(e) => setContent(e.target.value.slice(0, 2000))}
                    rows={6}
                    placeholder="Write freely without sharing real names, phone numbers, emails, or social handles..."
                    className="mt-2 w-full resize-y rounded-2xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-4 py-3.5 text-sm leading-relaxed text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
                  />

                  {!isEditing && content.trim().length === 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {STARTER_PROMPTS[category].map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => setContent(prompt)}
                          className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.08)] bg-[#14121C] px-3 py-1.5 text-left text-[11px] text-[#B8B1C7] transition hover:border-[rgba(167,139,250,0.3)] hover:text-[#F5F3FA]"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional Content Note */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="express-content-warning"
                      className="text-xs font-medium text-[#C8C1D6]"
                    >
                      Optional content note
                    </label>
                    <span className="text-[11px] text-[#7F788E]">
                      {contentWarning.length} / 120
                    </span>
                  </div>
                  <input
                    id="express-content-warning"
                    type="text"
                    value={contentWarning}
                    onChange={(e) => setContentWarning(e.target.value.slice(0, 120))}
                    placeholder="e.g., grief, family conflict, burnout (covers post until opened)"
                    className="mt-2 h-11 w-full rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3.5 text-sm text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
                  />
                </div>

                {/* Privacy & Guidelines Acknowledgement */}
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[rgba(255,255,255,0.08)] bg-[#14121C] p-3.5">
                  <input
                    type="checkbox"
                    checked={privacyConfirmed}
                    onChange={(e) => setPrivacyConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#8B5CF6]"
                  />
                  <span className="text-xs leading-relaxed text-[#B8B1C7]">
                    I removed real names, phone numbers, emails, and handles. I understand Express posts are checked by automated safety moderation and that no online platform can guarantee absolute anonymity.
                  </span>
                </label>
              </>
            ) : (
              /* Preview Card */
              <div className="space-y-4">
                <p className="text-xs text-[#9F98AF]">
                  This is how your post will appear in the Express feed.
                </p>
                <article className="rounded-[22px] border border-[rgba(167,139,250,0.22)] bg-[#14121C] p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${avatarGradient} text-xs font-semibold text-white ring-1 ring-white/10`}
                      >
                        {monogram}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#F5F3FA]">
                          {publicIdentityLabel}
                        </p>
                        <p className="text-[11px] text-[#8E869E]">
                          <span className="font-mono">{authorUnsaidId}</span> ·{' '}
                          {isEditing ? 'Edited just now' : 'Just now'}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-2 rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#1C1826] px-2.5 py-1 text-[11px] font-medium text-[#DDD6FE]">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: activeCategoryMeta.dotColor }}
                      />
                      {activeCategoryMeta.shortLabel}
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] font-medium text-[#A78BFA]">
                    {activeSupportMeta.shortLabel}
                  </p>

                  {contentWarning.trim() ? (
                    <div className="mt-3 rounded-xl border border-[rgba(255,255,255,0.08)] bg-[#0E0C14] p-3 text-xs text-[#C8C1D6]">
                      <span className="font-medium text-[#F5F3FA]">
                        Content note:
                      </span>{' '}
                      {contentWarning.trim()}
                    </div>
                  ) : null}

                  <p className="mt-4 whitespace-pre-wrap text-[15px] leading-[1.7] text-[#E9E4F4]">
                    {content.trim() || 'Start writing in Compose to preview your post here.'}
                  </p>

                  <div className="mt-5 flex items-center justify-between border-t border-[rgba(255,255,255,0.06)] pt-3.5 text-xs text-[#8E869E]">
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="h-3.5 w-3.5" />
                      {isEditing && editingPost ? editingPost.replyCount : 0}{' '}
                      supportive replies
                    </span>
                    <span>Preview only · not published yet</span>
                  </div>
                </article>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2.5 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] p-3.5 text-xs leading-relaxed text-[#FCA5A5]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.07)] bg-[#0D0B12] px-5 py-4 sm:px-6">
            <div className="inline-flex items-center gap-1.5 text-[11px] text-[#8E869E]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A78BFA]" />
              Server-side safety check runs before publishing
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.1)] bg-transparent px-4 py-2.5 text-xs font-medium text-[#B8B1C7] transition hover:text-[#F5F3FA] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canProceedToSubmit || !isSignedIn || !isEmailVerified}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-medium text-white shadow-[0_6px_22px_rgba(124,58,237,0.35)] transition hover:bg-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#A78BFA] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isSubmitting ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Checking safety...
                  </>
                ) : isEditing ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Save changes
                  </>
                ) : (
                  <>
                    <Feather className="h-3.5 w-3.5" />
                    Publish post
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

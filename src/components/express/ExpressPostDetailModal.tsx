import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Flag,
  LifeBuoy,
  MessageCircle,
  Pencil,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
  getCategoryMeta,
} from '../../utils/expressCategories';
import { detectCrisisSignals } from '../../utils/crisisSupport';
import {
  EXPRESS_REPORT_REASONS,
  getSupportPreferenceMeta,
  type ExpressPost,
  type ExpressReply,
  type ExpressReportReason,
} from '../../types/express';
import {
  createExpressReply,
  deleteExpressReply,
  reportExpressContent,
  subscribeToExpressReplies,
} from '../../services/expressService';

interface ExpressPostDetailModalProps {
  post: ExpressPost | null;
  onClose: () => void;
  currentUnsaidId: string;
  currentDisplayName: string;
  isOwnPost: boolean;
  isAdmin: boolean;
  ownReplyIds: Set<string>;
  blockedAuthorIds: Set<string>;
  isSignedIn: boolean;
  isEmailVerified: boolean;
  onRequestSignIn: () => void;
  onOpenCrisisSupport: () => void;
  onEditPost: (post: ExpressPost) => void;
  onDeletePost: (postId: string) => Promise<void>;
  onBlockAuthor: (authorUnsaidId: string, reason?: string) => Promise<void>;
  onReplyCountDelta: (postId: string, delta: number) => void;
  onConnectWithAuthor?: (authorUnsaidId: string) => void;
}

const REPLY_STARTERS: Record<ExpressPost['supportPreference'], string[]> = {
  listen_only: [
    'Thank you for sharing this so honestly. I am here listening.',
    'That sounds really heavy to carry. You are not alone in it.',
  ],
  open_to_advice: [
    'One gentle thought that helped me was taking it one small step at a time.',
    'Have you had space to notice what feels kindest to you right now?',
  ],
  celebrate: [
    'I am genuinely glad you got to experience this moment.',
    'Small wins matter so much—thank you for sharing this relief.',
  ],
};

export const ExpressPostDetailModal: React.FC<ExpressPostDetailModalProps> = ({
  post,
  onClose,
  currentUnsaidId,
  currentDisplayName,
  isOwnPost,
  isAdmin,
  ownReplyIds,
  blockedAuthorIds,
  isSignedIn,
  isEmailVerified,
  onRequestSignIn,
  onOpenCrisisSupport,
  onEditPost,
  onDeletePost,
  onBlockAuthor,
  onReplyCountDelta,
  onConnectWithAuthor,
}) => {
  const [replies, setReplies] = useState<ExpressReply[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [repliesError, setRepliesError] = useState<string | null>(null);
  const [revealedWarning, setRevealedWarning] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replyNotice, setReplyNotice] = useState<string | null>(null);
  const [replyCrisisFlag, setReplyCrisisFlag] = useState(false);

  const [confirmDeletePost, setConfirmDeletePost] = useState(false);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [confirmBlockId, setConfirmBlockId] = useState<string | null>(null);
  const [isBlocking, setIsBlocking] = useState(false);
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(
    null
  );
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<{
    type: 'post' | 'reply';
    targetId: string;
    targetUnsaidId: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState<ExpressReportReason>('harassment');
  const [reportDetails, setReportDetails] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!post) return;
    setRevealedWarning(!post.contentWarning.trim());
    setReplyText('');
    setReplyError(null);
    setReplyNotice(null);
    setReplyCrisisFlag(false);
    setConfirmDeletePost(false);
    setConfirmBlockId(null);
    setConfirmDeleteReplyId(null);
    setReportTarget(null);
    setReportFeedback(null);
    setReportDetails('');
    setRepliesLoading(true);
    setRepliesError(null);

    const unsub = subscribeToExpressReplies(
      post.postId,
      (items) => {
        setReplies(items);
        setRepliesLoading(false);
      },
      (err) => {
        setRepliesError(err.message || 'Could not load supportive replies right now.');
        setRepliesLoading(false);
      }
    );
    return () => unsub();
  }, [post?.postId]);

  useEffect(() => {
    if (!post) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeletingPost && !isSendingReply) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [post, isDeletingPost, isSendingReply, onClose]);

  const visibleReplies = useMemo(
    () => replies.filter((r) => !blockedAuthorIds.has(r.authorUnsaidId)),
    [replies, blockedAuthorIds]
  );

  const hiddenBlockedCount = replies.length - visibleReplies.length;

  const postHasCrisis = useMemo(
    () => (post ? detectCrisisSignals(`${post.content}\n${post.contentWarning}`) : false),
    [post]
  );
  const replyHasCrisis = useMemo(
    () => replyCrisisFlag || detectCrisisSignals(replyText),
    [replyCrisisFlag, replyText]
  );

  if (!post) return null;

  const catMeta = getCategoryMeta(post.category);
  const supportMeta = getSupportPreferenceMeta(post.supportPreference);
  const postAvatar = getAnonymousAvatarGradient(post.authorUnsaidId);
  const postIdentity = post.authorDisplayName.trim() || post.authorUnsaidId;
  const postMonogram = post.authorDisplayName.trim()
    ? post.authorDisplayName.trim().slice(0, 2).toUpperCase()
    : post.authorUnsaidId.slice(4, 6);

  const canDeletePost = isOwnPost || isAdmin;
  const canBlockPostAuthor =
    isSignedIn && !isOwnPost && post.authorUnsaidId !== currentUnsaidId;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    setReplyError(null);
    setReplyNotice(null);

    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    if (!isEmailVerified) {
      setReplyError('Please verify your email address before replying.');
      return;
    }
    const clean = replyText.trim();
    if (clean.length < 2) {
      setReplyError('Please write a gentle reply before sending.');
      return;
    }

    setIsSendingReply(true);
    try {
      const result = await createExpressReply({
        postId: post.postId,
        postExcerpt: post.content,
        content: clean,
        authorDisplayName: currentDisplayName,
      });
      setReplyText('');
      if (result.crisisDetected) {
        setReplyCrisisFlag(true);
      }
      setReplyNotice('Your supportive reply has been shared.');
      onReplyCountDelta(post.postId, 1);
    } catch (err) {
      const errWithCrisis = err as { crisisDetected?: boolean };
      if (errWithCrisis?.crisisDetected) {
        setReplyCrisisFlag(true);
      }
      setReplyError(
        err instanceof Error
          ? err.message
          : 'Could not send your reply right now. Please try again.'
      );
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleDeletePost = async () => {
    setIsDeletingPost(true);
    setReplyError(null);
    try {
      await onDeletePost(post.postId);
      onClose();
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Could not delete this post.'
      );
      setIsDeletingPost(false);
    }
  };

  const handleDeleteReply = async (reply: ExpressReply) => {
    const isOwnReply =
      ownReplyIds.has(reply.replyId) ||
      reply.authorUnsaidId === currentUnsaidId;
    setDeletingReplyId(reply.replyId);
    setReplyError(null);
    try {
      await deleteExpressReply({
        postId: post.postId,
        replyId: reply.replyId,
        isOwnReply: ownReplyIds.has(reply.replyId),
      });
      setConfirmDeleteReplyId(null);
      if (isOwnReply || isOwnPost || isAdmin) {
        onReplyCountDelta(post.postId, -1);
      }
      setReplyNotice('Reply removed.');
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Could not delete this reply.'
      );
    } finally {
      setDeletingReplyId(null);
    }
  };

  const handleConfirmBlock = async () => {
    if (!confirmBlockId) return;
    setIsBlocking(true);
    setReplyError(null);
    try {
      await onBlockAuthor(confirmBlockId, 'Blocked from Express');
      const blockedPostAuthor = confirmBlockId === post.authorUnsaidId;
      setConfirmBlockId(null);
      if (blockedPostAuthor) {
        onClose();
      } else {
        setReplyNotice('Author hidden from your Express feed and replies.');
      }
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Could not block this author.'
      );
    } finally {
      setIsBlocking(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (!isSignedIn) {
      onRequestSignIn();
      return;
    }
    setIsSubmittingReport(true);
    setReplyError(null);
    try {
      await reportExpressContent({
        targetType: reportTarget.type,
        targetId: reportTarget.targetId,
        postId: post.postId,
        targetUnsaidId: reportTarget.targetUnsaidId,
        reason: reportReason,
        details: reportDetails,
      });
      setReportTarget(null);
      setReportDetails('');
      setReportFeedback(
        'Report submitted privately for safety review. Thank you for helping keep Unsaid caring.'
      );
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Could not submit your report.'
      );
    } finally {
      setIsSubmittingReport(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#06050A]/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeletingPost) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="express-detail-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[rgba(255,255,255,0.1)] bg-[#100E16] shadow-[0_32px_90px_rgba(0,0,0,0.75)] sm:rounded-[26px]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.07)] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${postAvatar} text-xs font-semibold text-white ring-1 ring-white/10`}
            >
              {postMonogram}
            </div>
            <div className="min-w-0">
              <p
                id="express-detail-title"
                className="truncate text-sm font-medium text-[#F5F3FA]"
              >
                {postIdentity}
              </p>
              <p className="truncate text-[11px] text-[#8E869E]">
                <span className="font-mono text-[#B8A8E8]">
                  {post.authorUnsaidId}
                </span>{' '}
                · {formatRelativeTimeCompact(post.createdAt)}
                {post.isEdited ? ' · Edited' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close post details"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.03)] text-[#B8B1C7] transition hover:border-[rgba(255,255,255,0.2)] hover:text-[#F5F3FA] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Category & Support Preference */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#1A1624] px-2.5 py-1 text-[11px] font-medium text-[#EDE9FE]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: catMeta.dotColor }}
              />
              {catMeta.label}
            </span>
            <span className="text-xs text-[#A78BFA]">
              {supportMeta.shortLabel}
            </span>
          </div>

          {/* Post Crisis Guidance */}
          {postHasCrisis && (
            <div className="flex items-start gap-3 rounded-2xl border border-[rgba(167,139,250,0.35)] bg-[rgba(109,40,217,0.14)] p-4">
              <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-[#C4B5FD]" />
              <div className="text-xs leading-relaxed text-[#E2DCF0]">
                <p className="font-medium text-[#F5F3FA]">
                  Support is available right now
                </p>
                <p className="mt-1">
                  If this post resonates with intense distress, free human support is available 24/7 (India: 14416 / 112 · US &amp; Canada: 988 · UK: 116 123).
                </p>
                <button
                  type="button"
                  onClick={onOpenCrisisSupport}
                  className="mt-2 cursor-pointer text-xs font-medium text-[#C4B5FD] underline underline-offset-4 hover:text-white"
                >
                  View all helplines
                </button>
              </div>
            </div>
          )}

          {/* Post Content (with Content Warning gate) */}
          {post.contentWarning.trim() && !revealedWarning ? (
            <div className="rounded-2xl border border-[rgba(245,158,11,0.28)] bg-[rgba(245,158,11,0.06)] p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                <div>
                  <p className="text-sm font-medium text-[#FDE68A]">
                    Content note: {post.contentWarning}
                  </p>
                  <p className="mt-1 text-xs text-[#D6CEB8]">
                    The author added a note so you can read when ready.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRevealedWarning(true)}
                    className="mt-3 cursor-pointer rounded-xl border border-[rgba(255,255,255,0.14)] bg-[#1A1624] px-3.5 py-2 text-xs font-medium text-[#F5F3FA] transition hover:bg-[#241E32]"
                  >
                    Read post
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap text-[15px] leading-[1.78] text-[#EDE9F7]">
              {post.content}
            </p>
          )}

          {/* Post Actions (Edit / Delete / Report / Block) */}
          <div className="flex flex-wrap items-center gap-2 border-y border-[rgba(255,255,255,0.06)] py-3">
            {isOwnPost && (
              <button
                type="button"
                onClick={() => onEditPost(post)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#16131E] px-3 py-1.5 text-xs font-medium text-[#D8D2E5] transition hover:border-[rgba(167,139,250,0.35)] hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
            {canDeletePost && !confirmDeletePost && (
              <button
                type="button"
                onClick={() => setConfirmDeletePost(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#16131E] px-3 py-1.5 text-xs font-medium text-[#FCA5A5] transition hover:border-[rgba(248,113,113,0.35)] hover:bg-[rgba(239,68,68,0.1)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
            {confirmDeletePost && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] px-3 py-1.5 text-xs text-[#FECACA]">
                <span>Delete this post and its replies?</span>
                <button
                  type="button"
                  disabled={isDeletingPost}
                  onClick={handleDeletePost}
                  className="cursor-pointer rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#EF4444] disabled:opacity-50"
                >
                  {isDeletingPost ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  disabled={isDeletingPost}
                  onClick={() => setConfirmDeletePost(false)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] text-[#E5E0F0] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
            {!isOwnPost && isSignedIn && (
              <button
                type="button"
                onClick={() => {
                  setReportTarget({
                    type: 'post',
                    targetId: post.postId,
                    targetUnsaidId: post.authorUnsaidId,
                  });
                  setReportReason('harassment');
                  setReportFeedback(null);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#16131E] px-3 py-1.5 text-xs font-medium text-[#B8B1C7] transition hover:border-[rgba(255,255,255,0.2)] hover:text-[#F5F3FA]"
              >
                <Flag className="h-3.5 w-3.5" />
                Report
              </button>
            )}
            {canBlockPostAuthor && onConnectWithAuthor && (
              <button
                type="button"
                onClick={() => {
                  const targetId = post.authorUnsaidId;
                  onClose();
                  onConnectWithAuthor(targetId);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(196,181,253,0.22)] bg-[rgba(139,92,246,0.12)] px-3 py-1.5 text-xs font-medium text-[#DDD6FE] transition hover:border-[rgba(196,181,253,0.38)] hover:text-white"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Find in Connect
              </button>
            )}
            {canBlockPostAuthor && (
              <button
                type="button"
                onClick={() => setConfirmBlockId(post.authorUnsaidId)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.09)] bg-[#16131E] px-3 py-1.5 text-xs font-medium text-[#B8B1C7] transition hover:border-[rgba(248,113,113,0.3)] hover:text-[#FCA5A5]"
              >
                <Ban className="h-3.5 w-3.5" />
                Block ID
              </button>
            )}
          </div>

          {/* Inline Block Confirmation */}
          {confirmBlockId && (
            <div className="rounded-2xl border border-[rgba(248,113,113,0.28)] bg-[rgba(239,68,68,0.08)] p-4 text-xs text-[#FECACA]">
              <p className="font-medium text-white">
                Block <span className="font-mono">{confirmBlockId}</span>?
              </p>
              <p className="mt-1 text-[#E5C5C5]">
                Posts and replies from this Unsaid ID will be hidden from your view. You can unblock anytime from Express.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isBlocking}
                  onClick={handleConfirmBlock}
                  className="cursor-pointer rounded-xl bg-[#DC2626] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#EF4444] disabled:opacity-50"
                >
                  {isBlocking ? 'Blocking...' : 'Block author'}
                </button>
                <button
                  type="button"
                  disabled={isBlocking}
                  onClick={() => setConfirmBlockId(null)}
                  className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.12)] px-3.5 py-1.5 text-xs text-[#E5E0F0]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Inline Report Drawer */}
          {reportTarget && (
            <form
              onSubmit={handleSubmitReport}
              className="space-y-3 rounded-2xl border border-[rgba(167,139,250,0.28)] bg-[#14111E] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#F5F3FA]">
                  Report {reportTarget.type} from{' '}
                  <span className="font-mono text-[#C4B5FD]">
                    {reportTarget.targetUnsaidId}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="cursor-pointer text-xs text-[#9F98AF] hover:text-white"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {EXPRESS_REPORT_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReportReason(r.id)}
                    className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                      reportReason === r.id
                        ? 'border-[rgba(167,139,250,0.5)] bg-[rgba(139,92,246,0.16)] text-[#F5F3FA]'
                        : 'border-[rgba(255,255,255,0.08)] bg-[#0E0C14] text-[#9F98AF] hover:text-[#E5E0F0]'
                    }`}
                  >
                    <p className="text-xs font-medium">{r.label}</p>
                    <p className="mt-0.5 text-[10px] leading-snug text-[#8E869E]">
                      {r.description}
                    </p>
                  </button>
                ))}
              </div>
              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value.slice(0, 500))}
                rows={2}
                placeholder="Optional context for safety review (do not include your personal info)"
                className="w-full rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3 py-2 text-xs text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.4)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSubmittingReport}
                className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white hover:bg-[#8B5CF6] disabled:opacity-50"
              >
                {isSubmittingReport ? 'Submitting...' : 'Submit private report'}
              </button>
            </form>
          )}

          {reportFeedback && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-[rgba(167,139,250,0.28)] bg-[rgba(139,92,246,0.1)] p-3 text-xs text-[#DDD6FE]"
            >
              <Check className="h-4 w-4 shrink-0 text-[#A78BFA]" />
              {reportFeedback}
            </div>
          )}

          {/* Supportive Replies Section */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-sm font-medium text-[#F5F3FA]">
                <MessageCircle className="h-4 w-4 text-[#A78BFA]" />
                Supportive replies ({visibleReplies.length})
              </h3>
              {hiddenBlockedCount > 0 && (
                <span className="text-[11px] text-[#8E869E]">
                  {hiddenBlockedCount} hidden by block list
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-[#9F98AF]">
              {supportMeta.replyGuidance}
            </p>

            {repliesLoading ? (
              <div className="mt-4 space-y-2.5">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-20 animate-pulse rounded-2xl border border-[rgba(255,255,255,0.06)] bg-[#14121C]"
                  />
                ))}
              </div>
            ) : repliesError ? (
              <div className="mt-4 rounded-2xl border border-[rgba(248,113,113,0.25)] bg-[rgba(239,68,68,0.08)] p-4 text-xs text-[#FCA5A5]">
                {repliesError}
              </div>
            ) : visibleReplies.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-[rgba(255,255,255,0.1)] bg-[#12101A] p-6 text-center">
                <p className="text-sm text-[#D8D0E8]">
                  No replies yet.
                </p>
                <p className="mt-1 text-xs text-[#8E869E]">
                  Be the first to leave a calm, respectful note.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {visibleReplies.map((reply) => {
                  const isOwnReply = ownReplyIds.has(reply.replyId);
                  const canRemoveReply = isOwnReply || isOwnPost || isAdmin;
                  const replyIdentity =
                    reply.authorDisplayName.trim() || reply.authorUnsaidId;
                  const replyAvatar = getAnonymousAvatarGradient(
                    reply.authorUnsaidId
                  );
                  const replyMonogram = reply.authorDisplayName.trim()
                    ? reply.authorDisplayName.trim().slice(0, 2).toUpperCase()
                    : reply.authorUnsaidId.slice(4, 6);

                  return (
                    <div
                      key={reply.replyId}
                      className="rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#14121C] p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${replyAvatar} text-[10px] font-semibold text-white`}
                          >
                            {replyMonogram}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#F5F3FA]">
                              {replyIdentity}
                              {isOwnReply && (
                                <span className="ml-1.5 text-[10px] font-normal text-[#A78BFA]">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-[#8E869E]">
                              <span className="font-mono">
                                {reply.authorUnsaidId}
                              </span>{' '}
                              · {formatRelativeTimeCompact(reply.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {isSignedIn && !isOwnReply && (
                            <button
                              type="button"
                              aria-label="Report reply"
                              onClick={() => {
                                setReportTarget({
                                  type: 'reply',
                                  targetId: reply.replyId,
                                  targetUnsaidId: reply.authorUnsaidId,
                                });
                                setReportReason('harassment');
                                setReportFeedback(null);
                              }}
                              className="cursor-pointer rounded-lg p-1.5 text-[#8E869E] transition hover:bg-[rgba(255,255,255,0.06)] hover:text-[#F5F3FA]"
                            >
                              <Flag className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {isSignedIn &&
                            !isOwnReply &&
                            reply.authorUnsaidId !== currentUnsaidId && (
                              <button
                                type="button"
                                aria-label="Block reply author"
                                onClick={() =>
                                  setConfirmBlockId(reply.authorUnsaidId)
                                }
                                className="cursor-pointer rounded-lg p-1.5 text-[#8E869E] transition hover:bg-[rgba(239,68,68,0.1)] hover:text-[#FCA5A5]"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                          {canRemoveReply &&
                            confirmDeleteReplyId !== reply.replyId && (
                              <button
                                type="button"
                                aria-label="Delete reply"
                                onClick={() =>
                                  setConfirmDeleteReplyId(reply.replyId)
                                }
                                className="cursor-pointer rounded-lg p-1.5 text-[#8E869E] transition hover:bg-[rgba(239,68,68,0.1)] hover:text-[#FCA5A5]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                        </div>
                      </div>

                      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-[#E4DFEF]">
                        {reply.content}
                      </p>

                      {confirmDeleteReplyId === reply.replyId && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[rgba(248,113,113,0.28)] bg-[rgba(239,68,68,0.08)] px-3 py-2 text-xs text-[#FECACA]">
                          <span>Delete this reply?</span>
                          <button
                            type="button"
                            disabled={deletingReplyId === reply.replyId}
                            onClick={() => handleDeleteReply(reply)}
                            className="cursor-pointer rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#EF4444] disabled:opacity-50"
                          >
                            {deletingReplyId === reply.replyId
                              ? 'Deleting...'
                              : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingReplyId === reply.replyId}
                            onClick={() => setConfirmDeleteReplyId(null)}
                            className="cursor-pointer px-2 py-1 text-[11px] text-[#E5E0F0]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Reply Composer Footer */}
        <form
          onSubmit={handleSendReply}
          className="space-y-2.5 border-t border-[rgba(255,255,255,0.07)] bg-[#0C0A11] px-5 py-4 sm:px-6"
        >
          {replyHasCrisis && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[rgba(167,139,250,0.35)] bg-[rgba(109,40,217,0.16)] px-3 py-2 text-[11px] text-[#E2DCF0]">
              <span>
                Free crisis support is available 24/7 if you or someone else needs immediate care.
              </span>
              <button
                type="button"
                onClick={onOpenCrisisSupport}
                className="shrink-0 cursor-pointer font-medium text-[#C4B5FD] underline"
              >
                Helplines
              </button>
            </div>
          )}

          {replyError && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-start gap-2 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-xs text-[#FCA5A5]"
            >
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{replyError}</span>
            </div>
          )}

          {replyNotice && !replyError && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-[rgba(167,139,250,0.28)] bg-[rgba(139,92,246,0.1)] px-3 py-2 text-xs text-[#DDD6FE]"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
              <span>{replyNotice}</span>
            </div>
          )}

          {replyText.length === 0 && (
            <div className="flex flex-wrap gap-1.5">
              {REPLY_STARTERS[post.supportPreference].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setReplyText(starter)}
                  className="cursor-pointer rounded-lg border border-[rgba(255,255,255,0.08)] bg-[#14121C] px-2.5 py-1 text-[11px] text-[#B8B1C7] transition hover:border-[rgba(167,139,250,0.35)] hover:text-[#F5F3FA]"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2.5">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value.slice(0, 800))}
              rows={2}
              placeholder={
                isSignedIn
                  ? 'Write a warm, respectful reply (no real names or contact info)...'
                  : 'Sign in to leave a supportive reply...'
              }
              className="min-h-[48px] flex-1 resize-none rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#13101B] px-3.5 py-2.5 text-sm text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/20"
            />
            <button
              type="submit"
              disabled={isSendingReply || (isSignedIn && replyText.trim().length < 2)}
              className="inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-[#7C3AED] px-4 text-xs font-medium text-white transition hover:bg-[#8B5CF6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSendingReply ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {isSignedIn ? 'Reply' : 'Sign in'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#7F788E]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-[#A78BFA]" />
              Moderated before posting
            </span>
            <span className="tabular-nums">{replyText.length} / 800</span>
          </div>
        </form>
      </div>
    </div>
  );
};

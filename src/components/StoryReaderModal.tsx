import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Eye,
  Flag,
  Heart,
  MessageCircleHeart,
  Send,
  ShieldAlert,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { Story, SupportiveMessage } from '../types/garden';
import {
  deleteOwnStory,
  deleteStoryAsAdmin,
  leaveSupportiveMessage,
  reportStoryContent,
  sendWarmthReaction,
  subscribeToStoryMessages,
} from '../services/gardenService';
import { soundscape } from '../utils/soundscape';
import {
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
  getCategoryMeta,
  getStoryDisplayCategory,
} from '../utils/expressCategories';

interface StoryReaderModalProps {
  story: Story | null;
  isAdmin?: boolean;
  isAuthor?: boolean;
  onClose: () => void;
  onReadAnother: () => void;
  onLocalStoryWarmthIncrement: (storyId: string) => void;
  onStoryDeleted?: (storyId: string) => void;
  canSaveMemories?: boolean;
  savedSourceIds?: Set<string>;
  onSaveStoryToMemory?: (story: Story) => Promise<void>;
  onSaveMessageToMemory?: (
    msg: SupportiveMessage,
    story: Story
  ) => Promise<void>;
  onRequestUnlockMemories?: () => void;
}

const SUPPORTIVE_STARTERS = [
  'Thank you for trusting this space with that. ',
  'You are not alone in feeling this way. ',
  'Sending you calm strength as you move through this. ',
];

export const StoryReaderModal: React.FC<StoryReaderModalProps> = ({
  story,
  isAdmin = false,
  isAuthor = false,
  onClose,
  onReadAnother,
  onLocalStoryWarmthIncrement,
  onStoryDeleted,
  canSaveMemories = false,
  savedSourceIds,
  onSaveStoryToMemory,
  onSaveMessageToMemory,
  onRequestUnlockMemories,
}) => {
  const [warmthSent, setWarmthSent] = useState(false);
  const [showMessageComposer, setShowMessageComposer] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [messageSuccess, setMessageSuccess] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportiveMessage[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [isWarningRevealed, setIsWarningRevealed] = useState(false);
  const [showReportPanel, setShowReportPanel] = useState(false);
  const [reportReason, setReportReason] = useState<
    'self-harm' | 'harassment' | 'spam' | 'pii' | 'other'
  >('other');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeletingStory, setIsDeletingStory] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const replyInputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeStoryId = story?.storyId ?? null;
  const activeContentWarning = story?.contentWarning ?? '';

  useEffect(() => {
    if (!activeStoryId) return;
    setWarmthSent(false);
    setShowMessageComposer(false);
    setMessageText('');
    setMessageSuccess(false);
    setMessageError(null);
    setIsWarningRevealed(!activeContentWarning);
    setShowReportPanel(false);
    setReportSubmitted(false);
    setReportDetails('');
    setShowDeleteConfirm(false);
    setIsDeletingStory(false);
    setDeleteError(null);

    const unsubscribe = subscribeToStoryMessages(activeStoryId, (loaded) => {
      setMessages(loaded);
    });
    return () => unsubscribe();
  }, [activeStoryId, activeContentWarning]);

  useEffect(() => {
    if (!activeStoryId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeletingStory) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeStoryId, isDeletingStory, onClose]);

  useEffect(() => {
    if (showMessageComposer) {
      window.setTimeout(() => replyInputRef.current?.focus(), 60);
    }
  }, [showMessageComposer]);

  if (!story) return null;

  const displayCategory = getStoryDisplayCategory(story);
  const catMeta = getCategoryMeta(displayCategory);
  const avatarGradient = getAnonymousAvatarGradient(story.storyId);
  const monogram = `U${story.storyId.slice(-2).toUpperCase()}`;
  const canRemoveStory = isAuthor || isAdmin;

  const handleSendWarmth = async () => {
    if (warmthSent) return;
    setWarmthSent(true);
    onLocalStoryWarmthIncrement(story.storyId);
    soundscape.playHoverChime();
    try {
      await sendWarmthReaction(story, 'warmth');
    } catch {
      // Optimistic state stays visible
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageText.trim().length < 2 || isSendingMessage) return;
    setIsSendingMessage(true);
    setMessageError(null);
    setMessageSuccess(false);
    try {
      const created = await leaveSupportiveMessage(story, messageText);
      setMessages((prev) =>
        prev.some((m) => m.messageId === created.messageId)
          ? prev
          : [created, ...prev]
      );
      setMessageText('');
      setMessageSuccess(true);
      soundscape.playHoverChime();
      window.setTimeout(() => setMessageSuccess(false), 3200);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'This message could not be sent. Please share only kind, supportive words.';
      setMessageError(msg);
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await reportStoryContent(story.storyId, reportReason, reportDetails);
    } catch {
      // Acknowledge report locally
    }
    setReportSubmitted(true);
  };

  const handleDeleteStory = async () => {
    if (!canRemoveStory || isDeletingStory) return;
    setIsDeletingStory(true);
    setDeleteError(null);
    try {
      if (isAuthor) {
        await deleteOwnStory(story.storyId);
      } else {
        await deleteStoryAsAdmin(story.storyId);
      }
      onStoryDeleted?.(story.storyId);
      onClose();
    } catch (err) {
      let friendly = isAuthor
        ? 'Could not remove your post right now. Please try again.'
        : 'Could not delete this post. Please verify your admin sign-in.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          friendly = parsed.error || friendly;
        } catch {
          friendly = err.message;
        }
      }
      setDeleteError(friendly);
      setIsDeletingStory(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-reader-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeletingStory) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 unsaid-modal-backdrop"
    >
      <motion.div
        key={story.storyId}
        initial={{ opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-2xl unsaid-modal-surface rounded-2xl sm:rounded-3xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-[rgba(196,181,253,0.10)]">
          <div className="flex items-center gap-2 text-xs text-[#958CB0] min-w-0">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: catMeta.dotColor }}
              aria-hidden="true"
            />
            <span className={`font-medium truncate ${catMeta.textAccent}`}>
              {catMeta.shortLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 tabular-nums">
              {formatRelativeTimeCompact(story.createdAt)}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={async () => {
                if (!canSaveMemories) {
                  onRequestUnlockMemories?.();
                  return;
                }
                if (!onSaveStoryToMemory || savingId === story.storyId) return;
                setSavingId(story.storyId);
                try {
                  await onSaveStoryToMemory(story);
                } finally {
                  setSavingId(null);
                }
              }}
              aria-label={
                savedSourceIds?.has(story.storyId)
                  ? 'Saved in memories'
                  : 'Save post to memories'
              }
              className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                savedSourceIds?.has(story.storyId)
                  ? 'bg-[rgba(139,92,246,0.16)] text-[#EDE9FE] font-medium'
                  : 'text-[#958CB0] hover:text-[#EDE9FE] hover:bg-white/[0.06]'
              }`}
            >
              {savedSourceIds?.has(story.storyId) ? (
                <BookmarkCheck className="w-3.5 h-3.5 text-[#C4B5FD]" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {savedSourceIds?.has(story.storyId) ? 'Saved' : 'Save'}
              </span>
            </button>

            {canRemoveStory && (
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm((prev) => !prev);
                  setDeleteError(null);
                }}
                className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  showDeleteConfirm
                    ? 'bg-[rgba(253,164,175,0.22)] text-[#FFE4E6]'
                    : 'text-[#FDA4AF] hover:bg-[rgba(253,164,175,0.10)]'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {isAuthor ? 'Remove' : 'Delete'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowReportPanel((prev) => !prev)}
              aria-label="Report post"
              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg text-xs text-[#958CB0] hover:text-[#FDA4AF] hover:bg-[rgba(253,164,175,0.08)] transition-colors cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Report</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close post"
              className="w-10 h-10 -mr-1 rounded-xl text-[#958CB0] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation */}
        {canRemoveStory && showDeleteConfirm && (
          <div className="shrink-0 px-5 sm:px-6 py-4 bg-[rgba(253,164,175,0.08)] border-b border-[rgba(253,164,175,0.18)] space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#FDA4AF] shrink-0 mt-0.5" />
              <div className="text-xs text-[#FECDD3] space-y-0.5">
                <p className="font-semibold text-[#FFE4E6]">
                  {isAuthor
                    ? 'Remove your anonymous post?'
                    : 'Admin moderation: permanently delete this post?'}
                </p>
                <p className="text-[#FECDD3]/80 leading-relaxed">
                  This permanently removes the post and its replies. This action cannot be undone.
                </p>
              </div>
            </div>
            {deleteError && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-black/30 border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeletingStory}
                className="unsaid-btn-secondary h-9 px-3.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteStory}
                disabled={isDeletingStory}
                className="h-9 px-4 rounded-xl bg-rose-600/90 hover:bg-rose-600 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {isDeletingStory
                    ? 'Removing...'
                    : isAuthor
                    ? 'Remove Post'
                    : 'Delete Permanently'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 px-5 sm:px-7 py-5 sm:py-6 overflow-y-auto unsaid-scroll space-y-6">
          {/* Author Row */}
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className={`w-11 h-11 rounded-xl bg-gradient-to-br ${avatarGradient} border border-[rgba(196,181,253,0.22)] flex items-center justify-center font-mono text-xs font-medium text-white shrink-0`}
            >
              {monogram}
            </div>
            <div className="min-w-0">
              <h2
                id="story-reader-heading"
                className="text-sm font-semibold text-[#F3F0FA] flex items-center gap-2 flex-wrap"
              >
                <span>Anonymous Voice</span>
                {isAuthor && (
                  <span className="text-[11px] font-normal text-[#C4B5FD]">
                    · Posted by you
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#8D84A5] tabular-nums mt-0.5">
                {messages.length === 0
                  ? 'No supportive replies yet'
                  : `${messages.length} supportive ${
                      messages.length === 1 ? 'reply' : 'replies'
                    }`}
              </p>
            </div>
          </div>

          {/* Story Body or Content Note Gate */}
          {story.contentWarning && !isWarningRevealed ? (
            <div className="p-5 rounded-2xl bg-[rgba(251,191,36,0.06)] border border-[rgba(251,191,36,0.2)] space-y-3">
              <p className="text-xs font-semibold text-amber-200">
                Content note: {story.contentWarning}
              </p>
              <p className="text-xs text-[#B1A8C5] leading-relaxed">
                The author added a note for sensitive themes. Reveal only when you feel ready.
              </p>
              <button
                type="button"
                onClick={() => setIsWarningRevealed(true)}
                className="unsaid-btn-secondary h-9 px-4 text-xs"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Read post</span>
              </button>
            </div>
          ) : (
            <p className="font-editorial text-2xl sm:text-[26px] text-[#F3F0FA] leading-[1.45] whitespace-pre-wrap break-words">
              “{story.content}”
            </p>
          )}

          {/* Report Drawer */}
          {showReportPanel && (
            <div className="p-4 rounded-2xl bg-[rgba(253,164,175,0.06)] border border-[rgba(253,164,175,0.18)] space-y-3">
              {reportSubmitted ? (
                <p className="text-xs text-[#DDD6FE] leading-relaxed">
                  Thank you for looking out for this community. Your report has been recorded.
                </p>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#FECDD3]">
                      Report harmful or inappropriate content
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowReportPanel(false)}
                      className="text-xs text-[#958CB0] hover:text-[#EDE9FE] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={reportReason}
                      onChange={(e) =>
                        setReportReason(
                          e.target.value as
                            | 'self-harm'
                            | 'harassment'
                            | 'spam'
                            | 'pii'
                            | 'other'
                        )
                      }
                      className="unsaid-input rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="self-harm">Self-harm or crisis concern</option>
                      <option value="harassment">Harassment or cruelty</option>
                      <option value="pii">Personal or private info</option>
                      <option value="spam">Spam or unrelated text</option>
                      <option value="other">Other concern</option>
                    </select>
                    <input
                      type="text"
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Optional note..."
                      maxLength={250}
                      className="unsaid-input rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Submit Report
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Supportive Reply Composer */}
          {showMessageComposer && (
            <form
              onSubmit={handlePostReply}
              className="p-4 rounded-2xl bg-white/[0.03] border border-[rgba(196,181,253,0.16)] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="supportive-reply-input"
                  className="text-xs font-medium text-[#EDE9FE]"
                >
                  Write a supportive reply
                </label>
                <span className="text-[11px] font-mono tabular-nums text-[#7D7594]">
                  {messageText.length} / 500
                </span>
              </div>

              {!messageText && (
                <div className="flex flex-wrap gap-1.5">
                  {SUPPORTIVE_STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => setMessageText(starter)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-[rgba(196,181,253,0.12)] text-[11px] text-[#B1A8C5] hover:text-[#EDE9FE] text-left transition-colors cursor-pointer"
                    >
                      {starter.trim()}…
                    </button>
                  ))}
                </div>
              )}

              <textarea
                ref={replyInputRef}
                id="supportive-reply-input"
                rows={3}
                maxLength={500}
                value={messageText}
                onChange={(e) => {
                  setMessageText(e.target.value);
                  if (messageError) setMessageError(null);
                }}
                placeholder="Remind them they are heard without judging or rushing them..."
                className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed resize-none"
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#7D7594]">
                  Always anonymous · Kindness moderated
                </span>
                <button
                  type="submit"
                  disabled={isSendingMessage || messageText.trim().length < 2}
                  className="unsaid-btn-primary h-9 px-4 text-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingMessage ? 'Sending...' : 'Send Reply'}</span>
                </button>
              </div>

              {messageError && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-xs text-[#FECDD3]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{messageError}</span>
                </div>
              )}
              {messageSuccess && (
                <p className="text-xs text-[#C4B5FD] flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Your supportive reply has been shared quietly.</span>
                </p>
              )}
            </form>
          )}

          {/* Supportive Replies List */}
          <div className="space-y-3 pt-2 border-t border-[rgba(196,181,253,0.08)]">
            <h3 className="text-xs font-medium text-[#958CB0]">
              {messages.length > 0
                ? `Supportive replies (${messages.length})`
                : 'Supportive replies'}
            </h3>

            {messages.length === 0 ? (
              <p className="text-xs text-[#7D7594] py-2">
                No replies yet. A few kind words can mean more than you know.
              </p>
            ) : (
              <div className="space-y-2.5">
                {messages.map((msg) => {
                  const isMsgSaved = savedSourceIds?.has(msg.messageId);
                  return (
                    <div
                      key={msg.messageId}
                      className="p-4 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.08)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-[#8D84A5]">
                          <span className="font-medium text-[#CFC6E4]">
                            Anonymous Member
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatRelativeTimeCompact(msg.createdAt)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!canSaveMemories) {
                              onRequestUnlockMemories?.();
                              return;
                            }
                            if (
                              !onSaveMessageToMemory ||
                              savingId === msg.messageId
                            ) {
                              return;
                            }
                            setSavingId(msg.messageId);
                            try {
                              await onSaveMessageToMemory(msg, story);
                            } finally {
                              setSavingId(null);
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                            isMsgSaved
                              ? 'text-[#C4B5FD] bg-[rgba(139,92,246,0.14)]'
                              : 'text-[#847B9C] hover:text-[#EDE9FE] hover:bg-white/[0.05]'
                          }`}
                        >
                          {isMsgSaved ? (
                            <BookmarkCheck className="w-3 h-3" />
                          ) : (
                            <Bookmark className="w-3 h-3" />
                          )}
                          <span>{isMsgSaved ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>
                      <p className="text-sm text-[#DDD6FE] leading-relaxed break-words">
                        {msg.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions — Quiet Warmth, Reply, Another, Back */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-[#100D18]/92 border-t border-[rgba(196,181,253,0.10)] grid grid-cols-2 md:flex md:flex-nowrap items-center gap-2">
          <button
            type="button"
            onClick={handleSendWarmth}
            disabled={warmthSent}
            aria-pressed={warmthSent}
            className={`h-10 px-3.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
              warmthSent
                ? 'bg-[rgba(253,164,175,0.12)] border-[rgba(253,164,175,0.28)] text-[#FECDD3] cursor-default'
                : 'bg-white/[0.03] hover:bg-[rgba(253,164,175,0.10)] border-[rgba(196,181,253,0.14)] text-[#DDD6FE] hover:text-[#FFE4E6] cursor-pointer'
            }`}
          >
            {warmthSent ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Warmth sent</span>
              </>
            ) : (
              <>
                <Heart className="w-3.5 h-3.5 text-[#FDA4AF] shrink-0" />
                <span>Send warmth</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowMessageComposer(true)}
            className="h-10 px-3.5 rounded-xl bg-[rgba(139,92,246,0.16)] hover:bg-[rgba(139,92,246,0.26)] border border-[rgba(196,181,253,0.26)] text-[#F3F0FA] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
            <span>Reply kindly</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundscape.playBloomChord();
              onReadAnother();
            }}
            className="unsaid-btn-secondary h-10 px-3.5 text-xs"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span>Another</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="unsaid-btn-secondary md:ml-auto h-10 px-3.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

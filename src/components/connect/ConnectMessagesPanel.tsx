import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Flag,
  LifeBuoy,
  Lock,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserMinus,
} from 'lucide-react';
import {
  getOtherMemberUnsaidId,
  isConversationUnread,
  type ConnectFriendship,
  type ConnectMessage,
  type ConnectProfile,
} from '../../types/connect';
import {
  deleteOwnConnectMessage,
  markConnectConversationRead,
  sendConnectMessage,
  subscribeToConnectMessages,
} from '../../services/connectService';
import {
  formatRelativeTimeCompact,
  getAnonymousAvatarGradient,
} from '../../utils/expressCategories';
import { detectCrisisSignals } from '../../utils/crisisSupport';

interface ConnectMessagesPanelProps {
  myUnsaidId: string;
  acceptedFriendships: ConnectFriendship[];
  profilesById: Record<string, ConnectProfile>;
  activePairId: string | null;
  onSelectPairId: (pairId: string | null) => void;
  onOpenCrisisSupport: () => void;
  onRequestReport: (target: {
    type: 'profile' | 'message';
    targetId: string;
    pairId: string;
    targetUnsaidId: string;
    label: string;
  }) => void;
  onBlockUser: (unsaidId: string) => Promise<void>;
  onRemoveFriend: (pairId: string) => Promise<void>;
}

export const ConnectMessagesPanel: React.FC<ConnectMessagesPanelProps> = ({
  myUnsaidId,
  acceptedFriendships,
  profilesById,
  activePairId,
  onSelectPairId,
  onOpenCrisisSupport,
  onRequestReport,
  onBlockUser,
  onRemoveFriend,
}) => {
  const [messages, setMessages] = useState<ConnectMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [crisisFlag, setCrisisFlag] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeFriendship = useMemo(
    () => acceptedFriendships.find((f) => f.pairId === activePairId) || null,
    [acceptedFriendships, activePairId]
  );

  useEffect(() => {
    if (!activeFriendship) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    setLoadError(null);
    setSendError(null);
    setCrisisFlag(false);
    setConfirmRemove(false);
    setConfirmBlock(false);

    if (isConversationUnread(activeFriendship, myUnsaidId)) {
      markConnectConversationRead(activeFriendship).catch(() => {});
    }

    const unsub = subscribeToConnectMessages(
      activeFriendship.pairId,
      (list) => {
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadError(err.message || 'Could not load messages.');
        setLoadingMessages(false);
      }
    );
    return () => unsub();
  }, [activeFriendship?.pairId, myUnsaidId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const showCrisis = crisisFlag || detectCrisisSignals(draft);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriendship || !draft.trim()) return;
    setSendError(null);
    setSending(true);
    try {
      const result = await sendConnectMessage({
        friendship: activeFriendship,
        content: draft.trim(),
      });
      setDraft('');
      if (result.crisisDetected) setCrisisFlag(true);
    } catch (err) {
      const errWithCrisis = err as { crisisDetected?: boolean };
      if (errWithCrisis?.crisisDetected) setCrisisFlag(true);
      setSendError(
        err instanceof Error ? err.message : 'Message could not be sent.'
      );
    } finally {
      setSending(false);
    }
  };

  if (acceptedFriendships.length === 0) {
    return (
      <div className="unsaid-card rounded-2xl px-6 py-14 text-center space-y-3">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(196,181,253,0.18)] bg-[rgba(139,92,246,0.12)] text-[#C4B5FD]">
          <Lock className="h-5 w-5" />
        </span>
        <h3 className="text-lg font-semibold text-[#F3F0FA]">
          Private chats unlock after mutual acceptance
        </h3>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-[#958CB0]">
          No stranger can send you direct messages here. Once you and another
          member both accept a friend request, your private conversation appears
          in this space.
        </p>
      </div>
    );
  }

  const otherId = activeFriendship
    ? getOtherMemberUnsaidId(activeFriendship, myUnsaidId)
    : '';
  const otherProfile = otherId ? profilesById[otherId] : undefined;
  const otherLabel = otherProfile?.displayName || otherId;
  const otherMonogram = otherProfile?.displayName
    ? otherProfile.displayName.slice(0, 2).toUpperCase()
    : otherId.slice(4, 6);
  const otherAvatar = getAnonymousAvatarGradient(otherId || 'unsaid');

  return (
    <div className="grid min-h-[520px] grid-cols-1 overflow-hidden rounded-2xl border border-[rgba(196,181,253,0.12)] bg-[#0F0C16] lg:grid-cols-[290px_1fr]">
      {/* Conversation List */}
      <aside
        className={`flex flex-col border-b border-[rgba(196,181,253,0.1)] lg:border-b-0 lg:border-r ${
          activeFriendship ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="border-b border-[rgba(196,181,253,0.08)] px-4 py-3.5">
          <p className="text-xs font-semibold text-[#F3F0FA]">
            Mutual friends ({acceptedFriendships.length})
          </p>
          <p className="mt-0.5 text-[11px] text-[#8E869E]">
            Only mutually accepted connections can message here.
          </p>
        </div>

        <div className="flex-1 divide-y divide-[rgba(255,255,255,0.05)] overflow-y-auto">
          {acceptedFriendships.map((f) => {
            const peerId = getOtherMemberUnsaidId(f, myUnsaidId);
            const peer = profilesById[peerId];
            const unread = isConversationUnread(f, myUnsaidId);
            const isSelected = activeFriendship?.pairId === f.pairId;
            const label = peer?.displayName || peerId;
            const mono = peer?.displayName
              ? peer.displayName.slice(0, 2).toUpperCase()
              : peerId.slice(4, 6);

            return (
              <button
                key={f.pairId}
                type="button"
                onClick={() => onSelectPairId(f.pairId)}
                className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition ${
                  isSelected
                    ? 'bg-[rgba(139,92,246,0.16)]'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${getAnonymousAvatarGradient(peerId)} text-[11px] font-semibold text-white ring-1 ring-white/10`}
                >
                  {mono}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#F3F0FA]">
                      {label}
                    </p>
                    {unread && (
                      <span
                        aria-label="Unread messages"
                        className="h-2 w-2 shrink-0 rounded-full bg-[#A78BFA]"
                      />
                    )}
                  </div>
                  <p className="truncate font-mono text-[10px] text-[#8E869E]">
                    {peerId}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-[#A8A0BA]">
                    {f.lastMessagePreview || 'Say hello gently when ready.'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Chat Thread */}
      <div
        className={`flex min-h-[500px] flex-col ${
          activeFriendship ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {!activeFriendship ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <MessageSquare className="h-7 w-7 text-[#9F98AF]" />
            <p className="mt-3 text-sm font-medium text-[#EDE9FE]">
              Choose a friend to open your private chat
            </p>
            <p className="mt-1 text-xs text-[#8E869E]">
              Every conversation stays between you and your accepted friend.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(196,181,253,0.08)] px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectPairId(null)}
                  aria-label="Back to friends list"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[rgba(255,255,255,0.08)] text-[#C8C1D6] hover:text-white lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${otherAvatar} text-[11px] font-semibold text-white ring-1 ring-white/10`}
                >
                  {otherMonogram}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#F5F3FA]">
                    {otherLabel}
                  </p>
                  <p className="truncate font-mono text-[10px] text-[#9F98AF]">
                    {otherId}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onRequestReport({
                      type: 'profile',
                      targetId: otherId,
                      pairId: activeFriendship.pairId,
                      targetUnsaidId: otherId,
                      label: 'friend',
                    })
                  }
                  aria-label="Report friend"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[rgba(255,255,255,0.08)] px-2.5 text-[11px] text-[#B8B1C7] hover:text-white"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmBlock(true);
                    setConfirmRemove(false);
                  }}
                  aria-label="Block friend"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[rgba(255,255,255,0.08)] px-2.5 text-[11px] text-[#B8B1C7] hover:text-[#FCA5A5]"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Block</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmRemove(true);
                    setConfirmBlock(false);
                  }}
                  aria-label="Remove friend"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[rgba(255,255,255,0.08)] px-2.5 text-[11px] text-[#B8B1C7] hover:text-[#FCA5A5]"
                >
                  <UserMinus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              </div>
            </div>

            {confirmRemove && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(248,113,113,0.2)] bg-[rgba(239,68,68,0.08)] px-4 py-2.5 text-xs text-[#FECACA]">
                <span>
                  Remove {otherLabel}? Private messaging will lock immediately.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={async () => {
                      setBusyAction(true);
                      try {
                        await onRemoveFriend(activeFriendship.pairId);
                        onSelectPairId(null);
                      } finally {
                        setBusyAction(false);
                        setConfirmRemove(false);
                      }
                    }}
                    className="cursor-pointer rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-medium text-white"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="cursor-pointer text-[11px] text-[#E5E0F0]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {confirmBlock && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(248,113,113,0.25)] bg-[rgba(239,68,68,0.1)] px-4 py-2.5 text-xs text-[#FECACA]">
                <span>
                  Block {otherId}? Neither of you will be able to send requests or messages.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={async () => {
                      setBusyAction(true);
                      try {
                        await onBlockUser(otherId);
                        onSelectPairId(null);
                      } finally {
                        setBusyAction(false);
                        setConfirmBlock(false);
                      }
                    }}
                    className="cursor-pointer rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-medium text-white"
                  >
                    Block
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBlock(false)}
                    className="cursor-pointer text-[11px] text-[#E5E0F0]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Messages Feed */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
              {loadingMessages ? (
                <div className="space-y-3 py-6">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className={`unsaid-skeleton h-12 w-2/3 rounded-2xl ${
                        i % 2 === 1 ? 'ml-auto' : ''
                      }`}
                    />
                  ))}
                </div>
              ) : loadError ? (
                <div className="rounded-xl border border-[rgba(248,113,113,0.28)] bg-[rgba(239,68,68,0.08)] p-4 text-xs text-[#FCA5A5]">
                  {loadError}
                </div>
              ) : messages.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-[#DCD6EA]">
                    You are now connected with {otherLabel}.
                  </p>
                  <p className="mt-1 text-xs text-[#8E869E]">
                    Start gently—keep real names and private contact details out of chat for your comfort.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderUnsaidId === myUnsaidId;
                  return (
                    <div
                      key={msg.messageId}
                      className={`flex flex-col ${
                        isMine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`group relative max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          isMine
                            ? 'bg-[#6D28D9] text-white'
                            : 'border border-[rgba(255,255,255,0.08)] bg-[#171321] text-[#EDE9F7]'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>

                      <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-[#7F788E]">
                        <span>{formatRelativeTimeCompact(msg.createdAt)}</span>
                        {isMine ? (
                          <button
                            type="button"
                            aria-label="Delete message"
                            onClick={() =>
                              deleteOwnConnectMessage({
                                pairId: activeFriendship.pairId,
                                messageId: msg.messageId,
                              }).catch(() => {})
                            }
                            className="cursor-pointer hover:text-[#FCA5A5]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label="Report message"
                            onClick={() =>
                              onRequestReport({
                                type: 'message',
                                targetId: msg.messageId,
                                pairId: activeFriendship.pairId,
                                targetUnsaidId: msg.senderUnsaidId,
                                label: 'message',
                              })
                            }
                            className="cursor-pointer hover:text-[#EDE9FE]"
                          >
                            <Flag className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Message Input */}
            <form
              onSubmit={handleSend}
              className="space-y-2 border-t border-[rgba(196,181,253,0.08)] bg-[#0C0A11] px-4 py-3.5 sm:px-5"
            >
              {showCrisis && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[rgba(167,139,250,0.35)] bg-[rgba(109,40,217,0.16)] px-3 py-2 text-[11px] text-[#E2DCF0]">
                  <span className="inline-flex items-center gap-1.5">
                    <LifeBuoy className="h-3.5 w-3.5 shrink-0 text-[#C4B5FD]" />
                    Free 24/7 crisis support is available right now.
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCrisisSupport}
                    className="cursor-pointer font-medium text-[#C4B5FD] underline"
                  >
                    Helplines
                  </button>
                </div>
              )}

              {sendError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-xs text-[#FCA5A5]"
                >
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{sendError}</span>
                </div>
              )}

              <div className="flex items-end gap-2">
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 1200))}
                  placeholder="Write a kind message (no real names or contact info)..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                  className="min-h-[44px] flex-1 resize-none rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#14111D] px-3.5 py-2.5 text-sm text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 text-xs font-medium text-white transition hover:bg-[#8B5CF6] disabled:opacity-45"
                >
                  {sending ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Send
                </button>
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#7F788E]">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-[#A78BFA]" />
                  Safety-checked before sending
                </span>
                <span>{draft.length} / 1200</span>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

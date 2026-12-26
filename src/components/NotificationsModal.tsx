import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Feather,
  MessageCircleHeart,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  KindMessageNotification,
  NotificationReadState,
  PlantedStoryReceipt,
  Story,
} from '../types/garden';
import { isNotificationRead } from '../services/notificationService';
import {
  formatRelativeTimeCompact,
  getCategoryForSeed,
} from '../utils/expressCategories';

interface NotificationsModalProps {
  isOpen: boolean;
  notifications: KindMessageNotification[];
  readState: NotificationReadState;
  ownPlantedStories: PlantedStoryReceipt[];
  liveStories: Story[];
  onOpenNotification: (notification: KindMessageNotification) => void;
  onMarkAllRead: () => void;
  onStartPlanting: () => void;
  onClose: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  notifications,
  readState,
  ownPlantedStories,
  liveStories,
  onOpenNotification,
  onMarkAllRead,
  onStartPlanting,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const liveStoryIdSet = useMemo(
    () => new Set(liveStories.map((s) => s.storyId)),
    [liveStories]
  );

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => !isNotificationRead(n, readState)).length,
    [notifications, readState]
  );

  const visibleNotifications = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !isNotificationRead(n, readState));
    }
    return notifications;
  }, [notifications, readState, filter]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="unsaid-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6"
    >
      <div className="unsaid-modal-surface relative w-full max-w-lg rounded-2xl sm:rounded-3xl max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 px-5 sm:px-6 pt-5 pb-3.5 border-b border-[rgba(196,181,253,0.10)]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[rgba(139,92,246,0.14)] border border-[rgba(196,181,253,0.22)] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-[#C4B5FD]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    id="notifications-modal-heading"
                    className="font-editorial text-2xl font-semibold text-[#F3F0FA] tracking-tight"
                  >
                    Support Inbox
                  </h2>
                  {unreadCount > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[rgba(139,92,246,0.24)] border border-[rgba(196,181,253,0.34)] text-[#EDE9FE] text-[11px] font-medium tabular-nums">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#958CB0] mt-0.5">
                  Supportive replies left on your anonymous posts
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full text-[#A9A0BE] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0 -mr-1.5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Filter & Mark All Read Row */}
          <div className="flex items-center justify-between gap-2 mt-4">
            <div className="inline-flex items-center p-1 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)]">
              <button
                type="button"
                aria-pressed={filter === 'all'}
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                  filter === 'all'
                    ? 'bg-[rgba(139,92,246,0.20)] text-[#F3F0FA]'
                    : 'text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                aria-pressed={filter === 'unread'}
                onClick={() => setFilter('unread')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                  filter === 'unread'
                    ? 'bg-[rgba(139,92,246,0.20)] text-[#F3F0FA]'
                    : 'text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[#C4B5FD] hover:text-[#EDE9FE] hover:bg-[rgba(139,92,246,0.12)] transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Notification Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto garden-scroll px-4 sm:px-6 py-4 space-y-2.5">
          {visibleNotifications.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.18)] flex items-center justify-center">
                <MessageCircleHeart className="w-5 h-5 text-[#C4B5FD]" />
              </div>
              {filter === 'unread' && notifications.length > 0 ? (
                <>
                  <p className="font-editorial text-xl font-medium text-[#F3F0FA]">
                    You are all caught up
                  </p>
                  <p className="text-xs text-[#958CB0] max-w-xs mx-auto leading-relaxed">
                    Every supportive reply has been read. Switch to All to
                    revisit earlier notes anytime.
                  </p>
                </>
              ) : ownPlantedStories.length === 0 ? (
                <>
                  <p className="font-editorial text-xl font-medium text-[#F3F0FA]">
                    No replies yet
                  </p>
                  <p className="text-xs text-[#958CB0] max-w-xs mx-auto leading-relaxed">
                    Share a thought anonymously in Express and supportive notes
                    from others will appear right here.
                  </p>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartPlanting();
                      }}
                      className="unsaid-btn-primary h-10 px-5 text-xs"
                    >
                      <Feather className="w-3.5 h-3.5" />
                      <span>Share a Feeling</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-editorial text-xl font-medium text-[#F3F0FA]">
                    Waiting for gentle words
                  </p>
                  <p className="text-xs text-[#958CB0] max-w-xs mx-auto leading-relaxed">
                    Whenever someone reads one of your posts and leaves a
                    supportive note, it will appear right here.
                  </p>
                </>
              )}
            </div>
          ) : (
            visibleNotifications.map((notif) => {
              const read = isNotificationRead(notif, readState);
              const isLive = liveStoryIdSet.has(notif.storyId);
              const catMeta = getCategoryForSeed(notif.seedType);

              return (
                <button
                  key={notif.messageId}
                  type="button"
                  onClick={() => onOpenNotification(notif)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer group ${
                    read
                      ? 'bg-[#100D18]/75 hover:bg-[#161221] border-[rgba(196,181,253,0.10)]'
                      : 'bg-[rgba(139,92,246,0.12)] hover:bg-[rgba(139,92,246,0.16)] border-[rgba(196,181,253,0.28)]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0 mt-0.5">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center ${catMeta.activeBg} ${catMeta.activeBorder}`}
                      >
                        <MessageCircleHeart
                          className={`w-4 h-4 ${catMeta.textAccent}`}
                        />
                      </div>
                      {!read && (
                        <span
                          aria-label="Unread notification"
                          className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#A78BFA] ring-2 ring-[#14101D]"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D6CEF0] min-w-0">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: catMeta.dotColor }}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            Supportive reply · {catMeta.shortLabel}
                          </span>
                        </span>
                        <span className="text-[11px] text-[#8D84A5] shrink-0 tabular-nums">
                          {formatRelativeTimeCompact(notif.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm text-[#F3F0FA] leading-relaxed break-words">
                        “{notif.messageContent}”
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <p className="text-[11px] text-[#8D84A5] truncate">
                          On your post: “{notif.storyPreview}”
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                            isLive
                              ? 'text-[#C4B5FD] group-hover:underline underline-offset-2'
                              : 'text-[#7D7594]'
                          }`}
                        >
                          <span>{isLive ? 'Open Post' : 'Removed'}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Privacy Reassurance Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-3 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)] flex items-center gap-2 text-[11px] text-[#8D84A5]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
          <span>
            Only you see replies to your posts. Your identity always remains
            anonymous.
          </span>
        </div>
      </div>
    </div>
  );
};

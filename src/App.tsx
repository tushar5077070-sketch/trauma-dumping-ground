/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { MessageSquare, X } from 'lucide-react';
import {
  AmbientMeadowFlower,
  DailyCheckIn,
  DEFAULT_GARDEN_CUSTOMISATION,
  DiaryEntry,
  EmotionalIntentionId,
  GardenCustomisationSettings,
  GrowthItem,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
  KindMessageNotification,
  NotificationReadState,
  PlantedStoryReceipt,
  SavedMemory,
  SecretGardenMembership,
  SeedType,
  Story,
  SupportiveMessage,
  UnsaidSection,
  UserEmotionalPreferences,
  VoiceJournal,
} from './types/garden';
import {
  subscribeToApprovedStories,
  subscribeToOwnPlantedStories,
} from './services/gardenService';
import {
  ensureUserAccountSynced,
  isVerifiedAdminUser,
  subscribeToAuthState,
} from './services/authAccountService';
import {
  cancelOrExpireMembership,
  hasEffectiveSecretGardenAccess,
  isTrialExpired,
  loadLocalGardenCustomisation,
  saveCommunityStoryMemory,
  saveGardenCustomisationForUser,
  saveLocalGardenCustomisation,
  saveSupportiveReplyMemory,
  subscribeToPersonalDiary,
  subscribeToSavedMemories,
  subscribeToSecretGardenMembership,
  subscribeToVoiceJournals,
} from './services/secretGardenService';
import {
  subscribeToInnerJournalEntries,
  subscribeToInnerPrivacyPrefs,
  subscribeToInnerReflections,
} from './services/innerGardenService';
import {
  saveEmotionalPreferences,
  subscribeToDailyCheckIns,
  subscribeToEmotionalPreferences,
  subscribeToGrowthItems,
} from './services/unsaidEcosystemService';
import {
  isNotificationRead,
  persistNotificationReadState,
  subscribeToNotificationReadState,
  subscribeToOwnStoryKindMessages,
} from './services/notificationService';
import { signOutUser } from './services/authAccountService';
import {
  subscribeToProfileSettings,
  type ProfileNotificationSettings,
} from './services/profileService';
import { soundscape } from './utils/soundscape';
import { AppShell } from './components/AppShell';
import { ExpressSection } from './components/sections/ExpressSection';
import type { UnderstandTab } from './components/sections/UnderstandHubView';
import type { PrivacyTrustTab } from './components/PrivacyTrustModal';
import {
  deriveUnsaidIdPreview,
  type ExpressCategoryId,
  type PrimaryDestination,
} from './utils/expressCategories';
import type {
  ExpressBlock,
  ExpressPost,
  ExpressPostCategory,
  ExpressPostReceipt,
  ExpressReplyReceipt,
  ExpressSupportPreference,
} from './types/express';
import {
  blockExpressAuthor,
  createExpressPost,
  deleteExpressPost,
  EXPRESS_PAGE_SIZE,
  fetchExpressPostsPage,
  subscribeToExpressBlocks,
  subscribeToOwnExpressPostReceipts,
  subscribeToOwnExpressReplyReceipts,
  unblockExpressAuthor,
  updateExpressPost,
} from './services/expressService';

const ConnectHubView = lazy(() =>
  import('./components/sections/ConnectHubView').then((m) => ({
    default: m.ConnectHubView,
  }))
);
const UnderstandHubView = lazy(() =>
  import('./components/sections/UnderstandHubView').then((m) => ({
    default: m.UnderstandHubView,
  }))
);
const ProfileHubView = lazy(() =>
  import('./components/sections/ProfileHubView').then((m) => ({
    default: m.ProfileHubView,
  }))
);
const ExpressPostModal = lazy(() =>
  import('./components/express/ExpressPostModal').then((m) => ({
    default: m.ExpressPostModal,
  }))
);
const ExpressPostDetailModal = lazy(() =>
  import('./components/express/ExpressPostDetailModal').then((m) => ({
    default: m.ExpressPostDetailModal,
  }))
);
const BlockedAuthorsModal = lazy(() =>
  import('./components/express/BlockedAuthorsModal').then((m) => ({
    default: m.BlockedAuthorsModal,
  }))
);
const WriteStoryModal = lazy(() =>
  import('./components/WriteStoryModal').then((m) => ({
    default: m.WriteStoryModal,
  }))
);
const StoryReaderModal = lazy(() =>
  import('./components/StoryReaderModal').then((m) => ({
    default: m.StoryReaderModal,
  }))
);
const AccountModal = lazy(() =>
  import('./components/AccountModal').then((m) => ({
    default: m.AccountModal,
  }))
);
const AdminBackendModal = lazy(() =>
  import('./components/AdminBackendModal').then((m) => ({
    default: m.AdminBackendModal,
  }))
);
const SecretGardenUpgradeModal = lazy(() =>
  import('./components/SecretGardenUpgradeModal').then((m) => ({
    default: m.SecretGardenUpgradeModal,
  }))
);
const NotificationsModal = lazy(() =>
  import('./components/NotificationsModal').then((m) => ({
    default: m.NotificationsModal,
  }))
);
const CrisisSupportModal = lazy(() =>
  import('./components/CrisisSupportModal').then((m) => ({
    default: m.CrisisSupportModal,
  }))
);
const OnboardingPreferencesModal = lazy(() =>
  import('./components/OnboardingPreferencesModal').then((m) => ({
    default: m.OnboardingPreferencesModal,
  }))
);
const PrivacyTrustModal = lazy(() =>
  import('./components/PrivacyTrustModal').then((m) => ({
    default: m.PrivacyTrustModal,
  }))
);

const GUEST_HIDDEN_STORIES_KEY = 'unsaid_guest_hidden_stories_v1';

function loadGuestHiddenStories(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_HIDDEN_STORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((id) => String(id)).slice(0, 100)
      : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeDestination, setActiveDestination] =
    useState<PrimaryDestination>('express');
  const [understandTab, setUnderstandTab] =
    useState<UnderstandTab>('ai_listener');
  const [connectSearchPrefill, setConnectSearchPrefill] = useState('');

  const [stories, setStories] = useState<Story[]>([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);
  const [selectedSeed, setSelectedSeed] = useState<SeedType>('daisy');
  const [targetAmbientFlower, setTargetAmbientFlower] =
    useState<AmbientMeadowFlower | null>(null);
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [highlightedStoryId, setHighlightedStoryId] = useState<string | null>(
    null
  );

  // v3 Express State (separate from legacy stories — zero auto-migration)
  const [expressPosts, setExpressPosts] = useState<ExpressPost[]>([]);
  const [expressLoading, setExpressLoading] = useState(true);
  const [expressLoadingMore, setExpressLoadingMore] = useState(false);
  const [expressHasMore, setExpressHasMore] = useState(false);
  const [expressError, setExpressError] = useState<string | null>(null);
  const [expressCategoryFilter, setExpressCategoryFilter] =
    useState<ExpressCategoryId>('all');
  const expressCursorRef = useRef<QueryDocumentSnapshot | null>(null);
  const [ownExpressPostReceipts, setOwnExpressPostReceipts] = useState<
    ExpressPostReceipt[]
  >([]);
  const [ownExpressReplyReceipts, setOwnExpressReplyReceipts] = useState<
    ExpressReplyReceipt[]
  >([]);
  const [expressBlocks, setExpressBlocks] = useState<ExpressBlock[]>([]);
  const [activeExpressPost, setActiveExpressPost] = useState<ExpressPost | null>(
    null
  );
  const [isExpressComposerOpen, setIsExpressComposerOpen] = useState(false);
  const [editingExpressPost, setEditingExpressPost] =
    useState<ExpressPost | null>(null);
  const [isBlockedModalOpen, setIsBlockedModalOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeFocusFeature, setUpgradeFocusFeature] = useState<string | null>(
    null
  );
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [privacyModalTab, setPrivacyModalTab] =
    useState<PrivacyTrustTab>('overview');
  const [isCrisisModalOpen, setIsCrisisModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  const [secretMembership, setSecretMembership] =
    useState<SecretGardenMembership | null>(null);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [voiceJournals, setVoiceJournals] = useState<VoiceJournal[]>([]);
  const [memories, setMemories] = useState<SavedMemory[]>([]);
  const [innerEntries, setInnerEntries] = useState<InnerJournalEntry[]>([]);
  const [innerReflections, setInnerReflections] = useState<
    InnerReflectionMemory[]
  >([]);
  const [innerPrivacyPrefs, setInnerPrivacyPrefs] =
    useState<InnerPrivacyPrefs | null>(null);
  const [emotionalPrefs, setEmotionalPrefs] =
    useState<UserEmotionalPreferences | null>(null);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [dailyCheckIns, setDailyCheckIns] = useState<DailyCheckIn[]>([]);
  const [growthItems, setGrowthItems] = useState<GrowthItem[]>([]);
  const [ownPlantedStories, setOwnPlantedStories] = useState<
    PlantedStoryReceipt[]
  >([]);
  const [profileSettings, setProfileSettings] =
    useState<ProfileNotificationSettings | null>(null);
  const [guestHiddenStoryIds, setGuestHiddenStoryIds] = useState<string[]>(() =>
    loadGuestHiddenStories()
  );

  const [kindNotifications, setKindNotifications] = useState<
    KindMessageNotification[]
  >([]);
  const [notificationReadState, setNotificationReadState] =
    useState<NotificationReadState>({
      lastReadAtMs: 0,
      readMessageIds: [],
      existsInCloud: false,
    });
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [liveToastNotification, setLiveToastNotification] =
    useState<KindMessageNotification | null>(null);
  const [localCustomisation, setLocalCustomisation] =
    useState<GardenCustomisationSettings>(() => loadLocalGardenCustomisation());

  const visitedStoryIdsRef = useRef<Set<string>>(new Set());
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const notificationsInitializedRef = useRef<boolean>(false);
  const onboardingPromptedUidRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const notificationReadStateRef = useRef<NotificationReadState>(
    notificationReadState
  );

  useEffect(() => {
    notificationReadStateRef.current = notificationReadState;
  }, [notificationReadState]);

  useEffect(() => {
    const unsubscribe = subscribeToApprovedStories((loadedStories) => {
      setStories(loadedStories);
      setStoriesLoaded(true);
    });
    return () => unsubscribe();
  }, []);

  const loadExpressPage = useCallback(
    async (options: { category: ExpressCategoryId; reset: boolean }) => {
      if (options.reset) {
        setExpressLoading(true);
        setExpressError(null);
      } else {
        setExpressLoadingMore(true);
      }
      try {
        const res = await fetchExpressPostsPage({
          category: options.category,
          cursor: options.reset ? null : expressCursorRef.current,
          pageSize: EXPRESS_PAGE_SIZE,
        });
        expressCursorRef.current = res.lastCursor;
        setExpressHasMore(res.hasMore);
        setExpressPosts((prev) => {
          if (options.reset) return res.posts;
          const seen = new Set(prev.map((p) => p.postId));
          return [...prev, ...res.posts.filter((p) => !seen.has(p.postId))];
        });
      } catch (err) {
        setExpressError(
          err instanceof Error
            ? err.message
            : 'Could not load Express posts right now. Please try again.'
        );
      } finally {
        setExpressLoading(false);
        setExpressLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    loadExpressPage({ category: expressCategoryFilter, reset: true });
  }, [expressCategoryFilter, loadExpressPage]);

  useEffect(() => {
    const unsubscribeAuth = subscribeToAuthState((user) => {
      setCurrentUser(user);
      if (user) {
        ensureUserAccountSynced(user).catch(() => {});
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const isAdmin = isVerifiedAdminUser(currentUser);
  const hasPremiumAccess = hasEffectiveSecretGardenAccess(
    secretMembership,
    isAdmin
  );

  useEffect(() => {
    if (!currentUser) {
      setSecretMembership(null);
      setDiaryEntries([]);
      setVoiceJournals([]);
      setMemories([]);
      setInnerEntries([]);
      setInnerReflections([]);
      setInnerPrivacyPrefs(null);
      setEmotionalPrefs(null);
      setPrefsLoaded(false);
      setDailyCheckIns([]);
      setGrowthItems([]);
      setOwnPlantedStories([]);
      setOwnExpressPostReceipts([]);
      setOwnExpressReplyReceipts([]);
      setExpressBlocks([]);
      setProfileSettings(null);
      setKindNotifications([]);
      setNotificationReadState({
        lastReadAtMs: 0,
        readMessageIds: [],
        existsInCloud: false,
      });
      setLiveToastNotification(null);
      seenNotificationIdsRef.current.clear();
      notificationsInitializedRef.current = false;
      onboardingPromptedUidRef.current = null;
      return;
    }

    setPrefsLoaded(false);

    const unsubMembership = subscribeToSecretGardenMembership(
      currentUser.uid,
      (m) => {
        setSecretMembership(m);
        if (m && isTrialExpired(m)) {
          cancelOrExpireMembership(currentUser.uid, 'expired').catch(() => {});
        }
      },
      () => {}
    );

    const unsubDiary = subscribeToPersonalDiary(
      currentUser.uid,
      setDiaryEntries,
      () => {}
    );
    const unsubVoice = subscribeToVoiceJournals(
      currentUser.uid,
      setVoiceJournals,
      () => {}
    );
    const unsubMemories = subscribeToSavedMemories(
      currentUser.uid,
      setMemories,
      () => {}
    );
    const unsubInnerEntries = subscribeToInnerJournalEntries(
      currentUser.uid,
      setInnerEntries,
      () => {}
    );
    const unsubInnerReflections = subscribeToInnerReflections(
      currentUser.uid,
      setInnerReflections,
      () => {}
    );
    const unsubInnerPrefs = subscribeToInnerPrivacyPrefs(
      currentUser.uid,
      setInnerPrivacyPrefs,
      () => {}
    );
    const unsubEmotionalPrefs = subscribeToEmotionalPreferences(
      currentUser.uid,
      (prefs, loaded) => {
        setEmotionalPrefs(prefs);
        setPrefsLoaded(loaded);
      },
      () => {}
    );
    const unsubCheckIns = subscribeToDailyCheckIns(
      currentUser.uid,
      setDailyCheckIns,
      () => {}
    );
    const unsubGrowth = subscribeToGrowthItems(
      currentUser.uid,
      setGrowthItems,
      () => {}
    );
    const unsubOwnPlanted = subscribeToOwnPlantedStories(
      currentUser.uid,
      setOwnPlantedStories,
      () => {}
    );
    const unsubNotifReadState = subscribeToNotificationReadState(
      currentUser.uid,
      setNotificationReadState
    );
    const unsubExpressPostReceipts = subscribeToOwnExpressPostReceipts(
      currentUser.uid,
      setOwnExpressPostReceipts,
      () => {}
    );
    const unsubExpressReplyReceipts = subscribeToOwnExpressReplyReceipts(
      currentUser.uid,
      setOwnExpressReplyReceipts,
      () => {}
    );
    const unsubExpressBlocks = subscribeToExpressBlocks(
      currentUser.uid,
      setExpressBlocks,
      () => {}
    );
    const unsubProfileSettings = subscribeToProfileSettings(
      currentUser.uid,
      setProfileSettings,
      () => {}
    );

    return () => {
      unsubMembership();
      unsubDiary();
      unsubVoice();
      unsubMemories();
      unsubInnerEntries();
      unsubInnerReflections();
      unsubInnerPrefs();
      unsubEmotionalPrefs();
      unsubCheckIns();
      unsubGrowth();
      unsubOwnPlanted();
      unsubNotifReadState();
      unsubExpressPostReceipts();
      unsubExpressReplyReceipts();
      unsubExpressBlocks();
      unsubProfileSettings();
    };
  }, [currentUser]);

  // Gently invite newly signed-in members to choose optional emotional preferences once
  useEffect(() => {
    if (!currentUser || !prefsLoaded) return;
    if (onboardingPromptedUidRef.current === currentUser.uid) return;
    onboardingPromptedUidRef.current = currentUser.uid;
    if (!emotionalPrefs || !emotionalPrefs.onboardingCompleted) {
      setIsOnboardingOpen(true);
    }
  }, [currentUser, prefsLoaded, emotionalPrefs]);

  // Real-time kind message notifications on flowers planted by the signed-in user
  useEffect(() => {
    if (!currentUser || ownPlantedStories.length === 0) {
      setKindNotifications([]);
      return;
    }

    const unsub = subscribeToOwnStoryKindMessages(
      ownPlantedStories,
      stories,
      (merged, initialLoadComplete) => {
        setKindNotifications(merged);

        if (!notificationsInitializedRef.current) {
          for (const item of merged) {
            seenNotificationIdsRef.current.add(item.messageId);
          }
          if (initialLoadComplete) {
            notificationsInitializedRef.current = true;
          }
          return;
        }

        const brandNew = merged.find(
          (item) =>
            !seenNotificationIdsRef.current.has(item.messageId) &&
            !isNotificationRead(item, notificationReadStateRef.current)
        );
        for (const item of merged) {
          seenNotificationIdsRef.current.add(item.messageId);
        }

        if (brandNew && profileSettings?.notifyExpressReplies !== false) {
          soundscape.playBloomChord();
          setLiveToastNotification(brandNew);
          if (toastTimerRef.current) {
            window.clearTimeout(toastTimerRef.current);
          }
          toastTimerRef.current = window.setTimeout(() => {
            setLiveToastNotification((curr) =>
              curr?.messageId === brandNew.messageId ? null : curr
            );
          }, 9000);
        }
      }
    );

    return () => {
      unsub();
    };
  }, [currentUser, ownPlantedStories, stories, profileSettings?.notifyExpressReplies]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const openPrivacyTrustModal = useCallback(
    (tab: PrivacyTrustTab = 'overview') => {
      setPrivacyModalTab(tab);
      setIsPrivacyModalOpen(true);
    },
    []
  );

  const markMessagesRead = useCallback(
    (messageIds: string[]) => {
      if (!currentUser || messageIds.length === 0) return;
      const prev = notificationReadStateRef.current;
      const missing = messageIds.filter(
        (id) => !prev.readMessageIds.includes(id)
      );
      if (missing.length === 0) return;

      const next: NotificationReadState = {
        ...prev,
        readMessageIds: Array.from(
          new Set([...missing, ...prev.readMessageIds])
        ).slice(0, 180),
      };
      setNotificationReadState(next);
      persistNotificationReadState(currentUser.uid, next).then((saved) => {
        setNotificationReadState(saved);
      });
    },
    [currentUser]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    const prev = notificationReadStateRef.current;
    const latestMsgTime = kindNotifications.reduce(
      (max, item) => Math.max(max, item.createdAt.getTime()),
      Date.now()
    );
    const next: NotificationReadState = {
      ...prev,
      lastReadAtMs: Math.max(Date.now(), latestMsgTime),
      readMessageIds: Array.from(
        new Set([
          ...kindNotifications.map((n) => n.messageId),
          ...prev.readMessageIds,
        ])
      ).slice(0, 180),
    };
    setNotificationReadState(next);
    persistNotificationReadState(currentUser.uid, next).then((saved) => {
      setNotificationReadState(saved);
    });
  }, [currentUser, kindNotifications]);

  const handleSelectStory = useCallback(
    (story: Story) => {
      visitedStoryIdsRef.current.add(story.storyId);
      setActiveStory(story);
      const storyUnreadIds = kindNotifications
        .filter(
          (n) =>
            n.storyId === story.storyId &&
            !isNotificationRead(n, notificationReadStateRef.current)
        )
        .map((n) => n.messageId);
      if (storyUnreadIds.length > 0) {
        markMessagesRead(storyUnreadIds);
      }
    },
    [kindNotifications, markMessagesRead]
  );

  const handleOpenNotification = useCallback(
    (notification: KindMessageNotification) => {
      markMessagesRead([notification.messageId]);
      setIsNotificationsOpen(false);
      setLiveToastNotification((curr) =>
        curr?.messageId === notification.messageId ? null : curr
      );
      const liveStory = stories.find((s) => s.storyId === notification.storyId);
      if (liveStory) {
        visitedStoryIdsRef.current.add(liveStory.storyId);
        setActiveStory(liveStory);
      }
    },
    [markMessagesRead, stories]
  );

  const unreadNotificationCount = useMemo(
    () =>
      profileSettings?.notifyExpressReplies === false
        ? 0
        : kindNotifications.filter(
            (n) => !isNotificationRead(n, notificationReadState)
          ).length,
    [kindNotifications, notificationReadState, profileSettings?.notifyExpressReplies]
  );

  const hiddenStoryIds = useMemo(
    () =>
      currentUser
        ? emotionalPrefs?.hiddenStoryIds || []
        : guestHiddenStoryIds,
    [currentUser, emotionalPrefs, guestHiddenStoryIds]
  );

  const handleHideStory = useCallback(
    (storyId: string) => {
      if (currentUser) {
        const next = Array.from(new Set([storyId, ...hiddenStoryIds])).slice(
          0,
          100
        );
        saveEmotionalPreferences(currentUser.uid, {
          hiddenStoryIds: next,
        }).catch(() => {});
      } else {
        setGuestHiddenStoryIds((prev) => {
          const next = Array.from(new Set([storyId, ...prev])).slice(0, 100);
          try {
            localStorage.setItem(GUEST_HIDDEN_STORIES_KEY, JSON.stringify(next));
          } catch {
            // Ignore localStorage quota issues
          }
          return next;
        });
      }
    },
    [currentUser, hiddenStoryIds]
  );

  const handleResetHiddenStories = useCallback(() => {
    if (currentUser) {
      saveEmotionalPreferences(currentUser.uid, { hiddenStoryIds: [] }).catch(
        () => {}
      );
    } else {
      setGuestHiddenStoryIds([]);
      try {
        localStorage.removeItem(GUEST_HIDDEN_STORIES_KEY);
      } catch {
        // Ignore storage issues
      }
    }
  }, [currentUser]);

  const handleSaveOnboardingPrefs = useCallback(
    async (input: {
      intentions: EmotionalIntentionId[];
      anonymousAlias: string;
      onboardingCompleted: boolean;
    }) => {
      if (!currentUser) return;
      await saveEmotionalPreferences(currentUser.uid, input);
    },
    [currentUser]
  );

  const handleSkipOnboarding = useCallback(async () => {
    if (!currentUser) return;
    await saveEmotionalPreferences(currentUser.uid, {
      onboardingCompleted: true,
    });
  }, [currentUser]);

  const handleReadRandomStory = useCallback(() => {
    const hiddenSet = new Set(hiddenStoryIds);
    const available = stories.filter((s) => !hiddenSet.has(s.storyId));
    if (available.length === 0) return;

    const currentId = activeStory?.storyId;
    let pool = available.filter(
      (s) =>
        !visitedStoryIdsRef.current.has(s.storyId) && s.storyId !== currentId
    );
    if (pool.length === 0) {
      visitedStoryIdsRef.current.clear();
      pool = available.filter((s) => s.storyId !== currentId);
      if (pool.length === 0) pool = available;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    visitedStoryIdsRef.current.add(chosen.storyId);
    setActiveStory(chosen);
  }, [stories, activeStory, hiddenStoryIds]);

  const handleStoryPlanted = useCallback(
    (newStory: Story) => {
      setStories((prev) => {
        if (prev.some((s) => s.storyId === newStory.storyId)) return prev;
        return [newStory, ...prev];
      });
      if (currentUser) {
        setOwnPlantedStories((prev) => {
          if (prev.some((r) => r.storyId === newStory.storyId)) return prev;
          return [
            {
              storyId: newStory.storyId,
              userId: currentUser.uid,
              seedType: newStory.seedType,
              flowerVariant: newStory.flowerVariant,
              preview: newStory.content.slice(0, 140),
              createdAt: newStory.createdAt,
            },
            ...prev,
          ];
        });
      }
      setHighlightedStoryId(newStory.storyId);
      setTimeout(() => {
        setHighlightedStoryId((curr) =>
          curr === newStory.storyId ? null : curr
        );
      }, 14000);
    },
    [currentUser]
  );

  const handleLocalStoryWarmthIncrement = useCallback((storyId: string) => {
    setStories((prev) =>
      prev.map((s) =>
        s.storyId === storyId ? { ...s, warmthCount: s.warmthCount + 1 } : s
      )
    );
  }, []);

  const handleStoryDeleted = useCallback((storyId: string) => {
    setStories((prev) => prev.filter((s) => s.storyId !== storyId));
    setOwnPlantedStories((prev) => prev.filter((r) => r.storyId !== storyId));
    setKindNotifications((prev) => prev.filter((n) => n.storyId !== storyId));
    setLiveToastNotification((curr) =>
      curr?.storyId === storyId ? null : curr
    );
    setHighlightedStoryId((curr) => (curr === storyId ? null : curr));
    setActiveStory((curr) => (curr?.storyId === storyId ? null : curr));
  }, []);

  const activeGardenCustomisation: GardenCustomisationSettings = useMemo(() => {
    if (!hasPremiumAccess) {
      return DEFAULT_GARDEN_CUSTOMISATION;
    }
    if (currentUser && secretMembership) {
      return {
        gardenTheme: secretMembership.gardenTheme || 'meadow',
        gardenBackground: secretMembership.gardenBackground || 'classic_sky',
        gardenEffect: secretMembership.gardenEffect || 'breeze',
        exclusiveFloraPreset: secretMembership.exclusiveFloraPreset || 'classic',
      };
    }
    return localCustomisation;
  }, [hasPremiumAccess, currentUser, secretMembership, localCustomisation]);

  const savedMemorySourceIds = useMemo(
    () => new Set(memories.map((m) => m.sourceId)),
    [memories]
  );

  const ownPlantedStoryIds = useMemo(
    () => new Set(ownPlantedStories.map((r) => r.storyId)),
    [ownPlantedStories]
  );

  const handleUpdateCustomisation = async (
    next: GardenCustomisationSettings
  ) => {
    saveLocalGardenCustomisation(next);
    setLocalCustomisation(next);
    if (currentUser) {
      await saveGardenCustomisationForUser(
        currentUser.uid,
        next,
        hasPremiumAccess,
        secretMembership
      );
    }
  };

  const handleOpenUpgrade = (featureName?: string) => {
    setUpgradeFocusFeature(featureName || null);
    setIsUpgradeModalOpen(true);
  };

  // Saved Kindness (Memories) is Free Forever for any signed-in member
  const handleSaveStoryToMemory = async (story: Story) => {
    if (!currentUser) {
      setIsAccountModalOpen(true);
      return;
    }
    await saveCommunityStoryMemory(currentUser.uid, story, 'Quiet Comfort');
  };

  const handleSaveMessageToMemory = async (
    msg: SupportiveMessage,
    story: Story
  ) => {
    if (!currentUser) {
      setIsAccountModalOpen(true);
      return;
    }
    await saveSupportiveReplyMemory(
      currentUser.uid,
      msg,
      story.flowerVariant,
      'Kind Words'
    );
  };

  const handleSelectEmptyFlower = useCallback((flower: AmbientMeadowFlower) => {
    setSelectedSeed(flower.seedType);
    setTargetAmbientFlower(flower);
    setIsWriteModalOpen(true);
  }, []);

  const handleOpenGeneralPlanting = useCallback(() => {
    setTargetAmbientFlower(null);
    setIsWriteModalOpen(true);
  }, []);

  const handleOpenAiListener = useCallback(() => {
    setUnderstandTab('ai_listener');
    setActiveDestination('understand');
  }, []);

  const handleNavigateLegacy = useCallback((section: UnsaidSection) => {
    if (section === 'home' || section === 'express') {
      setActiveDestination('express');
    } else if (section === 'connect') {
      setActiveDestination('connect');
    } else if (section === 'listen') {
      setUnderstandTab('ai_listener');
      setActiveDestination('understand');
    } else if (section === 'reflect') {
      setUnderstandTab('journal');
      setActiveDestination('understand');
    } else if (section === 'grow') {
      setUnderstandTab('check_ins');
      setActiveDestination('understand');
    } else if (section === 'discover') {
      setUnderstandTab('insights');
      setActiveDestination('understand');
    } else if (section === 'profile') {
      setActiveDestination('profile');
    }
  }, []);

  // Keep unused handlers referenced cleanly without removing legacy state/files
  void highlightedStoryId;
  void activeGardenCustomisation;
  void handleUpdateCustomisation;
  void handleOpenUpgrade;
  void handleSelectEmptyFlower;

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        activeDestination={activeDestination}
        onSelectDestination={setActiveDestination}
        currentUser={currentUser}
        isAdmin={isAdmin}
        unreadNotificationCount={unreadNotificationCount}
        onExpressYourself={() => {
          setEditingExpressPost(null);
          setIsExpressComposerOpen(true);
        }}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
        onOpenSignIn={() => setIsAccountModalOpen(true)}
        onOpenAdminConsole={() => setIsAdminModalOpen(true)}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeDestination}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeDestination === 'express' && (
              <ExpressSection
                expressPosts={expressPosts}
                expressLoading={expressLoading}
                expressLoadingMore={expressLoadingMore}
                expressHasMore={expressHasMore}
                expressError={expressError}
                categoryFilter={expressCategoryFilter}
                onCategoryFilterChange={setExpressCategoryFilter}
                ownExpressPostIds={
                  new Set(ownExpressPostReceipts.map((r) => r.postId))
                }
                blockedAuthorIds={
                  new Set(expressBlocks.map((b) => b.blockedAuthorId))
                }
                blockedCount={expressBlocks.length}
                onOpenBlockedManager={() => setIsBlockedModalOpen(true)}
                onSelectExpressPost={(post) => setActiveExpressPost(post)}
                onEditExpressPost={(post) => {
                  setEditingExpressPost(post);
                  setIsExpressComposerOpen(true);
                }}
                onLoadMoreExpressPosts={() =>
                  loadExpressPage({
                    category: expressCategoryFilter,
                    reset: false,
                  })
                }
                onRefreshExpressPosts={() =>
                  loadExpressPage({
                    category: expressCategoryFilter,
                    reset: true,
                  })
                }
                onCreateExpressPost={() => {
                  setEditingExpressPost(null);
                  setIsExpressComposerOpen(true);
                }}
                onTalkToAiListener={handleOpenAiListener}
                legacyStories={stories}
                legacyLoading={!storiesLoaded}
                hiddenLegacyStoryIds={hiddenStoryIds}
                ownLegacyStoryIds={ownPlantedStoryIds}
                onSelectLegacyStory={handleSelectStory}
                onHideLegacyStory={handleHideStory}
                onResetHiddenLegacyStories={handleResetHiddenStories}
              />
            )}

            {activeDestination === 'connect' && (
              <Suspense
                fallback={
                  <div className="mx-auto max-w-5xl px-4 py-12 text-xs text-[#958CB0]">
                    Loading Connect...
                  </div>
                }
              >
                <ConnectHubView
                  currentUser={currentUser}
                  defaultDisplayName={emotionalPrefs?.anonymousAlias || ''}
                  expressPostCount={ownExpressPostReceipts.length}
                  notifyFriendRequests={
                    profileSettings?.notifyFriendRequests !== false
                  }
                  notifyMessages={profileSettings?.notifyMessages !== false}
                  initialSearchQuery={connectSearchPrefill}
                  onConsumeInitialSearchQuery={() => setConnectSearchPrefill('')}
                  onOpenSignIn={() => setIsAccountModalOpen(true)}
                  onOpenExpress={() => setActiveDestination('express')}
                  onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
                />
              </Suspense>
            )}

            {activeDestination === 'understand' && (
              <Suspense
                fallback={
                  <div className="mx-auto max-w-5xl px-4 py-12 text-xs text-[#958CB0]">
                    Loading Understand...
                  </div>
                }
              >
                <UnderstandHubView
                  initialTab={understandTab}
                  currentUser={currentUser}
                  hasPremiumAccess={hasPremiumAccess}
                  diaryEntries={diaryEntries}
                  voiceJournals={voiceJournals}
                  memories={memories}
                  innerEntries={innerEntries}
                  innerReflections={innerReflections}
                  innerPrivacyPrefs={innerPrivacyPrefs}
                  dailyCheckIns={dailyCheckIns}
                  growthItems={growthItems}
                  notifyCheckInReminders={
                    profileSettings?.notifyCheckInReminders !== false
                  }
                  onOpenSignIn={() => setIsAccountModalOpen(true)}
                  onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
                  onNavigateLegacy={handleNavigateLegacy}
                />
              </Suspense>
            )}

            {activeDestination === 'profile' && (
              <Suspense
                fallback={
                  <div className="mx-auto max-w-5xl px-4 py-12 text-xs text-[#958CB0]">
                    Loading Profile...
                  </div>
                }
              >
                <ProfileHubView
                  currentUser={currentUser}
                  isAdmin={isAdmin}
                  preferences={emotionalPrefs}
                  profileSettings={profileSettings}
                  innerPrivacyPrefs={innerPrivacyPrefs}
                  ownExpressPostReceipts={ownExpressPostReceipts}
                  expressPosts={expressPosts}
                  ownPlantedStories={ownPlantedStories}
                  stories={stories}
                  onOpenSignIn={() => setIsAccountModalOpen(true)}
                  onOpenPrivacyTrust={openPrivacyTrustModal}
                  onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
                  onOpenAdminConsole={() => setIsAdminModalOpen(true)}
                  onOpenUnderstandTab={(tab) => {
                    setUnderstandTab(tab);
                    setActiveDestination('understand');
                  }}
                  onOpenExpress={() => setActiveDestination('express')}
                  onSelectStory={handleSelectStory}
                  onSignOut={async () => {
                    await signOutUser();
                    setActiveDestination('express');
                  }}
                />
              </Suspense>
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <Suspense fallback={null}>

      {/* Story Reading Sanctuary Modal */}
      <StoryReaderModal
        story={activeStory}
        isAdmin={isAdmin}
        isAuthor={Boolean(
          activeStory && ownPlantedStoryIds.has(activeStory.storyId)
        )}
        onClose={() => setActiveStory(null)}
        onReadAnother={handleReadRandomStory}
        onLocalStoryWarmthIncrement={handleLocalStoryWarmthIncrement}
        onStoryDeleted={handleStoryDeleted}
        canSaveMemories={Boolean(currentUser)}
        savedSourceIds={savedMemorySourceIds}
        onSaveStoryToMemory={handleSaveStoryToMemory}
        onSaveMessageToMemory={handleSaveMessageToMemory}
        onRequestUnlockMemories={() => {
          setIsAccountModalOpen(true);
        }}
      />

      {/* Write Your Story & Planting Animation Modal */}
      <WriteStoryModal
        isOpen={isWriteModalOpen}
        currentUser={currentUser}
        selectedSeed={selectedSeed}
        onSelectSeed={setSelectedSeed}
        existingStories={stories}
        targetFlower={targetAmbientFlower}
        onClose={() => {
          setIsWriteModalOpen(false);
          setTargetAmbientFlower(null);
        }}
        onStoryPlanted={handleStoryPlanted}
        onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
      />

      {/* v3 Express Post Composer (Create & Edit with Preview) */}
      <ExpressPostModal
        isOpen={isExpressComposerOpen}
        onClose={() => {
          setIsExpressComposerOpen(false);
          setEditingExpressPost(null);
        }}
        authorUnsaidId={
          currentUser ? deriveUnsaidIdPreview(currentUser.uid) : 'UNS-GUEST-0000'
        }
        authorDisplayName={emotionalPrefs?.anonymousAlias || ''}
        isSignedIn={Boolean(currentUser)}
        isEmailVerified={Boolean(currentUser?.emailVerified)}
        onRequestSignIn={() => setIsAccountModalOpen(true)}
        onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
        editingPost={editingExpressPost}
        onSubmitCreate={async (payload: {
          content: string;
          category: ExpressPostCategory;
          supportPreference: ExpressSupportPreference;
          contentWarning: string;
          authorDisplayName: string;
        }) => {
          const { post, crisisDetected } = await createExpressPost(payload);
          setExpressPosts((prev) => [post, ...prev]);
          setOwnExpressPostReceipts((prev) => [
            {
              postId: post.postId,
              userId: currentUser?.uid || '',
              category: post.category,
              preview: post.content.slice(0, 156),
              createdAt: post.createdAt,
            },
            ...prev.filter((r) => r.postId !== post.postId),
          ]);
          return { crisisDetected };
        }}
        onSubmitEdit={async (payload: {
          postId: string;
          content: string;
          category: ExpressPostCategory;
          supportPreference: ExpressSupportPreference;
          contentWarning: string;
          authorDisplayName: string;
        }) => {
          const { updated, crisisDetected } = await updateExpressPost(payload);
          setExpressPosts((prev) =>
            prev.map((p) =>
              p.postId === payload.postId ? { ...p, ...updated } : p
            )
          );
          setActiveExpressPost((prev) =>
            prev && prev.postId === payload.postId
              ? { ...prev, ...updated }
              : prev
          );
          return { crisisDetected };
        }}
      />

      {/* v3 Express Post Detail & Supportive Replies Modal */}
      <ExpressPostDetailModal
        post={activeExpressPost}
        onClose={() => setActiveExpressPost(null)}
        currentUnsaidId={
          currentUser ? deriveUnsaidIdPreview(currentUser.uid) : ''
        }
        currentDisplayName={emotionalPrefs?.anonymousAlias || ''}
        isOwnPost={Boolean(
          activeExpressPost &&
            ownExpressPostReceipts.some(
              (r) => r.postId === activeExpressPost.postId
            )
        )}
        isAdmin={isAdmin}
        ownReplyIds={new Set(ownExpressReplyReceipts.map((r) => r.replyId))}
        blockedAuthorIds={
          new Set(expressBlocks.map((b) => b.blockedAuthorId))
        }
        isSignedIn={Boolean(currentUser)}
        isEmailVerified={Boolean(currentUser?.emailVerified)}
        onRequestSignIn={() => setIsAccountModalOpen(true)}
        onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
        onEditPost={(post) => {
          setEditingExpressPost(post);
          setIsExpressComposerOpen(true);
        }}
        onDeletePost={async (postId) => {
          await deleteExpressPost(postId);
          setExpressPosts((prev) => prev.filter((p) => p.postId !== postId));
          setOwnExpressPostReceipts((prev) =>
            prev.filter((r) => r.postId !== postId)
          );
        }}
        onBlockAuthor={async (blockedAuthorId, reason) => {
          await blockExpressAuthor(blockedAuthorId, reason);
          setExpressBlocks((prev) =>
            prev.some((b) => b.blockedAuthorId === blockedAuthorId)
              ? prev
              : [
                  {
                    blockedAuthorId,
                    userId: currentUser?.uid || '',
                    reason: reason || '',
                    createdAt: new Date(),
                  },
                  ...prev,
                ]
          );
        }}
        onReplyCountDelta={(postId, delta) => {
          setExpressPosts((prev) =>
            prev.map((p) =>
              p.postId === postId
                ? { ...p, replyCount: Math.max(0, p.replyCount + delta) }
                : p
            )
          );
          setActiveExpressPost((prev) =>
            prev && prev.postId === postId
              ? { ...prev, replyCount: Math.max(0, prev.replyCount + delta) }
              : prev
          );
        }}
        onConnectWithAuthor={(unsaidId) => {
          setConnectSearchPrefill(unsaidId);
          setActiveDestination('connect');
        }}
      />

      {/* Blocked Express IDs Manager */}
      <BlockedAuthorsModal
        isOpen={isBlockedModalOpen}
        onClose={() => setIsBlockedModalOpen(false)}
        blocks={expressBlocks}
        onUnblock={async (blockedAuthorId) => {
          await unblockExpressAuthor(blockedAuthorId);
          setExpressBlocks((prev) =>
            prev.filter((b) => b.blockedAuthorId !== blockedAuthorId)
          );
        }}
      />

      {/* Google Sign-In & Member Account Modal */}
      <AccountModal
        isOpen={isAccountModalOpen}
        currentUser={currentUser}
        secretGardenMembership={secretMembership}
        ownPlantedStories={ownPlantedStories}
        stories={stories}
        onSelectStory={handleSelectStory}
        onStoryDeleted={handleStoryDeleted}
        onSyncOwnPlantedStories={setOwnPlantedStories}
        onClose={() => setIsAccountModalOpen(false)}
        onOpenAdminConsole={() => setIsAdminModalOpen(true)}
        onOpenMySpace={() => {
          setIsAccountModalOpen(false);
          setUnderstandTab('journal');
          setActiveDestination('understand');
        }}
      />

      {/* Admin Backend Logins & Subscriptions Console */}
      <AdminBackendModal
        isOpen={isAdminModalOpen}
        currentUser={currentUser}
        onStoryDeleted={handleStoryDeleted}
        onClose={() => setIsAdminModalOpen(false)}
      />

      {/* Secret Garden 30-Day Free Trial & Membership Modal */}
      <SecretGardenUpgradeModal
        isOpen={isUpgradeModalOpen}
        currentUser={currentUser}
        membership={secretMembership}
        initialFocusFeature={upgradeFocusFeature}
        onClose={() => {
          setIsUpgradeModalOpen(false);
          setUpgradeFocusFeature(null);
        }}
      />

      {/* Privacy & Trust Verification Shield + Export/Wipe */}
      <PrivacyTrustModal
        isOpen={isPrivacyModalOpen}
        initialTab={privacyModalTab}
        currentUser={currentUser}
        diaryEntries={diaryEntries}
        innerEntries={innerEntries}
        innerReflections={innerReflections}
        voiceJournals={voiceJournals}
        memories={memories}
        innerPrivacyPrefs={innerPrivacyPrefs}
        emotionalPreferences={emotionalPrefs}
        dailyCheckIns={dailyCheckIns}
        growthItems={growthItems}
        onClose={() => setIsPrivacyModalOpen(false)}
      />

      {/* Real-Time Kind Message Notifications Center */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        notifications={kindNotifications}
        readState={notificationReadState}
        ownPlantedStories={ownPlantedStories}
        liveStories={stories}
        onOpenNotification={handleOpenNotification}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onStartPlanting={handleOpenGeneralPlanting}
        onClose={() => setIsNotificationsOpen(false)}
      />

      {/* Always-Free Crisis Support & 4-7-8 Grounding Modal */}
      <CrisisSupportModal
        isOpen={isCrisisModalOpen}
        onClose={() => setIsCrisisModalOpen(false)}
      />

      {/* Optional Emotional Preferences & Personalisation Modal */}
      <OnboardingPreferencesModal
        isOpen={isOnboardingOpen}
        initialPrefs={emotionalPrefs}
        onSave={handleSaveOnboardingPrefs}
        onSkip={handleSkipOnboarding}
        onClose={() => setIsOnboardingOpen(false)}
      />
      </Suspense>

      {/* Subtle Dark Toast When a New Supportive Reply Arrives */}
      {liveToastNotification && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-2xl bg-[#161322]/95 backdrop-blur-xl border border-[rgba(196,181,253,0.22)] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)] p-4 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-[rgba(139,92,246,0.16)] border border-[rgba(196,181,253,0.20)] flex items-center justify-center shrink-0 mt-0.5">
            <MessageSquare className="w-4 h-4 text-[#C4B5FD]" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#F3F0FA]">
              Someone left a supportive reply
            </p>
            <p className="text-xs text-[#B1A8C5] mt-0.5 line-clamp-2 leading-relaxed">
              “{liveToastNotification.messageContent}”
            </p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleOpenNotification(liveToastNotification)}
                className="text-xs font-semibold text-[#C4B5FD] hover:text-[#EDE9FE] underline underline-offset-2 cursor-pointer"
              >
                Read Reply
              </button>
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(true)}
                className="text-xs font-medium text-[#847B9C] hover:text-[#EDE9FE] cursor-pointer"
              >
                View Inbox
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveToastNotification(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-full text-[#847B9C] hover:text-[#F3F0FA] hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </MotionConfig>
  );
}

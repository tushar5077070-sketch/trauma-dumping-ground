/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Heart, X } from 'lucide-react';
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
import { soundscape } from './utils/soundscape';
import { AppShell } from './components/AppShell';
import { HomeSection } from './components/sections/HomeSection';
import { ListenSection } from './components/sections/ListenSection';
import { ExpressSection } from './components/sections/ExpressSection';
import { ConnectSection } from './components/sections/ConnectSection';
import { ReflectSection } from './components/sections/ReflectSection';
import { GrowSection } from './components/sections/GrowSection';
import { DiscoverSection } from './components/sections/DiscoverSection';
import { ProfileSection } from './components/sections/ProfileSection';
import { WriteStoryModal } from './components/WriteStoryModal';
import { StoryReaderModal } from './components/StoryReaderModal';
import { AccountModal } from './components/AccountModal';
import { AdminBackendModal } from './components/AdminBackendModal';
import { SecretGardenUpgradeModal } from './components/SecretGardenUpgradeModal';
import { NotificationsModal } from './components/NotificationsModal';
import { CrisisSupportModal } from './components/CrisisSupportModal';
import { OnboardingPreferencesModal } from './components/OnboardingPreferencesModal';
import {
  PrivacyTrustModal,
  PrivacyTrustTab,
} from './components/PrivacyTrustModal';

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
  const [activeSection, setActiveSection] = useState<UnsaidSection>('home');

  const [stories, setStories] = useState<Story[]>([]);
  const [selectedSeed, setSelectedSeed] = useState<SeedType>('daisy');
  const [targetAmbientFlower, setTargetAmbientFlower] =
    useState<AmbientMeadowFlower | null>(null);
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [highlightedStoryId, setHighlightedStoryId] = useState<string | null>(
    null
  );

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
    });
    return () => unsubscribe();
  }, []);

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

        if (brandNew) {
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
  }, [currentUser, ownPlantedStories, stories]);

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
      kindNotifications.filter(
        (n) => !isNotificationRead(n, notificationReadState)
      ).length,
    [kindNotifications, notificationReadState]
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

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        currentUser={currentUser}
        isAdmin={isAdmin}
        hasPremiumAccess={hasPremiumAccess}
        unreadNotificationCount={unreadNotificationCount}
        onPlantSeed={handleOpenGeneralPlanting}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
        onOpenSignIn={() => setIsAccountModalOpen(true)}
        onOpenAdminConsole={() => setIsAdminModalOpen(true)}
      >
        {activeSection === 'home' && (
          <HomeSection
            stories={stories}
            currentUser={currentUser}
            preferences={emotionalPrefs}
            dailyCheckIns={dailyCheckIns}
            highlightedStoryId={highlightedStoryId}
            gardenCustomisation={activeGardenCustomisation}
            onSelectStory={handleSelectStory}
            onSelectEmptyFlower={handleSelectEmptyFlower}
            onReadRandomStory={handleReadRandomStory}
            onPlantSeed={handleOpenGeneralPlanting}
            onNavigate={setActiveSection}
            onOpenSignIn={() => setIsAccountModalOpen(true)}
            onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
          />
        )}

        {activeSection === 'listen' && (
          <ListenSection
            currentUser={currentUser}
            onOpenSignIn={() => setIsAccountModalOpen(true)}
            onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
          />
        )}

        {activeSection === 'express' && (
          <ExpressSection
            stories={stories}
            hiddenStoryIds={hiddenStoryIds}
            ownPlantedStoryIds={ownPlantedStoryIds}
            onSelectStory={handleSelectStory}
            onReadRandomStory={handleReadRandomStory}
            onPlantSeed={handleOpenGeneralPlanting}
            onHideStory={handleHideStory}
            onResetHiddenStories={handleResetHiddenStories}
          />
        )}

        {activeSection === 'connect' && (
          <ConnectSection
            stories={stories}
            onPlantSeed={handleOpenGeneralPlanting}
            onSelectStory={handleSelectStory}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'reflect' && (
          <ReflectSection
            currentUser={currentUser}
            hasPremiumAccess={hasPremiumAccess}
            diaryEntries={diaryEntries}
            voiceJournals={voiceJournals}
            memories={memories}
            innerEntries={innerEntries}
            innerReflections={innerReflections}
            innerPrivacyPrefs={innerPrivacyPrefs}
            onOpenSignIn={() => setIsAccountModalOpen(true)}
            onOpenUpgrade={handleOpenUpgrade}
            onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
          />
        )}

        {activeSection === 'grow' && (
          <GrowSection
            currentUser={currentUser}
            growthItems={growthItems}
            onOpenSignIn={() => setIsAccountModalOpen(true)}
            onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
          />
        )}

        {activeSection === 'discover' && (
          <DiscoverSection
            currentUser={currentUser}
            hasPremiumAccess={hasPremiumAccess}
            dailyCheckIns={dailyCheckIns}
            innerEntries={innerEntries}
            innerReflections={innerReflections}
            innerPrivacyPrefs={innerPrivacyPrefs}
            onOpenSignIn={() => setIsAccountModalOpen(true)}
            onOpenUpgrade={handleOpenUpgrade}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'profile' && (
          <ProfileSection
            currentUser={currentUser}
            isAdmin={isAdmin}
            hasPremiumAccess={hasPremiumAccess}
            membership={secretMembership}
            preferences={emotionalPrefs}
            gardenCustomisation={activeGardenCustomisation}
            ownPlantedStories={ownPlantedStories}
            stories={stories}
            diaryEntries={diaryEntries}
            voiceJournals={voiceJournals}
            memories={memories}
            innerEntries={innerEntries}
            innerReflections={innerReflections}
            innerPrivacyPrefs={innerPrivacyPrefs}
            dailyCheckIns={dailyCheckIns}
            growthItems={growthItems}
            onOpenSignIn={() => setIsAccountModalOpen(true)}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            onOpenUpgrade={handleOpenUpgrade}
            onUpdateCustomisation={handleUpdateCustomisation}
            onOpenPrivacyTrust={openPrivacyTrustModal}
            onOpenCrisisSupport={() => setIsCrisisModalOpen(true)}
            onOpenAdminConsole={() => setIsAdminModalOpen(true)}
            onSelectStory={handleSelectStory}
            onStoryDeleted={handleStoryDeleted}
          />
        )}
      </AppShell>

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
          setActiveSection('reflect');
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

      {/* Gentle Live Toast When a New Kind Message Arrives */}
      {liveToastNotification && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 sm:bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-2xl bg-white/95 backdrop-blur-xl border border-rose-200/90 shadow-2xl p-3.5 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0 mt-0.5">
            <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900">
              Someone left a kind message on your flower
            </p>
            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">
              “{liveToastNotification.messageContent}”
            </p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleOpenNotification(liveToastNotification)}
                className="text-xs font-semibold text-rose-700 hover:text-rose-800 underline underline-offset-2 cursor-pointer"
              >
                Read Message
              </button>
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(true)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                View Inbox
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLiveToastNotification(null)}
            aria-label="Dismiss notification"
            className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}

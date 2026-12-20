import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Bot,
  Ear,
  Heart,
  HeartHandshake,
  Lock,
  LogIn,
  MessageCircleHeart,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  AgeVerificationRecord,
  AiConversation,
  AiMemoryItem,
  AiMemorySettings,
  ListeningSession,
  PublicListenerCard,
} from '../../types/listening';
import {
  subscribeToAgeVerification,
  subscribeToAiConversations,
  subscribeToAiMemories,
  subscribeToAiMemorySettings,
  subscribeToAvailablePublicListeners,
  subscribeToListenerSessions,
  subscribeToOpenListeningRequests,
  subscribeToSeekerSessions,
} from '../../services/listeningFirestoreService';
import { AgeSafetyGateCard } from '../listening/AgeSafetyGateCard';
import { AiListenerChatView } from '../listening/AiListenerChatView';
import { HumanListenerFlowView } from '../listening/HumanListenerFlowView';

interface ListenSectionProps {
  currentUser: User | null;
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
}

type ListenView = 'hub' | 'ai' | 'human';

export const ListenSection: React.FC<ListenSectionProps> = ({
  currentUser,
  onOpenSignIn,
  onOpenCrisisSupport,
}) => {
  const [view, setView] = useState<ListenView>('hub');
  const [humanInitialTab, setHumanInitialTab] = useState<'listen' | 'share' | 'chats'>('share');
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);

  const [ageRecord, setAgeRecord] = useState<AgeVerificationRecord | null>(null);
  const [ageLoaded, setAgeLoaded] = useState(false);

  const [aiConversations, setAiConversations] = useState<AiConversation[]>([]);
  const [aiMemorySettings, setAiMemorySettings] =
    useState<AiMemorySettings | null>(null);
  const [aiMemories, setAiMemories] = useState<AiMemoryItem[]>([]);

  const [publicListeners, setPublicListeners] = useState<PublicListenerCard[]>(
    []
  );
  const [openRequests, setOpenRequests] = useState<ListeningSession[]>([]);
  const [seekerSessions, setSeekerSessions] = useState<ListeningSession[]>([]);
  const [listenerSessions, setListenerSessions] = useState<ListeningSession[]>(
    []
  );

  useEffect(() => {
    if (!currentUser) {
      setAgeRecord(null);
      setAgeLoaded(false);
      setAiConversations([]);
      setAiMemorySettings(null);
      setAiMemories([]);
      setPublicListeners([]);
      setOpenRequests([]);
      setSeekerSessions([]);
      setListenerSessions([]);
      return;
    }

    const uid = currentUser.uid;
    const unsubs = [
      subscribeToAgeVerification(uid, (rec) => {
        setAgeRecord(rec);
        setAgeLoaded(true);
      }),
      subscribeToAiConversations(uid, setAiConversations),
      subscribeToAiMemorySettings(uid, setAiMemorySettings),
      subscribeToAiMemories(uid, setAiMemories),
      subscribeToAvailablePublicListeners(setPublicListeners),
      subscribeToOpenListeningRequests(setOpenRequests),
      subscribeToSeekerSessions(uid, setSeekerSessions),
      subscribeToListenerSessions(uid, setListenerSessions),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [currentUser]);

  const onlineListenersCount = publicListeners.filter(
    (l) => l.isAvailable && l.listenerId !== currentUser?.uid
  ).length;

  const peopleWaitingCount = openRequests.filter(
    (r) => r.seekerUid !== currentUser?.uid
  ).length;

  const incomingForListener = listenerSessions.filter(
    (s) => s.status === 'requested'
  );
  const activeHumanSessions = [...seekerSessions, ...listenerSessions].filter(
    (s) => s.status === 'active'
  );

  // =========================================================================
  // SIGNED-OUT PREVIEW (SINGLE-GLANCE COMPACT)
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col justify-center min-h-[calc(100dvh-5.5rem)]">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#2F5241]">
                Unsaid Listening · Everyone deserves to be heard
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421] leading-tight">
                Who would you like to talk to?
              </h1>
            </div>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Free Crisis Help</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white border border-[#E7E2D8] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-lg bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#2F5241]">
                  Always Available
                </span>
              </div>
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#1E2421]">
                  AI Listener
                </h2>
                <p className="text-xs text-[#5C6660] mt-0.5 leading-relaxed">
                  Private AI that senses what you need and consoles at your pace.
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E7E2D8] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-lg bg-[#FBF6EE] border border-[#EFE1C9] text-[#8E652B] flex items-center justify-center">
                  <Ear className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#8E652B]">
                  100% Anonymous
                </span>
              </div>
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#1E2421]">
                  Need a Listener
                </h2>
                <p className="text-xs text-[#5C6660] mt-0.5 leading-relaxed">
                  Talk privately with a real person using anonymous aliases only.
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#E7E2D8] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#8B484E]">
                  No Application
                </span>
              </div>
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#1E2421]">
                  Listen to Someone
                </h2>
                <p className="text-xs text-[#5C6660] mt-0.5 leading-relaxed">
                  Send warmth or sit quietly with someone who wants to be heard.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E7E2D8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#4C5650]">
              Sign in privately for 18+ age safety and anonymous access — your real name is never shown.
            </p>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In to Continue</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 18+ AGE-SAFETY GATE
  // =========================================================================
  if (!ageLoaded) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-xs text-[#5C6660]">
        Preparing your private listening space...
      </div>
    );
  }

  if (!ageRecord || ageRecord.status !== 'adult_18_plus') {
    return (
      <div className="px-4 sm:px-6 py-6 sm:py-8">
        <AgeSafetyGateCard
          userId={currentUser.uid}
          existingRecord={ageRecord}
          onOpenCrisisSupport={onOpenCrisisSupport}
        />
      </div>
    );
  }

  // =========================================================================
  // SUB-VIEWS: AI LISTENER / OPEN HUMAN LISTENER
  // =========================================================================
  if (view === 'ai') {
    return (
      <AiListenerChatView
        userId={currentUser.uid}
        conversations={aiConversations}
        memorySettings={aiMemorySettings}
        memories={aiMemories}
        onBack={() => setView('hub')}
        onSwitchToHuman={() => {
          setOpenSessionId(null);
          setHumanInitialTab('share');
          setView('human');
        }}
        onOpenCrisisSupport={onOpenCrisisSupport}
      />
    );
  }

  if (view === 'human') {
    return (
      <HumanListenerFlowView
        userId={currentUser.uid}
        ageVerification={ageRecord}
        availableListeners={publicListeners}
        openRequests={openRequests}
        seekerSessions={seekerSessions}
        listenerSessions={listenerSessions}
        initialTab={humanInitialTab}
        initialSessionId={openSessionId}
        onBack={() => {
          setOpenSessionId(null);
          setView('hub');
        }}
        onSwitchToAi={() => setView('ai')}
        onOpenCrisisSupport={onOpenCrisisSupport}
      />
    );
  }

  // =========================================================================
  // MAIN LISTENING CHOICE HUB (SINGLE-GLANCE COMPACT)
  // =========================================================================
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 flex flex-col justify-center min-h-[calc(100dvh-5.5rem)]">
      <div className="space-y-4">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs text-[#5C6660]">
              Anonymous alias:{' '}
              <span className="font-mono font-semibold text-[#2F5241]">
                {ageRecord.anonymousAlias}
              </span>
              <span className="mx-1.5 text-[#C7C0B3]" aria-hidden="true">
                ·
              </span>
              <span>Private & 18+ safe</span>
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421] leading-tight mt-0.5">
              Who would you like to talk to?
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="self-start sm:self-auto text-xs font-medium text-[#8B484E] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Crisis Helplines (14416 · 112 · 988)</span>
          </button>
        </div>

        {/* Slim Live Resume Bar (only if an active chat or incoming request exists) */}
        {(activeHumanSessions.length > 0 || incomingForListener.length > 0) && (
          <div className="px-4 py-2.5 rounded-xl bg-[#EAF0EC] border border-[#C9DBD0] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[#1F3A2D]">
              <MessageCircleHeart className="w-4 h-4 text-[#2F5241] shrink-0" />
              {incomingForListener.length > 0 ? (
                <span>
                  <strong>{incomingForListener.length}</strong>{' '}
                  {incomingForListener.length === 1 ? 'person wants' : 'people want'} to
                  chat with you now
                </span>
              ) : (
                <span>
                  <strong>{activeHumanSessions.length}</strong> active human{' '}
                  {activeHumanSessions.length === 1 ? 'chat' : 'chats'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {activeHumanSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenSessionId(activeHumanSessions[0].sessionId);
                    setHumanInitialTab('chats');
                    setView('human');
                  }}
                  className="px-3 py-1 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  Resume Chat
                </button>
              )}
              {incomingForListener.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenSessionId(null);
                    setHumanInitialTab('listen');
                    setView('human');
                  }}
                  className="px-3 py-1 rounded-lg bg-white border border-[#C9DBD0] text-[#1F3A2D] text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  View Requests
                </button>
              )}
            </div>
          </div>
        )}

        {/* Three Compact, Single-Glance Accessible Choice Boxes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Box 1: AI Listener */}
          <button
            type="button"
            onClick={() => setView('ai')}
            className="group text-left bg-white border border-[#E7E2D8] hover:border-[#2F5241] rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center shrink-0">
                  <MessageCircleHeart className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#2F5241]">
                  Always here
                </span>
              </div>

              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  AI Listener
                </h2>
                <p className="text-xs text-[#5C6660] leading-relaxed">
                  Private AI that senses what you need — to vent, reflect, or decide.
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#F0ECE3] flex items-center justify-between text-xs font-semibold text-[#2F5241]">
              <span>Talk to AI Listener</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Box 2: Need a Human Listener */}
          <button
            type="button"
            onClick={() => {
              setOpenSessionId(null);
              setHumanInitialTab('share');
              setView('human');
            }}
            className="group text-left bg-white border border-[#E7E2D8] hover:border-[#8E652B] rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-[#FBF6EE] border border-[#EFE1C9] text-[#8E652B] flex items-center justify-center shrink-0">
                  <Ear className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#8E652B] tabular-nums">
                  {onlineListenersCount} online
                </span>
              </div>

              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  Need a Listener
                </h2>
                <p className="text-xs text-[#5C6660] leading-relaxed">
                  Share anonymously with a real person via text or voice.
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#F0ECE3] flex items-center justify-between text-xs font-semibold text-[#1E2421]">
              <span>Find a Human Listener</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Box 3: Listen to Someone */}
          <button
            type="button"
            onClick={() => {
              setOpenSessionId(null);
              setHumanInitialTab('listen');
              setView('human');
            }}
            className="group text-left bg-white border border-[#E7E2D8] hover:border-[#8B484E] rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#8B484E] tabular-nums">
                  {peopleWaitingCount} waiting
                </span>
              </div>

              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  Listen to Someone
                </h2>
                <p className="text-xs text-[#5C6660] leading-relaxed">
                  Send warmth or sit quietly with someone — no application needed.
                </p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#F0ECE3] flex items-center justify-between text-xs font-semibold text-[#8B484E]">
              <span>Open Listening Board</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>

        {/* Compact Safety Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#5C6660]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>4-level safety & contact-info blocker active</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>Private AI chats are never shared with other users</span>
          </span>
        </div>
      </div>
    </div>
  );
};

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
  Sparkles,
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
  // SIGNED-OUT PREVIEW
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="text-xs font-medium text-[#2F5241]">
            Unsaid Listening Ecosystem · Everyone deserves to be heard.
          </p>
          <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#1E2421] leading-tight text-balance">
            Who would you like to talk to?
          </h1>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Choose between our calm, five-mode Unsaid AI Listener or an open anonymous
            space where real people can listen to each other, send warmth, and talk
            freely — with zero applications needed.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[#2F5241]">
                Option 1 · AI Listener
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                AI Listener
              </h2>
              <p className="text-sm text-[#4C5650] leading-relaxed">
                “I’m here to listen whenever you need a space to express yourself.”
              </p>
            </div>
            <ul className="text-xs text-[#5C6660] space-y-1.5">
              <li>• 5 modes: Just Listen, Understand Me, Help Me Decide, Encourage Me, Help Me Grow</li>
              <li>• Optional user-controlled AI Memory (off by default, deletable anytime)</li>
              <li>• Never pretends to be human, never diagnoses, never trains on your chats</li>
            </ul>
          </div>

          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-[#FBF6EE] border border-[#EFE1C9] text-[#8E652B] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[#8E652B]">
                Option 2 · Human Listener
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Human Listener
              </h2>
              <p className="text-sm text-[#4C5650] leading-relaxed">
                “Talk anonymously with another real person — or listen and send warmth to
                someone who needs to be heard.”
              </p>
            </div>
            <ul className="text-xs text-[#5C6660] space-y-1.5">
              <li>• Anyone can share or listen anonymously right away — no application needed</li>
              <li>• 100% anonymous aliases (e.g. SilentCloud_24) — zero real names or emails shown</li>
              <li>• Send warmth, chat in real time, strict contact-info blocker & crisis help</li>
            </ul>
          </div>
        </div>

        <div className="bg-white border border-[#E7E2D8] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#1E2421]">
              Sign in privately to enter Unsaid Listening Spaces
            </p>
            <p className="text-xs text-[#5C6660]">
              Your account is used solely for private age safety (18+), optional AI
              history, and safety protection — never shown to other people.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In to Continue</span>
            </button>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Need Crisis Help Now? (Free)</span>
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
      <div className="px-4 sm:px-6 py-8 sm:py-12">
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
  // MAIN LISTENING CHOICE HUB
  // =========================================================================
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-7">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <p className="text-xs font-medium text-[#2F5241]">
          Unsaid · Everyone deserves to be heard.
        </p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#1E2421] leading-tight text-balance">
          Who would you like to talk to?
        </h1>
        <p className="text-sm text-[#5C6660] leading-relaxed">
          Your anonymous alias is{' '}
          <span className="font-mono font-semibold text-[#2F5241]">
            {ageRecord.anonymousAlias}
          </span>
          . Talk with our calm AI Listener or connect anonymously with another real person
          — anyone here can both share and listen.
        </p>
      </div>

      {/* Live Resume Banner if Active Human Session or Incoming Request Exists */}
      {(activeHumanSessions.length > 0 || incomingForListener.length > 0) && (
        <div className="p-4 rounded-2xl bg-[#EAF0EC] border border-[#C9DBD0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageCircleHeart className="w-5 h-5 text-[#2F5241] shrink-0" />
            <div className="text-xs text-[#1F3A2D]">
              {incomingForListener.length > 0 ? (
                <p>
                  <strong>
                    {incomingForListener.length} anonymous{' '}
                    {incomingForListener.length === 1 ? 'person wants' : 'people want'}
                  </strong>{' '}
                  to chat with you right now.
                </p>
              ) : (
                <p>
                  You have{' '}
                  <strong>
                    {activeHumanSessions.length} active anonymous human{' '}
                    {activeHumanSessions.length === 1 ? 'chat' : 'chats'}
                  </strong>
                  .
                </p>
              )}
            </div>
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
                className="px-3.5 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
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
                className="px-3.5 py-2 rounded-xl bg-white border border-[#C9DBD0] text-[#1F3A2D] text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                View Requests
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Two-Option Choice Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* OPTION 1: AI LISTENER */}
        <article className="bg-white border border-[#E7E2D8] hover:border-[#2F5241]/60 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="w-12 h-12 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[#2F5241]">
                Option 1 · AI Listener
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
                AI Listener
              </h2>
              <p className="text-sm text-[#4C5650] leading-relaxed">
                “I’m here to listen whenever you need a space to express yourself.”
              </p>
            </div>

            <p className="text-xs text-[#3B5246] leading-relaxed">
              Just Listen · Understand Me · Help Me Decide · Encourage Me · Help Me Grow
            </p>

            <p className="text-xs text-[#6B756F] leading-relaxed">
              Available anytime · Switch modes mid-conversation · Optional user-controlled
              Memory (off by default) · Strictly private to your account.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setView('ai')}
            className="w-full py-3 px-4 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>Talk to AI Listener</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </article>

        {/* OPTION 2: OPEN ANONYMOUS HUMAN LISTENING */}
        <article className="bg-white border border-[#E7E2D8] hover:border-[#8E652B]/60 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="w-12 h-12 rounded-xl bg-[#FBF6EE] border border-[#EFE1C9] text-[#8E652B] flex items-center justify-center">
                <Ear className="w-5 h-5" />
              </span>
              <span className="text-xs font-medium text-[#8E652B]">
                Option 2 · Human Listener
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
                Human Listener
              </h2>
              <p className="text-sm text-[#4C5650] leading-relaxed">
                “Talk anonymously with another real person — or step in to listen and send
                warmth to someone who needs an ear.”
              </p>
            </div>

            <div className="text-xs text-[#4C5650] tabular-nums">
              <span>
                {onlineListenersCount}{' '}
                {onlineListenersCount === 1 ? 'person' : 'people'} open to listen
              </span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span>
                {peopleWaitingCount}{' '}
                {peopleWaitingCount === 1 ? 'soul' : 'souls'} waiting to be heard
              </span>
            </div>

            <p className="text-xs text-[#6B756F] leading-relaxed">
              No application required · Anonymous aliases on both sides · Send warmth,
              text & optional voice clips · Contact-info blocker active.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setOpenSessionId(null);
                setHumanInitialTab('share');
                setView('human');
              }}
              className="py-3 px-4 rounded-xl bg-[#1E2421] hover:bg-[#2F3733] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <span>Need a Listener</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenSessionId(null);
                setHumanInitialTab('listen');
                setView('human');
              }}
              className="py-3 px-4 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] hover:border-[#2F5241] text-[#1E2421] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Heart className="w-3.5 h-3.5 text-[#8B484E]" />
              <span>Listen to Someone</span>
            </button>
          </div>
        </article>
      </div>

      {/* Open Peer Listening Invitation Strip (Zero Application!) */}
      <div className="bg-[#F2F6F3] border border-[#DCE7DF] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            Anyone can be a kind listener — right now, anonymously
          </h3>
          <p className="text-xs text-[#4C5650] leading-relaxed">
            Just like sending warmth and kind words in the Meadow, you don’t need to
            apply or wait for approval. Open the listening board to send warmth or sit
            quietly with someone who wants to be heard.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setOpenSessionId(null);
            setHumanInitialTab('listen');
            setView('human');
          }}
          className="px-5 py-2.5 rounded-xl bg-white border border-[#C9DBD0] hover:border-[#2F5241] text-[#1F3A2D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span>Open Listening Board</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Safety & Ethics Footer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-[#5C6660]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2F5241]" />
            <span>4-level safety & crisis detection active</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-[#2F5241]" />
            <span>Private AI chats are never shown to other users</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="text-[#8B484E] font-medium hover:underline cursor-pointer"
        >
          Free Crisis Helplines (Tele-MANAS 14416 · 112 · 988)
        </button>
      </div>
    </div>
  );
};

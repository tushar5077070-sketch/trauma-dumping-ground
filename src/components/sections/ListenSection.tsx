import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Bot,
  Ear,
  HeartHandshake,
  Lock,
  LogIn,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AgeVerificationRecord,
  AiConversation,
  AiMemoryItem,
  AiMemorySettings,
  ListenerApplication,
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
  subscribeToOwnListenerApplication,
  subscribeToSeekerSessions,
} from '../../services/listeningFirestoreService';
import { AgeSafetyGateCard } from '../listening/AgeSafetyGateCard';
import { AiListenerChatView } from '../listening/AiListenerChatView';
import { HumanListenerFlowView } from '../listening/HumanListenerFlowView';
import { ListenerStudioView } from '../listening/ListenerStudioView';

interface ListenSectionProps {
  currentUser: User | null;
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
}

type ListenView = 'hub' | 'ai' | 'human' | 'become_listener';

export const ListenSection: React.FC<ListenSectionProps> = ({
  currentUser,
  onOpenSignIn,
  onOpenCrisisSupport,
}) => {
  const [view, setView] = useState<ListenView>('hub');
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);

  const [ageRecord, setAgeRecord] = useState<AgeVerificationRecord | null>(null);
  const [ageLoaded, setAgeLoaded] = useState(false);

  const [aiConversations, setAiConversations] = useState<AiConversation[]>([]);
  const [aiMemorySettings, setAiMemorySettings] =
    useState<AiMemorySettings | null>(null);
  const [aiMemories, setAiMemories] = useState<AiMemoryItem[]>([]);

  const [ownApplication, setOwnApplication] =
    useState<ListenerApplication | null>(null);
  const [publicListeners, setPublicListeners] = useState<PublicListenerCard[]>(
    []
  );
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
      setOwnApplication(null);
      setPublicListeners([]);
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
      subscribeToOwnListenerApplication(uid, setOwnApplication),
      subscribeToAvailablePublicListeners(setPublicListeners),
      subscribeToSeekerSessions(uid, setSeekerSessions),
      subscribeToListenerSessions(uid, setListenerSessions),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [currentUser]);

  const onlineApprovedCount = publicListeners.filter(
    (l) => l.isAvailable && l.listenerId !== currentUser?.uid
  ).length;

  const incomingForListener = listenerSessions.filter(
    (s) => s.status === 'requested'
  );
  const activeHumanSessions = [...seekerSessions, ...listenerSessions].filter(
    (s) => s.status === 'active'
  );

  // =========================================================================
  // SIGNED-OUT PREVIEW (Clear Choice Screen + Honest Sign-In + Free Crisis Help)
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2F5241]">
            Unsaid Listening Ecosystem · Everyone deserves to be heard.
          </p>
          <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#1E2421] leading-tight">
            Who would you like to talk to?
          </h1>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Choose between our calm, five-mode Unsaid AI Listener or an anonymous
            1-to-1 conversation with an approved human listener. We always keep AI and
            human listeners unmistakably separate.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-1 rounded-md bg-[#EAF0EC] text-[10px] font-semibold uppercase tracking-wider text-[#2F5241]">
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
              <span className="px-2.5 py-1 rounded-md bg-[#FBF6EE] text-[10px] font-semibold uppercase tracking-wider text-[#8E652B]">
                Option 2 · Human Listener
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Human Listener
              </h2>
              <p className="text-sm text-[#4C5650] leading-relaxed">
                “Talk to a real person who has been approved to listen and support.”
              </p>
            </div>
            <ul className="text-xs text-[#5C6660] space-y-1.5">
              <li>• 100% anonymous aliases (e.g. SilentCloud_24) — zero real names or emails shown</li>
              <li>• Every listener completes 6 training modules, scenario assessment, and approval</li>
              <li>• Strict contact-info blocker, text & optional voice clips (no video calling)</li>
            </ul>
          </div>
        </div>

        <div className="bg-white border border-[#E7E2D8] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#1E2421]">
              Sign in privately to enter Unsaid Listening Spaces
            </p>
            <p className="text-xs text-[#5C6660]">
              Your account is used solely for private age verification (18+), optional AI
              history, and safety protection — never shown to human listeners.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-semibold cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In to Continue</span>
            </button>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-semibold cursor-pointer"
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
  // 18+ AGE-SAFETY GATE (Required before AI or Human Listening)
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
  // SUB-VIEWS: AI LISTENER / HUMAN LISTENER / UNSAID LISTENERS STUDIO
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
        seekerSessions={seekerSessions}
        listenerSessions={listenerSessions}
        initialSessionId={openSessionId}
        onBack={() => {
          setOpenSessionId(null);
          setView('hub');
        }}
        onSwitchToAi={() => setView('ai')}
        onOpenBecomeListener={() => setView('become_listener')}
        onOpenCrisisSupport={onOpenCrisisSupport}
      />
    );
  }

  if (view === 'become_listener') {
    return (
      <ListenerStudioView
        userId={currentUser.uid}
        userAlias={ageRecord.anonymousAlias}
        application={ownApplication}
        listenerSessions={listenerSessions}
        onBack={() => setView('hub')}
        onOpenSession={(sid) => {
          setOpenSessionId(sid);
          setView('human');
        }}
      />
    );
  }

  // =========================================================================
  // MAIN LISTENING CHOICE HUB ("WHO WOULD YOU LIKE TO TALK TO?")
  // =========================================================================
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-7">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2F5241]">
          Unsaid · Everyone deserves to be heard.
        </p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#1E2421] leading-tight">
          Who would you like to talk to?
        </h1>
        <p className="text-sm text-[#5C6660] leading-relaxed">
          Your anonymous alias is{' '}
          <span className="font-mono font-semibold text-[#2F5241]">
            {ageRecord.anonymousAlias}
          </span>
          . Choose an AI Listener or a real approved Human Listener — both spaces are
          strictly distinct and protected by independent safety guardrails.
        </p>
      </div>

      {/* Live Resume Banner if Active Human Session or Incoming Listener Request Exists */}
      {(activeHumanSessions.length > 0 || incomingForListener.length > 0) && (
        <div className="p-4 rounded-2xl bg-[#EAF0EC] border border-[#C9DBD0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageCircleHeart className="w-5 h-5 text-[#2F5241] shrink-0" />
            <div className="text-xs text-[#1F3A2D]">
              {incomingForListener.length > 0 ? (
                <p>
                  <strong>
                    {incomingForListener.length} incoming listening{' '}
                    {incomingForListener.length === 1 ? 'request' : 'requests'}
                  </strong>{' '}
                  waiting in your Listener Dashboard.
                </p>
              ) : (
                <p>
                  You have{' '}
                  <strong>{activeHumanSessions.length} active anonymous human session</strong>.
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
                  setView('human');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#2F5241] text-white text-xs font-semibold cursor-pointer"
              >
                Resume Chat
              </button>
            )}
            {incomingForListener.length > 0 && (
              <button
                type="button"
                onClick={() => setView('become_listener')}
                className="px-3.5 py-1.5 rounded-lg bg-white border border-[#C9DBD0] text-[#1F3A2D] text-xs font-semibold cursor-pointer"
              >
                Open Listener Dashboard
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
              <span className="px-2.5 py-1 rounded-md bg-[#EAF0EC] text-[10px] font-semibold uppercase tracking-wider text-[#2F5241]">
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

            <div className="flex flex-wrap gap-1.5 text-[11px] text-[#3B5246]">
              {[
                'Just Listen',
                'Understand Me',
                'Help Me Decide',
                'Encourage Me',
                'Help Me Grow',
              ].map((mode) => (
                <span
                  key={mode}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8]"
                >
                  {mode}
                </span>
              ))}
            </div>

            <p className="text-xs text-[#6B756F] leading-relaxed">
              Available anytime · Switch modes mid-conversation · Optional user-controlled
              Memory (off by default) · Private to your account only.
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

        {/* OPTION 2: HUMAN LISTENER */}
        <article className="bg-white border border-[#E7E2D8] hover:border-[#8E652B]/60 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="w-12 h-12 rounded-xl bg-[#FBF6EE] border border-[#EFE1C9] text-[#8E652B] flex items-center justify-center">
                <Ear className="w-5 h-5" />
              </span>
              <span className="px-2.5 py-1 rounded-md bg-[#FBF6EE] text-[10px] font-semibold uppercase tracking-wider text-[#8E652B]">
                Option 2 · Human Listener
              </span>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
                Human Listener
              </h2>
              <p className="text-sm text-[#4C5650] leading-relaxed">
                “Talk to a real person who has been approved to listen and support.”
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] text-xs text-[#4C5650]">
              <span
                className={`w-2 h-2 rounded-full ${
                  onlineApprovedCount > 0 ? 'bg-emerald-500' : 'bg-stone-400'
                }`}
              />
              <span>
                {onlineApprovedCount > 0
                  ? `${onlineApprovedCount} approved human ${
                      onlineApprovedCount === 1 ? 'listener' : 'listeners'
                    } online right now`
                  : 'No human listeners online right now (honest live status)'}
              </span>
            </div>

            <p className="text-xs text-[#6B756F] leading-relaxed">
              Anonymous aliases on both sides · Strict contact-info blocker · Text &
              optional in-app voice messages · Report, block & crisis help one tap away.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpenSessionId(null);
              setView('human');
            }}
            className="w-full py-3 px-4 rounded-xl bg-[#1E2421] hover:bg-[#2F3733] text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>Find a Human Listener</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </article>
      </div>

      {/* UNSAID LISTENERS — Be the person who listens */}
      <div className="bg-[#F2F6F3] border border-[#DCE7DF] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2F5241]">
            <UserCheck className="w-3.5 h-3.5" />
            <span>UNSAID LISTENERS — Be the person who listens.</span>
          </div>
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            {ownApplication?.approvalStatus === 'approved'
              ? `Listener Dashboard (${ownApplication.isAvailable ? 'Online' : 'Offline'})`
              : ownApplication
                ? 'Continue Your Unsaid Listener Application & Training'
                : 'Become an Approved Unsaid Human Listener'}
          </h3>
          <p className="text-xs text-[#4C5650] leading-relaxed">
            Open to empathetic college students, working professionals, volunteers, and
            community members (18+). Complete 6 short listening modules, pass a scenario
            assessment, accept the Code of Conduct, and get approved to hold safe
            anonymous space for others.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setView('become_listener')}
          className="px-5 py-2.5 rounded-xl bg-white border border-[#C9DBD0] hover:border-[#2F5241] text-[#1F3A2D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <span>
            {ownApplication?.approvalStatus === 'approved'
              ? 'Open Listener Dashboard'
              : ownApplication
                ? 'Continue Onboarding'
                : 'Apply to Listen'}
          </span>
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
            <span>Private AI chats are never shown to human listeners</span>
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

import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Ear,
  Heart,
  HeartHandshake,
  Lock,
  LogIn,
  MessageCircleHeart,
  ShieldCheck,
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
  const [humanInitialTab, setHumanInitialTab] = useState<
    'listen' | 'share' | 'chats'
  >('share');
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

  if (!currentUser) {
    return (
      <div className="px-5 sm:px-8 py-10 sm:py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA] leading-tight">
              A quiet space to talk it through
            </h2>
            <p className="text-sm text-[#A9A0BE] max-w-xl leading-relaxed">
              Start with our private AI Listener anytime — it listens without judging
              and adapts naturally to what you need.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="self-start sm:self-auto h-9 px-3.5 rounded-xl bg-[rgba(253,164,175,0.08)] hover:bg-[rgba(253,164,175,0.14)] border border-[rgba(253,164,175,0.22)] text-[#FECDD3] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Free Crisis Help</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.22)] p-5 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[rgba(139,92,246,0.18)] text-[#DDD6FE] flex items-center justify-center">
              <MessageCircleHeart className="w-5 h-5" />
            </span>
            <h3 className="text-sm font-semibold text-[#F3F0FA]">
              AI Listener
            </h3>
            <p className="text-xs text-[#B1A8C5] leading-relaxed">
              Private, calm conversation with voice-to-text support and opt-in memory.
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-5 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-white/[0.04] text-[#C4B5FD] flex items-center justify-center">
              <Ear className="w-5 h-5" />
            </span>
            <h3 className="text-sm font-semibold text-[#F3F0FA]">
              Need a Listener
            </h3>
            <p className="text-xs text-[#958CB0] leading-relaxed">
              Reach out anonymously when you prefer a real person sitting with you.
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-5 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-white/[0.04] text-[#FDA4AF] flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </span>
            <h3 className="text-sm font-semibold text-[#F3F0FA]">
              Listen to Someone
            </h3>
            <p className="text-xs text-[#958CB0] leading-relaxed">
              Offer quiet presence and warmth anonymously to another member.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-[rgba(196,181,253,0.12)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-[#A9A0BE] leading-relaxed">
            Sign in privately for 18+ safety confirmation and anonymous access. Your real name is never shown.
          </p>
          <button
            type="button"
            onClick={onOpenSignIn}
            className="unsaid-btn-primary h-10 px-5 text-xs shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In to Continue</span>
          </button>
        </div>
      </div>
    );
  }

  if (!ageLoaded) {
    return (
      <div className="px-5 py-16 text-center text-xs text-[#958CB0]">
        Preparing your private listening space...
      </div>
    );
  }

  if (!ageRecord || ageRecord.status !== 'adult_18_plus') {
    return (
      <div className="px-4 sm:px-8 py-8 sm:py-10">
        <AgeSafetyGateCard
          userId={currentUser.uid}
          existingRecord={ageRecord}
          onOpenCrisisSupport={onOpenCrisisSupport}
        />
      </div>
    );
  }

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

  return (
    <div className="px-5 sm:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs text-[#8D84A5]">
            Alias:{' '}
            <span className="font-mono text-[#C4B5FD]">
              {ageRecord.anonymousAlias}
            </span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>Private & 18+ safe</span>
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA] leading-tight">
            How would you like to be heard?
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="self-start sm:self-auto text-xs font-medium text-[#FDA4AF] hover:text-[#FFE4E6] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[36px]"
        >
          <HeartHandshake className="w-3.5 h-3.5" />
          <span>Helplines (14416 · 112 · 988)</span>
        </button>
      </div>

      {/* Live Resume Strip */}
      {(activeHumanSessions.length > 0 || incomingForListener.length > 0) && (
        <div className="px-4 py-3 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.22)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#EDE9FE]">
            <MessageCircleHeart className="w-4 h-4 text-[#C4B5FD] shrink-0" />
            {incomingForListener.length > 0 ? (
              <span>
                <strong className="tabular-nums">
                  {incomingForListener.length}
                </strong>{' '}
                {incomingForListener.length === 1 ? 'person wants' : 'people want'}{' '}
                to chat with you now
              </span>
            ) : (
              <span>
                <strong className="tabular-nums">
                  {activeHumanSessions.length}
                </strong>{' '}
                active {activeHumanSessions.length === 1 ? 'session' : 'sessions'}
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
                className="unsaid-btn-primary h-8 px-3 text-xs"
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
                className="unsaid-btn-secondary h-8 px-3 text-xs"
              >
                View Requests
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary AI Listener Card + Secondary Human Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <button
          type="button"
          onClick={() => setView('ai')}
          className="lg:col-span-6 group text-left rounded-2xl bg-gradient-to-br from-[rgba(139,92,246,0.16)] via-[rgba(139,92,246,0.06)] to-transparent border border-[rgba(196,181,253,0.28)] hover:border-[rgba(196,181,253,0.5)] p-6 flex flex-col justify-between gap-6 transition-all cursor-pointer"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="w-11 h-11 rounded-xl bg-[rgba(139,92,246,0.24)] border border-[rgba(196,181,253,0.3)] text-[#EDE9FE] flex items-center justify-center">
                <MessageCircleHeart className="w-5 h-5" />
              </span>
              <span className="text-xs text-[#C4B5FD]">Always here</span>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
                AI Listener
              </h3>
              <p className="text-sm text-[#CFC6E4] leading-relaxed">
                A calm, private companion that listens without pressure, senses what you need, and supports voice-to-text typing.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[rgba(196,181,253,0.16)] text-xs font-semibold text-[#EDE9FE]">
            <span>Open AI Listener</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          <button
            type="button"
            onClick={() => {
              setOpenSessionId(null);
              setHumanInitialTab('share');
              setView('human');
            }}
            className="group text-left rounded-2xl bg-white/[0.025] hover:bg-white/[0.045] border border-[rgba(196,181,253,0.12)] hover:border-[rgba(196,181,253,0.28)] p-5 flex items-center justify-between gap-4 transition-all cursor-pointer"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/[0.04] text-[#C4B5FD] flex items-center justify-center shrink-0">
                <Ear className="w-5 h-5" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[#F3F0FA]">
                    Need a Listener
                  </h3>
                  <span className="text-[11px] text-[#8D84A5] tabular-nums">
                    · {onlineListenersCount} online
                  </span>
                </div>
                <p className="text-xs text-[#958CB0] leading-relaxed">
                  Share anonymously with a real person via text or voice.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#958CB0] group-hover:text-[#EDE9FE] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenSessionId(null);
              setHumanInitialTab('listen');
              setView('human');
            }}
            className="group text-left rounded-2xl bg-white/[0.025] hover:bg-white/[0.045] border border-[rgba(196,181,253,0.12)] hover:border-[rgba(253,164,175,0.28)] p-5 flex items-center justify-between gap-4 transition-all cursor-pointer"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[rgba(253,164,175,0.08)] text-[#FDA4AF] flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-[#F3F0FA]">
                    Listen to Someone
                  </h3>
                  <span className="text-[11px] text-[#8D84A5] tabular-nums">
                    · {peopleWaitingCount} waiting
                  </span>
                </div>
                <p className="text-xs text-[#958CB0] leading-relaxed">
                  Send warmth or sit quietly with someone anonymously.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#958CB0] group-hover:text-[#FECDD3] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>

      {/* Compact Safety Line */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[rgba(196,181,253,0.08)] text-[11px] text-[#8D84A5]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>Safety & contact-info filtering active</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>Private AI chats are never shared with other users</span>
        </span>
      </div>
    </div>
  );
};

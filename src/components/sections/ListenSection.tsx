import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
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
} from '../../types/listening';
import {
  subscribeToAgeVerification,
  subscribeToAiConversations,
  subscribeToAiMemories,
  subscribeToAiMemorySettings,
} from '../../services/listeningFirestoreService';
import { AgeSafetyGateCard } from '../listening/AgeSafetyGateCard';
import { AiListenerChatView } from '../listening/AiListenerChatView';

interface ListenSectionProps {
  currentUser: User | null;
  onOpenSignIn: () => void;
  onOpenCrisisSupport: () => void;
  onOpenConnect?: () => void;
}

export const ListenSection: React.FC<ListenSectionProps> = ({
  currentUser,
  onOpenSignIn,
  onOpenCrisisSupport,
  onOpenConnect,
}) => {
  const [ageRecord, setAgeRecord] = useState<AgeVerificationRecord | null>(null);
  const [ageLoaded, setAgeLoaded] = useState(false);

  const [aiConversations, setAiConversations] = useState<AiConversation[]>([]);
  const [aiMemorySettings, setAiMemorySettings] =
    useState<AiMemorySettings | null>(null);
  const [aiMemories, setAiMemories] = useState<AiMemoryItem[]>([]);

  useEffect(() => {
    if (!currentUser) {
      setAgeRecord(null);
      setAgeLoaded(false);
      setAiConversations([]);
      setAiMemorySettings(null);
      setAiMemories([]);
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
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="px-5 sm:px-8 py-10 sm:py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3F0FA] leading-tight">
              AI Listener — calm, non-judgmental space
            </h2>
            <p className="text-sm text-[#A9A0BE] max-w-xl leading-relaxed">
              Share thoughts freely in English, Hindi, or Hinglish. The AI Listener
              listens with warmth, never forces advice, and is transparent about
              being AI — not a human therapist.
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.22)] p-5 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-[rgba(139,92,246,0.18)] text-[#DDD6FE] flex items-center justify-center">
              <MessageCircleHeart className="w-5 h-5" />
            </span>
            <h3 className="text-sm font-semibold text-[#F3F0FA]">
              Private AI Listener
            </h3>
            <p className="text-xs text-[#B1A8C5] leading-relaxed">
              Always available for quiet reflection, optional voice-to-text, and
              user-controlled memory you can inspect, edit, or turn off anytime.
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] p-5 space-y-2.5">
            <span className="w-10 h-10 rounded-xl bg-white/[0.04] text-[#C4B5FD] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </span>
            <h3 className="text-sm font-semibold text-[#F3F0FA]">
              Meaningful human connections
            </h3>
            <p className="text-xs text-[#958CB0] leading-relaxed">
              Prefer talking with a real person? Open-pool anonymous listener rooms
              have been replaced by mutual-consent friendships inside Connect.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-[rgba(196,181,253,0.12)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-[#A9A0BE] leading-relaxed">
            Sign in privately for 18+ safety confirmation and access to your
            conversations. Your real name, photo, and email are never shown.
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
        Preparing your private AI Listener space...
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

  return (
    <div className="space-y-0">
      <AiListenerChatView
        userId={currentUser.uid}
        conversations={aiConversations}
        memorySettings={aiMemorySettings}
        memories={aiMemories}
        onOpenCrisisSupport={onOpenCrisisSupport}
        onOpenConnect={onOpenConnect}
      />

      <div className="px-4 sm:px-6 pb-5 pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(196,181,253,0.08)] text-[11px] text-[#8D84A5]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>AI Listener is not a human therapist or emergency service</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>Strictly private to your account · Never shared with other users</span>
        </span>
      </div>
    </div>
  );
};

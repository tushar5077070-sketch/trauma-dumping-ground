import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Clock,
  Ear,
  Flag,
  Heart,
  HeartHandshake,
  Loader2,
  MessageCircleHeart,
  Mic,
  MicOff,
  PhoneOff,
  Power,
  RefreshCw,
  Send,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import {
  LISTENER_LANGUAGES,
  LISTENER_TOPICS,
  type AgeVerificationRecord,
  type ListeningCommunicationMode,
  type ListeningSession,
  type PublicListenerCard,
  type SessionMessage,
} from '../../types/listening';
import {
  blockParticipantUid,
  createListeningSessionRequest,
  createOpenListeningRequest,
  endListeningSession,
  joinOpenListeningRequest,
  respondToSessionRequest,
  rotateAnonymousAlias,
  sendSessionMessage,
  sendWarmthToListeningSession,
  submitSafetyIncident,
  submitSessionFeedback,
  subscribeToSessionMessages,
  toggleOpenPeerListenerAvailability,
  updateSessionTypingHeartbeat,
} from '../../services/listeningFirestoreService';
import type { SafetyCategory, SafetyLevel } from '../../utils/listeningSafetyEngine';

interface HumanListenerFlowViewProps {
  userId: string;
  ageVerification: AgeVerificationRecord;
  availableListeners: PublicListenerCard[];
  openRequests: ListeningSession[];
  seekerSessions: ListeningSession[];
  listenerSessions: ListeningSession[];
  initialTab?: 'listen' | 'share' | 'chats';
  initialSessionId?: string | null;
  onBack: () => void;
  onSwitchToAi: () => void;
  onOpenCrisisSupport: () => void;
}

type HumanTab = 'listen' | 'share' | 'chats';

export const HumanListenerFlowView: React.FC<HumanListenerFlowViewProps> = ({
  userId,
  ageVerification,
  availableListeners,
  openRequests,
  seekerSessions,
  listenerSessions,
  initialTab = 'listen',
  initialSessionId,
  onBack,
  onSwitchToAi,
  onOpenCrisisSupport,
}) => {
  const [activeTab, setActiveTab] = useState<HumanTab>(initialTab);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    initialSessionId || null
  );

  // Share / Ask for Listener form state
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [filterLanguage, setFilterLanguage] = useState('Any');
  const [selectedTopic, setSelectedTopic] = useState(LISTENER_TOPICS[0]);
  const [openingNote, setOpeningNote] = useState('');
  const [commMode, setCommMode] = useState<ListeningCommunicationMode>('text');
  const [postingOpenRequest, setPostingOpenRequest] = useState(false);
  const [requestingListenerId, setRequestingListenerId] = useState<string | null>(
    null
  );
  const [joiningSessionId, setJoiningSessionId] = useState<string | null>(null);
  const [warmthSentIds, setWarmthSentIds] = useState<Record<string, boolean>>({});
  const [rotatingAlias, setRotatingAlias] = useState(false);

  // 1-tap open availability state (zero application required!)
  const ownPublicCard = useMemo(
    () => availableListeners.find((l) => l.listenerId === userId) || null,
    [availableListeners, userId]
  );
  const [listenerBioDraft, setListenerBioDraft] = useState(
    ownPublicCard?.shortBio ||
      'Here to listen calmly, anonymously, and without judgment.'
  );
  const [listenerLanguageDraft, setListenerLanguageDraft] = useState(
    ownPublicCard?.languages?.[0] || 'English'
  );
  const [listenerVoiceDraft, setListenerVoiceDraft] = useState(
    ownPublicCard ? ownPublicCard.supportsAudio : true
  );
  const [showAvailabilityPrefs, setShowAvailabilityPrefs] = useState(false);
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  useEffect(() => {
    if (ownPublicCard) {
      setListenerBioDraft(
        ownPublicCard.shortBio ||
          'Here to listen calmly, anonymously, and without judgment.'
      );
      if (ownPublicCard.languages[0]) {
        setListenerLanguageDraft(ownPublicCard.languages[0]);
      }
      setListenerVoiceDraft(ownPublicCard.supportsAudio);
    }
  }, [ownPublicCard]);

  useEffect(() => {
    if (initialSessionId) {
      setSelectedSessionId(initialSessionId);
    }
  }, [initialSessionId]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // All sessions involving this user (as seeker OR listener)
  const allUserSessions = useMemo(() => {
    const map = new Map<string, ListeningSession>();
    [...seekerSessions, ...listenerSessions].forEach((s) =>
      map.set(s.sessionId, s)
    );
    return Array.from(map.values()).sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
    );
  }, [seekerSessions, listenerSessions]);

  const activeSession = useMemo(() => {
    if (!selectedSessionId) return null;
    return (
      allUserSessions.find((s) => s.sessionId === selectedSessionId) || null
    );
  }, [allUserSessions, selectedSessionId]);

  // Real-time messages for active session
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendingWarmthInChat, setSendingWarmthInChat] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [safetyAlertBanner, setSafetyAlertBanner] = useState<{
    level: SafetyLevel;
    message: string;
  } | null>(null);

  // Optional in-app voice message controls (explicit user consent, NO background recording)
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const cancelAudioRef = useRef(false);
  const lastTypingSentRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Report modal
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState<SafetyCategory>(
    'harassment_or_bullying'
  );
  const [reportSeverity, setReportSeverity] =
    useState<SafetyLevel>('level_2_distress');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);

  // Post-session optional feedback
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [feedbackSaved, setFeedbackSaved] = useState(false);

  useEffect(() => {
    if (
      !activeSession ||
      activeSession.status === 'open' ||
      activeSession.status === 'requested' ||
      activeSession.status === 'declined'
    ) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToSessionMessages(activeSession.sessionId, (loaded) => {
      setMessages(loaded);
      const urgent = [...loaded]
        .reverse()
        .find(
          (m) =>
            m.safetyLevel === 'level_4_immediate_danger' ||
            m.safetyLevel === 'level_3_crisis'
        );
      if (urgent) {
        setSafetyAlertBanner({
          level: urgent.safetyLevel,
          message:
            urgent.safetyLevel === 'level_4_immediate_danger'
              ? 'Immediate safety priority detected. Please call emergency services (112 / 911) or Tele-MANAS (14416) right now.'
              : 'Potential crisis language appeared in this conversation. Free human crisis support (Tele-MANAS 14416 / 988) is available immediately.',
        });
      }
    });
    return () => unsub();
  }, [activeSession]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Other people currently waiting for a listener on the open board
  const visibleOpenRequests = useMemo(() => {
    return openRequests.filter((req) => {
      if (req.seekerUid === userId) return false;
      if (ageVerification.blockedUids.includes(req.seekerUid)) return false;
      if (filterLanguage !== 'Any' && req.language !== filterLanguage) return false;
      return true;
    });
  }, [openRequests, userId, ageVerification.blockedUids, filterLanguage]);

  // Direct incoming requests sent specifically to this user while toggled Available
  const incomingDirectRequests = useMemo(
    () => listenerSessions.filter((s) => s.status === 'requested'),
    [listenerSessions]
  );

  // Other peers who toggled "I'm Available to Listen"
  const onlinePeerListeners = useMemo(() => {
    return availableListeners.filter((l) => {
      if (!l.isAvailable) return false;
      if (l.listenerId === userId) return false;
      if (ageVerification.blockedUids.includes(l.listenerId)) return false;
      if (l.ageGroup !== 'adult_18_plus') return false;
      return true;
    });
  }, [availableListeners, userId, ageVerification.blockedUids]);

  const openAndActiveChats = useMemo(
    () =>
      allUserSessions.filter(
        (s) =>
          s.status === 'active' || s.status === 'open' || s.status === 'requested'
      ),
    [allUserSessions]
  );

  const pastChats = useMemo(
    () =>
      allUserSessions.filter(
        (s) =>
          s.status === 'ended' || s.status === 'blocked' || s.status === 'declined'
      ),
    [allUserSessions]
  );

  const handleToggleMyAvailability = async (nextAvailable: boolean) => {
    setTogglingAvailability(true);
    setErrorBanner('');
    try {
      await toggleOpenPeerListenerAvailability({
        userId,
        anonymousAlias: ageVerification.anonymousAlias,
        isAvailable: nextAvailable,
        shortBio: listenerBioDraft,
        languages: [listenerLanguageDraft],
        topics: LISTENER_TOPICS.slice(0, 6),
        supportsText: true,
        supportsAudio: listenerVoiceDraft,
        completedSessionsCount: ownPublicCard?.completedSessionsCount || 0,
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Unable to update your listening availability right now.'
      );
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleCreateOpenRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostingOpenRequest(true);
    setErrorBanner('');
    try {
      const sid = await createOpenListeningRequest({
        seekerUid: userId,
        seekerAlias: ageVerification.anonymousAlias,
        seekerAgeStatus: ageVerification.status,
        language: selectedLanguage,
        topic: selectedTopic,
        openingNote,
        communicationMode: commMode,
      });
      setOpeningNote('');
      setSelectedSessionId(sid);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Unable to open an anonymous listening space right now.'
      );
    } finally {
      setPostingOpenRequest(false);
    }
  };

  const handleJoinOpenRequest = async (req: ListeningSession) => {
    setJoiningSessionId(req.sessionId);
    setErrorBanner('');
    try {
      await joinOpenListeningRequest({
        sessionId: req.sessionId,
        listenerUid: userId,
        listenerAlias: ageVerification.anonymousAlias,
      });
      setSelectedSessionId(req.sessionId);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Someone else may have already joined to listen to this person.'
      );
    } finally {
      setJoiningSessionId(null);
    }
  };

  const handleSendWarmthCard = async (sessionId: string) => {
    if (warmthSentIds[sessionId]) return;
    setWarmthSentIds((prev) => ({ ...prev, [sessionId]: true }));
    try {
      await sendWarmthToListeningSession(sessionId);
    } catch {
      setWarmthSentIds((prev) => ({ ...prev, [sessionId]: false }));
    }
  };

  const handleDirectRequest = async (listener: PublicListenerCard) => {
    setRequestingListenerId(listener.listenerId);
    setErrorBanner('');
    try {
      const lang = listener.languages[0] || selectedLanguage || 'English';
      const sid = await createListeningSessionRequest({
        seekerUid: userId,
        seekerAlias: ageVerification.anonymousAlias,
        seekerAgeStatus: ageVerification.status,
        blockedUids: ageVerification.blockedUids,
        listener,
        language: lang,
        topic: selectedTopic,
        openingNote,
        communicationMode:
          commMode === 'audio' && !listener.supportsAudio ? 'text' : commMode,
      });
      setOpeningNote('');
      setSelectedSessionId(sid);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Unable to start a chat with this listener right now.'
      );
    } finally {
      setRequestingListenerId(null);
    }
  };

  const handleRotateAlias = async () => {
    setRotatingAlias(true);
    setErrorBanner('');
    try {
      const nextAlias = await rotateAnonymousAlias(userId, ageVerification);
      if (ownPublicCard?.isAvailable) {
        await toggleOpenPeerListenerAvailability({
          userId,
          anonymousAlias: nextAlias,
          isAvailable: true,
          shortBio: ownPublicCard.shortBio,
          languages: ownPublicCard.languages,
          topics: ownPublicCard.topics,
          supportsText: ownPublicCard.supportsText,
          supportsAudio: ownPublicCard.supportsAudio,
          completedSessionsCount: ownPublicCard.completedSessionsCount,
        });
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to refresh alias.'
      );
    } finally {
      setRotatingAlias(false);
    }
  };

  // =========================================================================
  // LIVE ANONYMOUS CONVERSATION OR WAITING ROOM
  // =========================================================================
  if (activeSession) {
    const myRole: 'seeker' | 'listener' =
      activeSession.seekerUid === userId ? 'seeker' : 'listener';
    const myAlias =
      myRole === 'seeker'
        ? activeSession.seekerAlias
        : activeSession.listenerAlias;
    const otherAlias =
      myRole === 'seeker'
        ? activeSession.listenerAlias
        : activeSession.seekerAlias;
    const otherUid =
      myRole === 'seeker'
        ? activeSession.listenerUid
        : activeSession.seekerUid;

    const otherTypingMs =
      myRole === 'seeker'
        ? activeSession.listenerTypingAtMs
        : activeSession.seekerTypingAtMs;
    const isOtherTyping =
      activeSession.status === 'active' &&
      otherTypingMs > 0 &&
      Date.now() - otherTypingMs < 6000;

    const handleTextChange = (val: string) => {
      setDraft(val);
      const now = Date.now();
      if (
        activeSession.status === 'active' &&
        now - lastTypingSentRef.current > 3500
      ) {
        lastTypingSentRef.current = now;
        updateSessionTypingHeartbeat(activeSession.sessionId, myRole);
      }
    };

    const handleSendText = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.trim() || sending || activeSession.status !== 'active') return;
      setSending(true);
      setErrorBanner('');
      const toSend = draft.trim();
      setDraft('');
      try {
        const res = await sendSessionMessage({
          sessionId: activeSession.sessionId,
          senderUid: userId,
          senderRole: myRole,
          senderAlias: myAlias,
          messageType: 'text',
          content: toSend,
        });
        if (
          res.safetyLevel === 'level_3_crisis' ||
          res.safetyLevel === 'level_4_immediate_danger'
        ) {
          setSafetyAlertBanner({
            level: res.safetyLevel,
            message: res.guidanceMessage,
          });
        }
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? err.message
            : 'Message could not be delivered.'
        );
        setDraft(toSend);
      } finally {
        setSending(false);
      }
    };

    const handleSendWarmthInChat = async () => {
      if (sendingWarmthInChat || activeSession.status !== 'active') return;
      setSendingWarmthInChat(true);
      setErrorBanner('');
      try {
        await Promise.all([
          sendSessionMessage({
            sessionId: activeSession.sessionId,
            senderUid: userId,
            senderRole: myRole,
            senderAlias: myAlias,
            messageType: 'warmth',
            content: 'Sent a wave of quiet warmth',
          }),
          sendWarmthToListeningSession(activeSession.sessionId),
        ]);
      } catch (err) {
        setErrorBanner(
          err instanceof Error ? err.message : 'Unable to send warmth right now.'
        );
      } finally {
        setSendingWarmthInChat(false);
      }
    };

    const startVoiceClip = async () => {
      if (recordingAudio || activeSession.status !== 'active') return;
      setErrorBanner('');
      cancelAudioRef.current = false;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        setRecordSeconds(0);
        setMicMuted(false);

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          if (recordTimerRef.current) {
            window.clearInterval(recordTimerRef.current);
            recordTimerRef.current = null;
          }
          stream.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
          setRecordingAudio(false);

          if (cancelAudioRef.current) return;
          const blob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          if (blob.size < 400) return;

          setSending(true);
          try {
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(String(reader.result || ''));
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            await sendSessionMessage({
              sessionId: activeSession.sessionId,
              senderUid: userId,
              senderRole: myRole,
              senderAlias: myAlias,
              messageType: 'voice',
              content: 'Shared an anonymous voice message',
              audioDataUrl: dataUrl,
              audioDurationSeconds: Math.max(1, recordSeconds),
            });
          } catch (err) {
            setErrorBanner(
              err instanceof Error
                ? err.message
                : 'Unable to send voice message.'
            );
          } finally {
            setSending(false);
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setRecordingAudio(true);
        recordTimerRef.current = window.setInterval(() => {
          setRecordSeconds((prev) => {
            if (prev >= 24 && mediaRecorderRef.current?.state === 'recording') {
              mediaRecorderRef.current.stop();
            }
            return prev + 1;
          });
        }, 1000);
      } catch {
        setErrorBanner(
          'Microphone permission was denied or unavailable. You can continue using anonymous text chat.'
        );
      }
    };

    const stopVoiceClip = (cancel: boolean) => {
      cancelAudioRef.current = cancel;
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };

    const toggleMicMute = () => {
      if (!mediaStreamRef.current) return;
      const nextMuted = !micMuted;
      mediaStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
      setMicMuted(nextMuted);
    };

    const handleBlockUser = async () => {
      if (otherUid && otherUid !== 'open_pool') {
        await blockParticipantUid(userId, ageVerification, otherUid);
      }
      await endListeningSession(activeSession.sessionId, myRole, true);
      await submitSafetyIncident({
        reporterUid: userId,
        reporterAlias: myAlias,
        targetType: 'human_session',
        targetId: activeSession.sessionId,
        category: 'harassment_or_bullying',
        severity: 'level_2_distress',
        description: `Participant ${myAlias} blocked ${otherAlias} and ended session immediately.`,
      });
    };

    const handleReportSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      await submitSafetyIncident({
        reporterUid: userId,
        reporterAlias: myAlias,
        targetType: 'human_session',
        targetId: activeSession.sessionId,
        category: reportCategory,
        severity: reportSeverity,
        description:
          reportDetails.trim() ||
          `Safety concern reported inside session ${activeSession.sessionId}.`,
      });
      setReportSubmitted(true);
      setReportDetails('');
    };

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
        {/* Session Header */}
        <div className="bg-white border border-[#E7E2D8] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedSessionId(null)}
              className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] text-[#4C5650] hover:text-[#1E2421] cursor-pointer"
              aria-label="Back to Human Listening"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                {activeSession.status === 'open'
                  ? 'Waiting for an Anonymous Listener'
                  : otherAlias}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C6660] mt-0.5">
                <span>
                  You are <strong className="font-mono text-[#1E2421]">{myAlias}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeSession.topic}</span>
                <span aria-hidden="true">·</span>
                <span>{activeSession.language}</span>
                {(activeSession.warmthCount || 0) > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#8B484E] font-medium tabular-nums">
                      {activeSession.warmthCount} warmth
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Crisis Help</span>
            </button>
            {activeSession.status !== 'open' && (
              <button
                type="button"
                onClick={() => {
                  setReportSubmitted(false);
                  setReportModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#8B484E] text-xs font-medium text-[#5C6660] cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Report</span>
              </button>
            )}
            {activeSession.status === 'active' && (
              <>
                <button
                  type="button"
                  onClick={handleBlockUser}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#8B484E] text-xs font-medium text-[#8B484E] cursor-pointer whitespace-nowrap"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Block</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    endListeningSession(activeSession.sessionId, myRole, false)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8B484E] hover:bg-[#733A3F] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>End</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Privacy Guard Reminder */}
        <div className="px-4 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7DF] text-[11px] text-[#2B4337]">
          <strong>Anonymous & Protected:</strong> Neither person can see real names or
          emails. Sharing phone numbers, emails, or social handles is automatically
          blocked.
        </div>

        {/* Crisis Safety Banner */}
        {safetyAlertBanner && (
          <div className="p-3.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6F3339]">
            <div className="flex items-start gap-2 flex-1">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{safetyAlertBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="px-3 py-1.5 rounded-lg bg-[#8B484E] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              Tele-MANAS 14416 / Helplines
            </button>
          </div>
        )}

        {/* Waiting Room (Open Pool OR Direct Request) */}
        {(activeSession.status === 'open' || activeSession.status === 'requested') && (
          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF0EC] text-[#2F5241] flex items-center justify-center mx-auto">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                {activeSession.status === 'open'
                  ? 'Your anonymous space is live on the listening board'
                  : `Waiting for ${activeSession.listenerAlias} to join...`}
              </h3>
              <p className="text-xs text-[#5C6660] max-w-md mx-auto leading-relaxed">
                {activeSession.status === 'open'
                  ? 'Anyone in the community can send you warmth or tap “Listen & Chat” right now. Your private room will open automatically the moment someone joins.'
                  : 'Your anonymous chat invitation has been sent. You will enter the live conversation as soon as they accept.'}
              </p>
              {activeSession.openingNote && (
                <p className="text-xs italic text-[#3B4740] max-w-md mx-auto pt-1">
                  “{activeSession.openingNote}”
                </p>
              )}
              {(activeSession.warmthCount || 0) > 0 && (
                <p className="text-xs font-medium text-[#8B484E] pt-1">
                  {activeSession.warmthCount}{' '}
                  {activeSession.warmthCount === 1
                    ? 'kind soul has sent you warmth'
                    : 'kind souls have sent you warmth'}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onSwitchToAi}
                className="px-4 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                Talk to AI Listener While Waiting
              </button>
              <button
                type="button"
                onClick={async () => {
                  await endListeningSession(activeSession.sessionId, myRole, false);
                  setSelectedSessionId(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD7CB] text-xs font-medium text-[#5C6660] cursor-pointer whitespace-nowrap"
              >
                Close Request
              </button>
            </div>
          </div>
        )}

        {/* Declined State */}
        {activeSession.status === 'declined' && (
          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-3">
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              {activeSession.listenerAlias} wasn’t free just now.
            </h3>
            <p className="text-xs text-[#5C6660]">
              You can post an open listening request so anyone available can join, or
              chat with the Unsaid AI Listener right away.
            </p>
            <div className="flex justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedSessionId(null);
                  setActiveTab('share');
                }}
                className="px-4 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs font-medium text-[#1E2421] cursor-pointer"
              >
                Back to Listening Space
              </button>
              <button
                type="button"
                onClick={onSwitchToAi}
                className="px-4 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
              >
                Talk to AI Listener
              </button>
            </div>
          </div>
        )}

        {/* Active or Ended Chat Thread */}
        {(activeSession.status === 'active' ||
          activeSession.status === 'ended' ||
          activeSession.status === 'blocked') && (
          <div className="bg-white border border-[#E7E2D8] rounded-2xl overflow-hidden flex flex-col min-h-[460px] max-h-[620px]">
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#FAF8F4]/60">
              {activeSession.openingNote && (
                <div className="mx-auto max-w-lg px-4 py-3 rounded-xl bg-white border border-[#E7E2D8] text-center space-y-1">
                  <p className="text-[11px] text-[#5C6660]">
                    {activeSession.seekerAlias} shared to begin:
                  </p>
                  <p className="text-sm text-[#1E2421] italic">
                    “{activeSession.openingNote}”
                  </p>
                </div>
              )}

              {messages.length === 0 ? (
                <div className="text-center py-10 space-y-1.5">
                  <p className="font-editorial text-xl text-[#1E2421]">
                    Your anonymous listening room is open.
                  </p>
                  <p className="text-xs text-[#5C6660]">
                    Say hello, share what’s on your heart, or send a quiet wave of warmth.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  if (msg.messageType === 'warmth') {
                    return (
                      <div key={msg.messageId} className="flex justify-center py-1">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-xs text-[#8B484E]">
                          <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
                          <span>
                            <strong>{msg.senderAlias}</strong> sent a wave of quiet warmth
                          </span>
                        </div>
                      </div>
                    );
                  }

                  const mine = msg.senderUid === userId;
                  return (
                    <div
                      key={msg.messageId}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 ${
                          mine
                            ? 'bg-[#2F5241] text-white rounded-br-sm'
                            : 'bg-white border border-[#E7E2D8] text-[#1E2421] rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] opacity-75">
                          <span className="font-mono font-semibold">
                            {msg.senderAlias}
                          </span>
                          <span>
                            {msg.createdAt.toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        {msg.messageType === 'voice' && msg.audioDataUrl ? (
                          <div className="space-y-1">
                            <audio
                              controls
                              src={msg.audioDataUrl}
                              className="h-8 max-w-[240px]"
                            />
                            <p className="text-[11px] opacity-80">
                              Voice message ({msg.audioDurationSeconds || 1}s)
                            </p>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              {isOtherTyping && (
                <p className="text-xs text-[#6B756F] italic">
                  {otherAlias} is typing...
                </p>
              )}
              <div ref={messagesEndRef} />
            </div>

            {errorBanner && (
              <div className="px-4 py-2.5 bg-[#FAF2F3] border-t border-[#EEDCDF] text-xs text-[#8B484E] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorBanner}</span>
              </div>
            )}

            {/* Active Composer */}
            {activeSession.status === 'active' ? (
              <div className="p-3 sm:p-4 bg-white border-t border-[#E7E2D8] space-y-2">
                {recordingAudio ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF]">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#8B484E]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#B85D63] animate-pulse" />
                      <span>
                        Recording voice message ({recordSeconds}s / 25s max ·{' '}
                        {micMuted ? 'Muted' : 'Mic active'})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleMicMute}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#EEDCDF] text-xs text-[#6F3339] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {micMuted ? (
                          <MicOff className="w-3.5 h-3.5" />
                        ) : (
                          <Mic className="w-3.5 h-3.5" />
                        )}
                        <span>{micMuted ? 'Unmute' : 'Mute'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => stopVoiceClip(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DDD7CB] text-xs text-[#5C6660] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => stopVoiceClip(false)}
                        className="px-3 py-1.5 rounded-lg bg-[#2F5241] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                        <span>Send Voice</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendText} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSendWarmthInChat}
                      disabled={sendingWarmthInChat}
                      title="Send a gentle wave of anonymous warmth"
                      className="h-11 px-3 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] hover:border-[#8B484E] text-[#8B484E] text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <Heart className="w-4 h-4" />
                      <span className="hidden sm:inline">Warmth</span>
                    </button>
                    {activeSession.communicationMode === 'audio' && (
                      <button
                        type="button"
                        onClick={startVoiceClip}
                        disabled={sending}
                        title="Send an anonymous voice clip"
                        className="w-11 h-11 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] hover:border-[#2F5241] text-[#4C5650] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                    )}
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => handleTextChange(e.target.value)}
                      placeholder="Write a kind, anonymous message..."
                      className="flex-1 h-11 px-3.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] focus:outline-none focus:border-[#2F5241]"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="h-11 px-4 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                )}
              </div>
            ) : (
              /* Ended Session Optional Feedback */
              <div className="p-4 sm:p-5 bg-[#FAF8F4] border-t border-[#E7E2D8] space-y-3">
                <p className="text-xs font-semibold text-[#1E2421]">
                  This anonymous conversation has ended.
                </p>
                {myRole === 'seeker' &&
                  activeSession.status === 'ended' &&
                  !activeSession.feedbackRating &&
                  !feedbackSaved && (
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-white border border-[#E7E2D8]">
                      <p className="text-xs text-[#4C5650]">
                        Optional: How supportive did this conversation feel?
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setFeedbackRating(n)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              n <= feedbackRating
                                ? 'bg-[#FDF2F2] border-[#E7C2C0] text-[#B85C5C]'
                                : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#B5AEA1]'
                            }`}
                          >
                            <Heart className="w-4 h-4 fill-current" />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={feedbackNote}
                        onChange={(e) => setFeedbackNote(e.target.value)}
                        placeholder="Optional short note of gratitude..."
                        className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await submitSessionFeedback({
                            sessionId: activeSession.sessionId,
                            rating: feedbackRating,
                            note: feedbackNote,
                          });
                          setFeedbackSaved(true);
                        }}
                        className="px-4 py-2 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
                      >
                        Submit Feedback
                      </button>
                    </div>
                  )}
                {feedbackSaved && (
                  <p className="text-xs text-[#2F5241] font-medium">
                    Thank you for sharing gentle feedback.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Report Safety Modal */}
        {reportModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-stone-950/40 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setReportModalOpen(false)}
          >
            <div
              className="w-full max-w-md bg-white border border-[#E7E2D8] rounded-2xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  Report a Safety Concern
                </h3>
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="p-1.5 text-[#5C6660] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {reportSubmitted ? (
                <div className="space-y-3 text-xs text-[#2F5241]">
                  <p>
                    Your safety report has been logged for Unsaid review. You can also
                    block this participant or open free crisis helplines anytime.
                  </p>
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="px-4 py-2 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-3">
                  <select
                    value={reportCategory}
                    onChange={(e) =>
                      setReportCategory(e.target.value as SafetyCategory)
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] text-xs"
                  >
                    <option value="contact_info_exchange">
                      Asked for personal contact info / off-platform chat
                    </option>
                    <option value="harassment_or_bullying">
                      Harassment, judgment, or disrespect
                    </option>
                    <option value="sexual_exploitation_or_grooming">
                      Inappropriate, sexual, or boundary-crossing behavior
                    </option>
                    <option value="dangerous_advice">
                      Harmful medical or dangerous advice
                    </option>
                    <option value="self_harm_or_crisis">
                      Crisis or self-harm escalation needed
                    </option>
                  </select>
                  <select
                    value={reportSeverity}
                    onChange={(e) =>
                      setReportSeverity(e.target.value as SafetyLevel)
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] text-xs"
                  >
                    <option value="level_2_distress">Moderate Concern (Level 2)</option>
                    <option value="level_3_crisis">Urgent / Serious Violation (Level 3)</option>
                    <option value="level_4_immediate_danger">Immediate Danger (Level 4)</option>
                  </select>
                  <textarea
                    rows={3}
                    required
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Briefly describe what happened so our safety team can review..."
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] text-xs resize-none"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#8B484E] hover:bg-[#733A3F] text-white text-xs font-semibold cursor-pointer"
                  >
                    Submit Safety Report
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // OPEN ANONYMOUS PEER LISTENING WORKSPACE (ZERO APPLICATIONS NEEDED!)
  // =========================================================================
  const isAvailableToListen = Boolean(ownPublicCard?.isAvailable);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E7E2D8]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E7E2D8] hover:border-[#CFC8B9] text-xs font-medium text-[#4C5650] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
              Anonymous Human Listening
            </h1>
            <p className="text-xs text-[#5C6660] mt-0.5">
              Anyone can share or listen anonymously — no applications needed. Send warmth
              or open a quiet 1-to-1 chat anytime.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-white border border-[#E7E2D8] rounded-xl px-3 py-2">
          <span className="text-[11px] text-[#5C6660]">Your Alias:</span>
          <span className="font-mono text-xs font-semibold text-[#2F5241]">
            {ageVerification.anonymousAlias}
          </span>
          <button
            type="button"
            disabled={rotatingAlias}
            onClick={handleRotateAlias}
            title="Generate a fresh anonymous alias"
            className="p-1 text-[#5C6660] hover:text-[#2F5241] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rotatingAlias ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Primary Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D5]">
          <button
            type="button"
            onClick={() => setActiveTab('listen')}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'listen'
                ? 'bg-white text-[#1E2421] shadow-xs'
                : 'text-[#5C6660] hover:text-[#1E2421]'
            }`}
          >
            Listen to Someone
            {visibleOpenRequests.length + incomingDirectRequests.length > 0 && (
              <span className="ml-1.5 text-[#2F5241] font-semibold tabular-nums">
                ({visibleOpenRequests.length + incomingDirectRequests.length})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'share'
                ? 'bg-white text-[#1E2421] shadow-xs'
                : 'text-[#5C6660] hover:text-[#1E2421]'
            }`}
          >
            Need a Listener
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'chats'
                ? 'bg-white text-[#1E2421] shadow-xs'
                : 'text-[#5C6660] hover:text-[#1E2421]'
            }`}
          >
            My Chats
            {openAndActiveChats.length > 0 && (
              <span className="ml-1.5 text-[#2F5241] font-semibold tabular-nums">
                ({openAndActiveChats.length})
              </span>
            )}
          </button>
        </div>

        {/* One-Tap "Available to Listen" Switch (Zero Application) */}
        <button
          type="button"
          disabled={togglingAvailability}
          onClick={() => handleToggleMyAvailability(!isAvailableToListen)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            isAvailableToListen
              ? 'bg-[#2F5241] text-white'
              : 'bg-white border border-[#DDD7CB] text-[#1E2421] hover:border-[#2F5241]'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>
            {togglingAvailability
              ? 'Updating...'
              : isAvailableToListen
                ? 'Available to Listen · On'
                : 'Turn On: Available to Listen'}
          </span>
        </button>
      </div>

      {errorBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-xs text-[#8B484E]">
          {errorBanner}
        </div>
      )}

      {/* =====================================================================
          TAB 1: LISTEN TO SOMEONE ANONYMOUSLY (SEND WARMTH OR JOIN IMMEDIATELY)
      ===================================================================== */}
      {activeTab === 'listen' && (
        <div className="space-y-6">
          {/* Optional 1-line listener note settings */}
          <div className="bg-[#F2F6F3] border border-[#DCE7DF] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#1E2421]">
                  {isAvailableToListen
                    ? 'You are open to listen anonymously right now'
                    : 'Want to let others reach out to you directly?'}
                </p>
                <p className="text-xs text-[#4C5650]">
                  No application or sign-up form needed. Toggle “Available to Listen”
                  above, or simply tap any card below to send warmth or listen right away.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAvailabilityPrefs((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#C9DBD0] text-xs font-medium text-[#1F3A2D] cursor-pointer whitespace-nowrap"
              >
                {showAvailabilityPrefs ? 'Hide Note Options' : 'Edit Listener Note'}
              </button>
            </div>

            {showAvailabilityPrefs && (
              <div className="pt-3 border-t border-[#DCE7DF] grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-medium text-[#3B5246]">
                    Short warm note shown on your anonymous card
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={listenerBioDraft}
                    onChange={(e) => setListenerBioDraft(e.target.value)}
                    placeholder="Here to listen calmly, anonymously, and without judgment."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C9DBD0] text-xs text-[#1E2421]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#3B5246]">
                    Preferred language
                  </label>
                  <select
                    value={listenerLanguageDraft}
                    onChange={(e) => setListenerLanguageDraft(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#C9DBD0] text-xs text-[#1E2421]"
                  >
                    {LISTENER_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[#2B4337] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listenerVoiceDraft}
                      onChange={(e) => setListenerVoiceDraft(e.target.checked)}
                      className="rounded text-[#2F5241]"
                    />
                    <span>Allow optional anonymous voice clips (in addition to text)</span>
                  </label>
                  <button
                    type="button"
                    disabled={togglingAvailability}
                    onClick={async () => {
                      await handleToggleMyAvailability(true);
                      setShowAvailabilityPrefs(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Save & Stay Available
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Direct Incoming Invitations Sent Specifically to You */}
          {incomingDirectRequests.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                Someone Asked Specifically for You ({incomingDirectRequests.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {incomingDirectRequests.map((req) => (
                  <article
                    key={req.sessionId}
                    className="bg-white border border-[#C9DBD0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#5C6660]">
                        <span>{req.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span>{req.language}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {req.communicationMode === 'audio' ? 'Text + Voice' : 'Text'}
                        </span>
                      </div>
                      <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                        {req.seekerAlias}
                      </h3>
                      {req.openingNote && (
                        <p className="text-sm text-[#4C5650] leading-relaxed">
                          “{req.openingNote}”
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await respondToSessionRequest(req.sessionId, true);
                          setSelectedSessionId(req.sessionId);
                        }}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium cursor-pointer"
                      >
                        Accept & Listen Now
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToSessionRequest(req.sessionId, false)}
                        className="px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs font-medium text-[#5C6660] cursor-pointer"
                      >
                        Not Now
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Open Board: Anonymous Souls Waiting to Be Heard Right Now */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                  People Waiting to Be Heard
                </h2>
                <p className="text-xs text-[#5C6660]">
                  Send a quiet wave of warmth or join a private anonymous chat with anyone
                  below.
                </p>
              </div>
              <select
                value={filterLanguage}
                onChange={(e) => setFilterLanguage(e.target.value)}
                aria-label="Filter open requests by language"
                className="px-3 py-2 rounded-xl bg-white border border-[#E7E2D8] text-xs text-[#1E2421]"
              >
                <option value="Any">All Languages</option>
                {LISTENER_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            {visibleOpenRequests.length === 0 ? (
              <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8] text-[#5C6660] flex items-center justify-center mx-auto">
                  <Ear className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                    Quiet right now — everyone has been heard
                  </h3>
                  <p className="text-xs text-[#5C6660] leading-relaxed">
                    When someone posts an anonymous request for a listener, they will
                    appear right here in real time. Leave “Available to Listen” on so
                    anyone can reach out to you, or share what’s on your mind.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {!isAvailableToListen && (
                    <button
                      type="button"
                      onClick={() => handleToggleMyAvailability(true)}
                      className="px-4 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium cursor-pointer"
                    >
                      Make Yourself Available to Listen
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('share')}
                    className="px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-[#1E2421] text-xs font-medium cursor-pointer"
                  >
                    I Need Someone to Listen
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleOpenRequests.map((req) => {
                  const sentWarmth = Boolean(warmthSentIds[req.sessionId]);
                  const isJoining = joiningSessionId === req.sessionId;
                  return (
                    <article
                      key={req.sessionId}
                      className="bg-white border border-[#E7E2D8] rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C6660]">
                          <span>{req.topic}</span>
                          <span aria-hidden="true">·</span>
                          <span>{req.language}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {req.communicationMode === 'audio' ? 'Text + Voice' : 'Text'}
                          </span>
                        </div>

                        <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                          {req.seekerAlias}
                        </h3>

                        <p className="text-sm text-[#4C5650] leading-relaxed">
                          {req.openingNote ||
                            'Looking for a calm, kind person to listen anonymously for a few minutes.'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSendWarmthCard(req.sessionId)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            sentWarmth
                              ? 'bg-[#FAF2F3] border-[#EEDCDF] text-[#8B484E]'
                              : 'bg-[#FAF8F4] border-[#DDD7CB] text-[#4C5650] hover:border-[#8B484E] hover:text-[#8B484E]'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${sentWarmth ? 'fill-current' : ''}`}
                          />
                          <span className="tabular-nums">
                            {sentWarmth ? 'Warmth Sent' : 'Send Warmth'}
                            {(req.warmthCount || 0) > 0 ? ` (${req.warmthCount})` : ''}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isJoining}
                          onClick={() => handleJoinOpenRequest(req)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          <MessageCircleHeart className="w-3.5 h-3.5" />
                          <span>{isJoining ? 'Joining...' : 'Listen & Chat'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 2: NEED SOMEONE TO LISTEN (POST AN OPEN ROOM OR PICK SOMEONE ONLINE)
      ===================================================================== */}
      {activeTab === 'share' && (
        <div className="space-y-6">
          {/* Open Anonymous Listening Request Composer */}
          <form
            onSubmit={handleCreateOpenRequest}
            className="bg-white border border-[#E7E2D8] rounded-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Ask Someone to Listen Anonymously
              </h2>
              <p className="text-xs text-[#5C6660] leading-relaxed">
                Open a quiet room right now. Anyone on Unsaid can send you warmth or step
                in to listen — completely anonymously.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5650]">
                  What’s on your mind?
                </label>
                <select
                  value={selectedTopic}
                  onChange={(e) => setSelectedTopic(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs text-[#1E2421]"
                >
                  {LISTENER_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5650]">Language</label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs text-[#1E2421]"
                >
                  {LISTENER_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#4C5650]">Format</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCommMode('text')}
                    className={`py-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                      commMode === 'text'
                        ? 'bg-[#2F5241] border-[#2F5241] text-white'
                        : 'bg-[#FAF8F4] border-[#DDD7CB] text-[#4C5650]'
                    }`}
                  >
                    Text Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommMode('audio')}
                    className={`py-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                      commMode === 'audio'
                        ? 'bg-[#2F5241] border-[#2F5241] text-white'
                        : 'bg-[#FAF8F4] border-[#DDD7CB] text-[#4C5650]'
                    }`}
                  >
                    Text + Voice
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#4C5650]">
                Optional opening note (shown anonymously — never include contact info)
              </label>
              <textarea
                rows={2}
                maxLength={280}
                value={openingNote}
                onChange={(e) => setOpeningNote(e.target.value)}
                placeholder="Example: Feeling drained and overthinking tonight, just need someone calm to talk with for a few minutes..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] resize-none focus:outline-none focus:border-[#2F5241]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={postingOpenRequest}
                className="px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                {postingOpenRequest
                  ? 'Opening Anonymous Space...'
                  : 'Open Anonymous Listening Space'}
              </button>
              <button
                type="button"
                onClick={onSwitchToAi}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2F5241] hover:underline cursor-pointer"
              >
                <MessageCircleHeart className="w-3.5 h-3.5" />
                <span>Or talk to Unsaid AI Listener instantly</span>
              </button>
            </div>
          </form>

          {/* Direct Available Community Listeners */}
          <section className="space-y-3">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                People Open to Listen Right Now
              </h2>
              <p className="text-xs text-[#5C6660]">
                Community members who toggled themselves available to listen anonymously.
              </p>
            </div>

            {onlinePeerListeners.length === 0 ? (
              <div className="bg-white border border-[#E7E2D8] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-xl">
                  <p className="text-sm font-semibold text-[#1E2421]">
                    No one has toggled “Available to Listen” right this second
                  </p>
                  <p className="text-xs text-[#5C6660] leading-relaxed">
                    You can still open an anonymous listening space above so the next
                    visitor sees you right away, or talk with the Unsaid AI Listener
                    instantly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSwitchToAi}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <MessageCircleHeart className="w-3.5 h-3.5" />
                  <span>Talk to AI Listener</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {onlinePeerListeners.map((listener) => (
                  <article
                    key={listener.listenerId}
                    className="bg-white border border-[#E7E2D8] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C6660]">
                        <span>Anonymous Listener</span>
                        <span aria-hidden="true">·</span>
                        <span>{listener.languages.join(', ')}</span>
                        {listener.supportsAudio && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Text + Voice</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                        {listener.anonymousAlias}
                      </h3>
                      <p className="text-sm text-[#4C5650] leading-relaxed">
                        {listener.shortBio ||
                          'Here to listen calmly, anonymously, and without judgment.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={requestingListenerId === listener.listenerId}
                      onClick={() => handleDirectRequest(listener)}
                      className="w-full py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                    >
                      {requestingListenerId === listener.listenerId
                        ? 'Inviting...'
                        : 'Start Anonymous Chat'}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 3: MY ANONYMOUS CHATS
      ===================================================================== */}
      {activeTab === 'chats' && (
        <div className="space-y-5">
          {openAndActiveChats.length === 0 && pastChats.length === 0 ? (
            <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-3">
              <Clock className="w-6 h-6 text-[#5C6660] mx-auto" />
              <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                No anonymous conversations yet
              </h2>
              <p className="text-xs text-[#5C6660] max-w-md mx-auto">
                Join someone waiting to be heard, or open your own anonymous space
                whenever you want someone to talk with.
              </p>
            </div>
          ) : (
            <>
              {openAndActiveChats.length > 0 && (
                <section className="space-y-3">
                  <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                    Active & Waiting ({openAndActiveChats.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {openAndActiveChats.map((sess) => {
                      const isSeeker = sess.seekerUid === userId;
                      const title =
                        sess.status === 'open'
                          ? 'Your Open Listening Space'
                          : isSeeker
                            ? sess.listenerAlias
                            : sess.seekerAlias;
                      return (
                        <div
                          key={sess.sessionId}
                          className="p-4 rounded-2xl bg-white border border-[#C9DBD0] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1E2421] truncate">
                              {title}
                            </p>
                            <p className="text-xs text-[#5C6660] truncate">
                              {sess.topic} · {sess.language} ·{' '}
                              <span className="capitalize">{sess.status}</span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedSessionId(sess.sessionId)}
                            className="px-4 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                          >
                            Open
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {pastChats.length > 0 && (
                <section className="space-y-3">
                  <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                    Past Conversations
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {pastChats.slice(0, 12).map((sess) => {
                      const other =
                        sess.seekerUid === userId
                          ? sess.listenerAlias
                          : sess.seekerAlias;
                      return (
                        <div
                          key={sess.sessionId}
                          className="p-4 rounded-2xl bg-white border border-[#E7E2D8] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1E2421] truncate">
                              {other}
                            </p>
                            <p className="text-xs text-[#6B756F] truncate">
                              {sess.topic} · {sess.updatedAt.toLocaleDateString()}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedSessionId(sess.sessionId)}
                            className="px-3.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs font-medium text-[#4C5650] cursor-pointer whitespace-nowrap"
                          >
                            View
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

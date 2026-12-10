import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Clock,
  Flag,
  HeartHandshake,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  UserCheck,
  Wifi,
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
  endListeningSession,
  rotateAnonymousAlias,
  sendSessionMessage,
  submitSafetyIncident,
  submitSessionFeedback,
  subscribeToSessionMessages,
  updateSessionTypingHeartbeat,
} from '../../services/listeningFirestoreService';
import type { SafetyCategory, SafetyLevel } from '../../utils/listeningSafetyEngine';

interface HumanListenerFlowViewProps {
  userId: string;
  ageVerification: AgeVerificationRecord;
  availableListeners: PublicListenerCard[];
  seekerSessions: ListeningSession[];
  listenerSessions: ListeningSession[];
  initialSessionId?: string | null;
  onBack: () => void;
  onSwitchToAi: () => void;
  onOpenBecomeListener: () => void;
  onOpenCrisisSupport: () => void;
}

export const HumanListenerFlowView: React.FC<HumanListenerFlowViewProps> = ({
  userId,
  ageVerification,
  availableListeners,
  seekerSessions,
  listenerSessions,
  initialSessionId,
  onBack,
  onSwitchToAi,
  onOpenBecomeListener,
  onOpenCrisisSupport,
}) => {
  // Discovery filters
  const [selectedLanguage, setSelectedLanguage] = useState('Any');
  const [selectedTopic, setSelectedTopic] = useState(LISTENER_TOPICS[0]);
  const [commMode, setCommMode] = useState<ListeningCommunicationMode>('text');
  const [requestingListenerId, setRequestingListenerId] = useState<string | null>(
    null
  );
  const [rotatingAlias, setRotatingAlias] = useState(false);

  // Active session tracking (works whether user is the seeker OR the approved listener!)
  const allUserSessions = useMemo(() => {
    const map = new Map<string, ListeningSession>();
    [...seekerSessions, ...listenerSessions].forEach((s) =>
      map.set(s.sessionId, s)
    );
    return Array.from(map.values()).sort(
      (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
    );
  }, [seekerSessions, listenerSessions]);

  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    initialSessionId || null
  );

  useEffect(() => {
    if (initialSessionId) {
      setSelectedSessionId(initialSessionId);
    }
  }, [initialSessionId]);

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
    if (!activeSession || activeSession.status === 'requested' || activeSession.status === 'declined') {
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

  // Filter REAL approved online listeners
  const matchingListeners = useMemo(() => {
    return availableListeners.filter((l) => {
      if (!l.isAvailable) return false;
      if (l.listenerId === userId) return false;
      if (ageVerification.blockedUids.includes(l.listenerId)) return false;
      if (l.ageGroup !== 'adult_18_plus') return false;
      if (selectedLanguage !== 'Any' && !l.languages.includes(selectedLanguage)) {
        return false;
      }
      if (commMode === 'audio' && !l.supportsAudio) return false;
      if (commMode === 'text' && !l.supportsText) return false;
      return true;
    });
  }, [
    availableListeners,
    userId,
    ageVerification.blockedUids,
    selectedLanguage,
    commMode,
  ]);

  const handleRequestSession = async (listener: PublicListenerCard) => {
    setRequestingListenerId(listener.listenerId);
    setErrorBanner('');
    try {
      const lang =
        selectedLanguage !== 'Any'
          ? selectedLanguage
          : listener.languages[0] || 'English';
      const sid = await createListeningSessionRequest({
        seekerUid: userId,
        seekerAlias: ageVerification.anonymousAlias,
        seekerAgeStatus: ageVerification.status,
        blockedUids: ageVerification.blockedUids,
        listener,
        language: lang,
        topic: selectedTopic,
        communicationMode: commMode,
      });
      setSelectedSessionId(sid);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Unable to send session request right now.'
      );
    } finally {
      setRequestingListenerId(null);
    }
  };

  const handleRotateAlias = async () => {
    setRotatingAlias(true);
    setErrorBanner('');
    try {
      await rotateAnonymousAlias(userId, ageVerification);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to refresh alias.'
      );
    } finally {
      setRotatingAlias(false);
    }
  };

  // =========================================================================
  // ACTIVE OR REQUESTED CONVERSATION VIEW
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
      await blockParticipantUid(userId, ageVerification, otherUid);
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
              className="p-2 rounded-lg bg-[#FAF8F4] border border-[#E7E2D8] text-[#4C5650] hover:text-[#1E2421] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  {otherAlias}
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#EAF0EC] border border-[#C9DBD0] text-[10px] font-semibold uppercase tracking-wider text-[#2F5241]">
                  {myRole === 'seeker'
                    ? activeSession.listenerRoleType === 'verified_counsellor'
                      ? 'Verified Human Counsellor'
                      : 'Approved Human Listener'
                    : 'Anonymous Seeker'}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#2F5241]">
                  <Wifi className="w-3 h-3" />
                  <span className="capitalize">{activeSession.status}</span>
                </span>
              </div>
              <p className="text-xs text-[#5C6660] mt-0.5">
                You are chatting anonymously as{' '}
                <strong className="font-mono text-[#1E2421]">{myAlias}</strong> ·{' '}
                {activeSession.topic} ({activeSession.language})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs font-medium cursor-pointer"
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>Crisis Help</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReportSubmitted(false);
                setReportModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#8B484E] text-xs font-medium text-[#5C6660] cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Report</span>
            </button>
            {activeSession.status === 'active' && (
              <>
                <button
                  type="button"
                  onClick={handleBlockUser}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#8B484E] text-xs font-medium text-[#8B484E] cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Block</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    endListeningSession(activeSession.sessionId, myRole, false)
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8B484E] hover:bg-[#733A3F] text-white text-xs font-medium cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>End</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Strict Anonymity & No-Contact-Info Reminder */}
        <div className="px-4 py-2.5 rounded-xl bg-[#F2F6F3] border border-[#DCE7DF] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#2B4337]">
          <span>
            <strong>Privacy Guard Active:</strong> Neither person can see real names or
            emails. Sharing phone numbers, emails, or social handles is automatically
            blocked. No video calling and no background audio recording.
          </span>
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
              className="px-3 py-1.5 rounded-lg bg-[#8B484E] text-white text-xs font-medium cursor-pointer"
            >
              Tele-MANAS 14416 / Helplines
            </button>
          </div>
        )}

        {/* Waiting for Listener Acceptance */}
        {activeSession.status === 'requested' && (
          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF0EC] text-[#2F5241] flex items-center justify-center mx-auto">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                Waiting for {activeSession.listenerAlias} to join...
              </h3>
              <p className="text-xs text-[#5C6660] max-w-md mx-auto leading-relaxed">
                Your anonymous request has been sent. You will enter the live chat as soon
                as they accept, or you can talk with the Unsaid AI Listener immediately.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onSwitchToAi}
                className="px-4 py-2 rounded-xl bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
              >
                Talk to AI Listener While Waiting
              </button>
              <button
                type="button"
                onClick={async () => {
                  await endListeningSession(activeSession.sessionId, myRole, false);
                  setSelectedSessionId(null);
                }}
                className="px-4 py-2 rounded-xl bg-white border border-[#DDD7CB] text-xs font-medium text-[#5C6660] cursor-pointer"
              >
                Cancel Request
              </button>
            </div>
          </div>
        )}

        {/* Declined State */}
        {activeSession.status === 'declined' && (
          <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-3">
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              {activeSession.listenerAlias} wasn’t able to take this session right now.
            </h3>
            <p className="text-xs text-[#5C6660]">
              You can select another available listener or switch straight to the Unsaid AI
              Listener.
            </p>
            <div className="flex justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSelectedSessionId(null)}
                className="px-4 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs font-medium text-[#1E2421] cursor-pointer"
              >
                Choose Another Listener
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
              {messages.length === 0 ? (
                <div className="text-center py-10 space-y-1.5">
                  <p className="font-editorial text-xl text-[#1E2421]">
                    Your anonymous listening room is open.
                  </p>
                  <p className="text-xs text-[#5C6660]">
                    Take a breath and start whenever you feel comfortable.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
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
                              Voice message ({msg.audioDurationSeconds || 1}s · explicit consent)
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
                  <form onSubmit={handleSendText} className="flex items-end gap-2">
                    {activeSession.communicationMode === 'audio' && (
                      <button
                        type="button"
                        onClick={startVoiceClip}
                        disabled={sending}
                        title="Send an explicit voice message (no background recording, no video)"
                        className="w-10 h-10 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] hover:border-[#2F5241] text-[#4C5650] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                    )}
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => handleTextChange(e.target.value)}
                      placeholder="Write a kind, anonymous message (no personal contact info)..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] focus:outline-none focus:border-[#2F5241]"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="h-10 px-4 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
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
                  This anonymous session has ended.
                </p>
                {myRole === 'seeker' &&
                  activeSession.status === 'ended' &&
                  !activeSession.feedbackRating &&
                  !feedbackSaved && (
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-white border border-[#E7E2D8]">
                      <p className="text-xs text-[#4C5650]">
                        Optional: How supportive did this conversation feel? (Private quality feedback)
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setFeedbackRating(n)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              n <= feedbackRating
                                ? 'bg-amber-50 border-amber-300 text-amber-600'
                                : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#B5AEA1]'
                            }`}
                          >
                            <Star className="w-4 h-4 fill-current" />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={feedbackNote}
                        onChange={(e) => setFeedbackNote(e.target.value)}
                        placeholder="Optional short note (no personal info)..."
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
                        className="px-4 py-1.5 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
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
                  className="p-1 text-[#5C6660] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {reportSubmitted ? (
                <div className="space-y-3 text-xs text-[#2F5241]">
                  <p>
                    Your safety report has been logged for Unsaid Admin review. You can also
                    block this participant or open free crisis helplines at any time.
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
  // DISCOVERY & MATCHING VIEW (REAL APPROVED LISTENERS ONLY)
  // =========================================================================
  const resumableSessions = allUserSessions.filter(
    (s) => s.status === 'active' || s.status === 'requested'
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E7E2D8]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#CFC8B9] text-xs font-medium text-[#4C5650] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
                Talk to a Human Listener
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-[#EAF0EC] border border-[#C9DBD0] text-[10px] font-semibold uppercase tracking-wider text-[#2F5241]">
                Real Trained People · 18+
              </span>
            </div>
            <p className="text-xs text-[#5C6660]">
              Anonymous 1-to-1 conversations with approved community listeners. Neither
              side ever sees real names, emails, or phone numbers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-white border border-[#E7E2D8] rounded-xl px-3 py-1.5">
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

      {/* Resumable Active/Pending Sessions */}
      {resumableSessions.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#EAF0EC] border border-[#C9DBD0] space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F3A2D]">
            Your Open Listening Sessions
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {resumableSessions.map((sess) => {
              const other =
                sess.seekerUid === userId ? sess.listenerAlias : sess.seekerAlias;
              return (
                <div
                  key={sess.sessionId}
                  className="p-3 rounded-xl bg-white border border-[#C9DBD0] flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#1E2421]">
                      {other} · <span className="capitalize">{sess.status}</span>
                    </p>
                    <p className="text-[11px] text-[#5C6660]">
                      {sess.topic} ({sess.language})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSessionId(sess.sessionId)}
                    className="px-3 py-1.5 rounded-lg bg-[#2F5241] text-white text-xs font-medium cursor-pointer"
                  >
                    Open
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Matching Preferences */}
      <div className="bg-white border border-[#E7E2D8] rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6660]">
            Language
          </label>
          <select
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs text-[#1E2421]"
          >
            <option value="Any">Any Language</option>
            {LISTENER_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6660]">
            What would you like to talk about?
          </label>
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-xs text-[#1E2421]"
          >
            {LISTENER_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6660]">
            Communication Preference
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setCommMode('text')}
              className={`py-2 rounded-xl border text-xs font-medium cursor-pointer ${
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
              className={`py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                commMode === 'audio'
                  ? 'bg-[#2F5241] border-[#2F5241] text-white'
                  : 'bg-[#FAF8F4] border-[#DDD7CB] text-[#4C5650]'
              }`}
            >
              Text + Voice
            </button>
          </div>
          <p className="text-[10px] text-[#6B756F]">
            Audio uses explicit in-app voice clips. No video calling.
          </p>
        </div>
      </div>

      {errorBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-xs text-[#8B484E]">
          {errorBanner}
        </div>
      )}

      {/* Available Approved Human Listeners List OR Honest Empty State */}
      {matchingListeners.length === 0 ? (
        <div className="bg-white border border-[#E7E2D8] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8] text-[#5C6660] flex items-center justify-center mx-auto">
            <Clock className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              No approved human listener is online right now
            </h2>
            <p className="text-xs text-[#5C6660] leading-relaxed">
              We never simulate or fake human listeners. Every human listener on Unsaid is
              a real person who has completed training, assessment, and admin approval and
              manually toggled themselves available.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onSwitchToAi}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Talk to Unsaid AI Listener Right Now</span>
            </button>
            <button
              type="button"
              onClick={onOpenBecomeListener}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] hover:border-[#2F5241] text-[#1E2421] text-xs font-medium cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-[#2F5241]" />
              <span>Apply to Become a Listener</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matchingListeners.map((listener) => (
            <article
              key={listener.listenerId}
              className="bg-white border border-[#E7E2D8] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <h3 className="font-editorial text-xl font-semibold text-[#1E2421]">
                        {listener.anonymousAlias}
                      </h3>
                    </div>
                    <p className="text-[11px] font-medium text-[#2F5241] mt-0.5">
                      {listener.roleType === 'verified_counsellor'
                        ? 'Verified Counsellor · Credential Checked'
                        : 'Approved Peer Listener · Trained & Verified'}
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#2F5241] shrink-0" />
                </div>

                <p className="text-xs text-[#4C5650] leading-relaxed">
                  {listener.shortBio ||
                    'Here to listen calmly, respectfully, and without judgment.'}
                </p>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {listener.languages.map((lang) => (
                    <span
                      key={lang}
                      className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E7E2D8] text-[#4C5650]"
                    >
                      {lang}
                    </span>
                  ))}
                  {listener.supportsAudio && (
                    <span className="px-2 py-0.5 rounded-md bg-[#EAF0EC] text-[#2F5241] font-medium">
                      Text + Voice Clips
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={requestingListenerId === listener.listenerId}
                onClick={() => handleRequestSession(listener)}
                className="w-full py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {requestingListenerId === listener.listenerId
                  ? 'Sending Anonymous Request...'
                  : 'Request Anonymous Listening Session'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

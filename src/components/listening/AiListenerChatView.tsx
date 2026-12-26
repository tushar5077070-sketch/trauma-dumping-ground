import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Brain,
  Check,
  Eraser,
  FileText,
  HeartHandshake,
  Loader2,
  Mic,
  Pencil,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Square,
  StopCircle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  type AiChatMessage,
  type AiConversation,
  type AiMemoryItem,
  type AiMemorySettings,
} from '../../types/listening';
import {
  addAiMemoryItem,
  createAiConversation,
  deleteAiConversation,
  deleteAiMemoryItem,
  deleteAllAiConversations,
  deleteAllAiMemories,
  saveAiMemorySettings,
  updateAiConversation,
  updateAiMemoryItem,
} from '../../services/listeningFirestoreService';
import {
  requestAiConversationSummary,
  requestAiListenerReply,
  type AiConversationSummaryPayload,
} from '../../services/aiListenerClient';
import { transcribeAudioWithGemini } from '../../services/innerGardenAiService';

interface AiListenerChatViewProps {
  userId: string;
  conversations: AiConversation[];
  memorySettings: AiMemorySettings | null;
  memories: AiMemoryItem[];
  onOpenCrisisSupport: () => void;
  onOpenConnect?: () => void;
}

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AiListenerChatView: React.FC<AiListenerChatViewProps> = ({
  userId,
  conversations,
  memorySettings,
  memories,
  onOpenCrisisSupport,
  onOpenConnect,
}) => {
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [endedConversationIds, setEndedConversationIds] = useState<
    Record<string, boolean>
  >({});
  const [confirmClear, setConfirmClear] = useState(false);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [suggestedFollowUp, setSuggestedFollowUp] = useState<string>('');

  const [memoryDrawerOpen, setMemoryDrawerOpen] = useState(false);
  const [newMemoryTheme, setNewMemoryTheme] = useState('');
  const [newMemorySummary, setNewMemorySummary] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editMemoryTheme, setEditMemoryTheme] = useState('');
  const [editMemorySummary, setEditMemorySummary] = useState('');
  const [savingMemorySettings, setSavingMemorySettings] = useState(false);

  const [summarizing, setSummarizing] = useState(false);
  const [summaryPreview, setSummaryPreview] =
    useState<AiConversationSummaryPayload | null>(null);
  const [savedSuggestedMemory, setSavedSuggestedMemory] = useState(false);

  const [voiceConsentAccepted, setVoiceConsentAccepted] = useState(false);
  const [showVoiceConsentBanner, setShowVoiceConsentBanner] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const memoryEnabled = Boolean(memorySettings?.memoryEnabled);

  const activeConversation = useMemo(() => {
    if (activeConversationId) {
      return (
        conversations.find((c) => c.conversationId === activeConversationId) ||
        null
      );
    }
    return conversations[0] || null;
  }, [activeConversationId, conversations]);

  const isEnded = activeConversation
    ? Boolean(endedConversationIds[activeConversation.conversationId])
    : false;

  useEffect(() => {
    if (
      activeConversation &&
      activeConversation.conversationId !== activeConversationId
    ) {
      setActiveConversationId(activeConversation.conversationId);
    }
  }, [activeConversation, activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, sending]);

  useEffect(() => {
    if (!memoryDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMemoryDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [memoryDrawerOpen]);

  const handleStartNewConversation = async () => {
    setErrorMessage('');
    setSummaryPreview(null);
    setSuggestedFollowUp('');
    setConfirmClear(false);
    try {
      const id = await createAiConversation({
        userId,
        mode: 'just_listen',
        title: 'New Listening Space',
      });
      setActiveConversationId(id);
      setEndedConversationIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to create a new conversation.'
      );
    }
  };

  const handleClearConversation = async () => {
    if (!activeConversation || activeConversation.messages.length === 0) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setErrorMessage('');
    setSummaryPreview(null);
    setSuggestedFollowUp('');
    try {
      await updateAiConversation({
        userId,
        conversationId: activeConversation.conversationId,
        title: activeConversation.title,
        activeMode: activeConversation.activeMode,
        summary: '',
        messages: [],
      });
      setEndedConversationIds((prev) => {
        const next = { ...prev };
        delete next[activeConversation.conversationId];
        return next;
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not clear this conversation.'
      );
    } finally {
      setConfirmClear(false);
    }
  };

  const handleEndConversation = () => {
    if (!activeConversation) return;
    setSuggestedFollowUp('');
    setConfirmClear(false);
    setEndedConversationIds((prev) => ({
      ...prev,
      [activeConversation.conversationId]: true,
    }));
  };

  const handleResumeConversation = (conversationId: string) => {
    setEndedConversationIds((prev) => {
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
    setActiveConversationId(conversationId);
  };

  const handleSend = async (overrideText?: string) => {
    const clean = (overrideText ?? draft).trim();
    if (!clean || sending) return;

    setErrorMessage('');
    setSuggestedFollowUp('');
    setConfirmClear(false);
    setSending(true);
    setDraft('');

    try {
      let convId = activeConversation?.conversationId || null;
      let baseMessages: AiChatMessage[] = activeConversation?.messages || [];
      let baseTitle = activeConversation?.title || '';
      const baseSummary = activeConversation?.summary || '';
      const conversationMode = activeConversation?.activeMode || 'just_listen';

      if (!convId) {
        baseTitle =
          clean.length > 46 ? `${clean.slice(0, 44).trim()}...` : clean;
        convId = await createAiConversation({
          userId,
          mode: conversationMode,
          title: baseTitle,
        });
        setActiveConversationId(convId);
        baseMessages = [];
      } else {
        setEndedConversationIds((prev) => {
          if (!prev[convId!]) return prev;
          const next = { ...prev };
          delete next[convId!];
          return next;
        });
        if (
          baseMessages.length === 0 &&
          (!baseTitle ||
            baseTitle.includes('Session') ||
            baseTitle === 'New Listening Space')
        ) {
          baseTitle =
            clean.length > 46 ? `${clean.slice(0, 44).trim()}...` : clean;
        }
      }

      const userTurn: AiChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: clean,
        mode: conversationMode,
        createdAtIso: new Date().toISOString(),
      };

      const withUser = [...baseMessages, userTurn];
      await updateAiConversation({
        userId,
        conversationId: convId,
        title: baseTitle || 'Quiet Conversation',
        activeMode: conversationMode,
        summary: baseSummary,
        messages: withUser,
      });

      const aiResult = await requestAiListenerReply({
        message: clean,
        history: baseMessages,
        memoryEnabled,
        memories,
      });

      const safetyLevel = aiResult?.safety?.level ?? 'level_1_ordinary';
      const safetyGuidance = aiResult?.safety?.guidanceMessage || undefined;

      const assistantTurn: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: aiResult.reply,
        mode: conversationMode,
        createdAtIso: new Date().toISOString(),
        safetyLevel,
        safetyGuidance,
      };

      await updateAiConversation({
        userId,
        conversationId: convId,
        title: baseTitle || 'Quiet Conversation',
        activeMode: conversationMode,
        summary: baseSummary,
        messages: [...withUser, assistantTurn],
      });

      if (aiResult.suggestedFollowUp && safetyLevel === 'level_1_ordinary') {
        setSuggestedFollowUp(aiResult.suggestedFollowUp);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'The AI Listener could not respond right now.'
      );
      setDraft(clean);
    } finally {
      setSending(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (
      !activeConversation ||
      activeConversation.messages.length < 2 ||
      summarizing
    ) {
      return;
    }
    setSummarizing(true);
    setErrorMessage('');
    setSavedSuggestedMemory(false);
    try {
      const result = await requestAiConversationSummary({
        messages: activeConversation.messages,
      });
      setSummaryPreview(result);
      await updateAiConversation({
        userId,
        conversationId: activeConversation.conversationId,
        title: result.title || activeConversation.title,
        activeMode: activeConversation.activeMode,
        summary: result.summary,
        messages: activeConversation.messages,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not summarise this conversation right now.'
      );
    } finally {
      setSummarizing(false);
    }
  };

  const handleToggleMemory = async () => {
    setSavingMemorySettings(true);
    try {
      await saveAiMemorySettings({
        userId,
        memoryEnabled: !memoryEnabled,
        consentNoteAccepted: true,
        existing: memorySettings,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update AI memory setting.'
      );
    } finally {
      setSavingMemorySettings(false);
    }
  };

  const handleSaveManualMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemorySummary.trim()) return;
    try {
      await addAiMemoryItem({
        userId,
        theme: newMemoryTheme.trim() || 'Personal Reflection',
        summary: newMemorySummary.trim(),
        sourceConversationId: activeConversation?.conversationId || '',
      });
      setNewMemoryTheme('');
      setNewMemorySummary('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save memory note.'
      );
    }
  };

  const handleSaveMemoryEdit = async (memoryId: string) => {
    if (!editMemorySummary.trim()) return;
    try {
      await updateAiMemoryItem({
        userId,
        memoryId,
        theme: editMemoryTheme.trim() || 'Personal Reflection',
        summary: editMemorySummary.trim(),
      });
      setEditingMemoryId(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update memory note.'
      );
    }
  };

  const startVoiceRecording = async () => {
    setErrorMessage('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        setTranscribingVoice(true);
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result || ''));
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const { transcript } = await transcribeAudioWithGemini({
            audioBase64: base64,
            mimeType: blob.type || 'audio/webm',
            aiConsent: true,
          });
          if (transcript.trim()) {
            setDraft((prev) =>
              prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()
            );
          } else {
            setErrorMessage(
              'No clear speech was detected. Try speaking a little closer.'
            );
          }
        } catch (err) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Voice transcription is unavailable right now.'
          );
        } finally {
          setTranscribingVoice(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingVoice(true);
    } catch {
      setErrorMessage(
        'Microphone permission was declined or unavailable. You can continue typing anytime.'
      );
    }
  };

  const handleVoiceToggle = async () => {
    if (recordingVoice && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingVoice(false);
      return;
    }

    if (!voiceConsentAccepted) {
      setShowVoiceConsentBanner(true);
      return;
    }

    await startVoiceRecording();
  };

  const latestSafetyAlert = useMemo(() => {
    const msgs = activeConversation?.messages || [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      const lvl = msgs[i].safetyLevel;
      if (
        lvl === 'level_4_immediate_danger' ||
        lvl === 'level_3_crisis' ||
        lvl === 'level_2_distress'
      ) {
        return {
          level: lvl,
          guidance: msgs[i].safetyGuidance || '',
        };
      }
    }
    return null;
  }, [activeConversation?.messages]);

  return (
    <div className="px-4 sm:px-6 py-5 sm:py-6 space-y-4">
      {/* Top Bar with explicit AI disclosure */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[rgba(196,181,253,0.10)]">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center flex-wrap gap-2">
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] leading-tight">
              AI Listener
            </h2>
            <span className="text-[11px] font-medium text-[#C4B5FD]">
              · AI companion, not a human therapist
            </span>
          </div>
          <p className="text-xs text-[#958CB0]">
            Listens in English, Hindi &amp; Hinglish without forcing advice. Never diagnoses or replaces professional or emergency care.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMemoryDrawerOpen(true)}
            className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              memoryEnabled
                ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.30)] text-[#EDE9FE]'
                : 'bg-white/[0.03] border-[rgba(196,181,253,0.12)] text-[#B1A8C5] hover:text-[#EDE9FE]'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              Memory: {memoryEnabled ? `On (${memories.length})` : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleGenerateSummary}
            disabled={
              summarizing ||
              !activeConversation ||
              activeConversation.messages.length < 2
            }
            className="unsaid-btn-secondary h-9 px-3 text-xs"
          >
            {summarizing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>Summarise</span>
          </button>

          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="h-9 px-3 rounded-xl bg-[rgba(253,164,175,0.08)] hover:bg-[rgba(253,164,175,0.14)] border border-[rgba(253,164,175,0.22)] text-[#FECDD3] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Helplines</span>
          </button>

          {onOpenConnect && (
            <button
              type="button"
              onClick={onOpenConnect}
              className="unsaid-btn-secondary h-9 px-3 text-xs"
            >
              <Users className="w-3.5 h-3.5 text-[#C4B5FD]" />
              <span>Connect</span>
            </button>
          )}
        </div>
      </div>

      {/* Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Conversation Threads */}
        <aside className="lg:col-span-3 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.10)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#958CB0]">Conversations</p>
            <button
              type="button"
              onClick={handleStartNewConversation}
              className="h-8 px-2.5 rounded-lg bg-[rgba(139,92,246,0.16)] hover:bg-[rgba(139,92,246,0.26)] text-[#EDE9FE] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          {conversations.length === 0 ? (
            <p className="text-xs text-[#7D7594] py-2">
              Start typing to begin your first private conversation.
            </p>
          ) : (
            <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible lg:max-h-[460px] lg:overflow-y-auto unsaid-scroll pb-1 lg:pb-0">
              {conversations.map((conv) => {
                const isSelected =
                  activeConversation?.conversationId === conv.conversationId;
                return (
                  <div
                    key={conv.conversationId}
                    className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl border transition-colors min-w-[180px] lg:min-w-0 shrink-0 lg:shrink ${
                      isSelected
                        ? 'bg-[rgba(139,92,246,0.16)] border-[rgba(196,181,253,0.28)]'
                        : 'bg-white/[0.02] border-transparent hover:border-[rgba(196,181,253,0.14)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConversationId(conv.conversationId);
                        setSummaryPreview(null);
                        setConfirmClear(false);
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-medium text-[#EDE9FE] truncate">
                        {conv.title}
                      </p>
                      <p className="text-[11px] text-[#847B9C] mt-0.5 tabular-nums">
                        {conv.messageCount} msgs · {conv.updatedAt.toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${conv.title}`}
                      onClick={async () => {
                        await deleteAiConversation(userId, conv.conversationId);
                        if (activeConversationId === conv.conversationId) {
                          setActiveConversationId(null);
                        }
                      }}
                      className="p-1 rounded-md text-[#7D7594] hover:text-[#FDA4AF] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {conversations.length > 1 && (
            <button
              type="button"
              onClick={async () => {
                await deleteAllAiConversations(userId);
                setActiveConversationId(null);
              }}
              className="hidden lg:block w-full py-1.5 text-[11px] text-[#FDA4AF]/90 hover:text-[#FECDD3] cursor-pointer"
            >
              Delete all conversations
            </button>
          )}
        </aside>

        {/* Active Chat */}
        <section className="lg:col-span-9 rounded-2xl bg-[#100D18]/70 border border-[rgba(196,181,253,0.12)] flex flex-col min-h-[500px] max-h-[680px] overflow-hidden">
          {/* Active Conversation Controls */}
          {activeConversation && activeConversation.messages.length > 0 && (
            <div className="px-4 py-2.5 border-b border-[rgba(196,181,253,0.08)] flex flex-wrap items-center justify-between gap-2 bg-white/[0.015]">
              <p className="text-xs font-medium text-[#CFC6E4] truncate">
                {activeConversation.title}
                {isEnded && (
                  <span className="ml-2 text-[11px] text-[#958CB0]">
                    · Ended
                  </span>
                )}
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleClearConversation}
                  className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                    confirmClear
                      ? 'bg-rose-600/90 border-rose-500 text-white'
                      : 'bg-white/[0.03] border-[rgba(196,181,253,0.12)] text-[#B1A8C5] hover:text-[#EDE9FE]'
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                  <span>{confirmClear ? 'Confirm Clear' : 'Clear'}</span>
                </button>
                {!isEnded ? (
                  <button
                    type="button"
                    onClick={handleEndConversation}
                    className="h-7 px-2.5 rounded-lg border border-[rgba(196,181,253,0.12)] bg-white/[0.03] hover:bg-white/[0.06] text-[11px] font-medium text-[#CFC6E4] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <StopCircle className="w-3 h-3" />
                    <span>End Chat</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      handleResumeConversation(activeConversation.conversationId)
                    }
                    className="h-7 px-2.5 rounded-lg border border-[rgba(196,181,253,0.24)] bg-[rgba(139,92,246,0.18)] text-[11px] font-medium text-[#EDE9FE] cursor-pointer"
                  >
                    Continue
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Safety Alert */}
          {latestSafetyAlert && (
            <div
              className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                latestSafetyAlert.level === 'level_4_immediate_danger' ||
                latestSafetyAlert.level === 'level_3_crisis'
                  ? 'bg-[rgba(253,164,175,0.10)] border-[rgba(253,164,175,0.22)] text-[#FFE4E6]'
                  : 'bg-[rgba(251,191,36,0.08)] border-[rgba(251,191,36,0.20)] text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2 text-xs leading-relaxed flex-1 min-w-[200px]">
                {latestSafetyAlert.level === 'level_4_immediate_danger' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#FDA4AF]" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                )}
                <span>
                  {latestSafetyAlert.guidance ||
                    'Free, confidential human support is always available if you want to speak with a trained person.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenCrisisSupport}
                className="h-8 px-3 rounded-lg bg-[rgba(253,164,175,0.20)] hover:bg-[rgba(253,164,175,0.28)] border border-[rgba(253,164,175,0.3)] text-[#FFE4E6] text-xs font-medium cursor-pointer shrink-0"
              >
                Helplines (14416 · 112)
              </button>
            </div>
          )}

          {/* Summary Banner */}
          {summaryPreview && (
            <div className="px-4 py-3 bg-[rgba(139,92,246,0.10)] border-b border-[rgba(196,181,253,0.16)] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-[#C4B5FD]">
                    Summary · {summaryPreview.title}
                  </p>
                  <p className="text-xs text-[#EDE9FE] mt-1 leading-relaxed">
                    {summaryPreview.summary}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss summary"
                  onClick={() => setSummaryPreview(null)}
                  className="p-1 text-[#958CB0] hover:text-[#F3F0FA] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {summaryPreview.suggestedMemorySummary && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[rgba(196,181,253,0.12)]">
                  <p className="text-[11px] text-[#CFC6E4]">
                    Optional note ({summaryPreview.suggestedMemoryTheme}):{' '}
                    <em>“{summaryPreview.suggestedMemorySummary}”</em>
                  </p>
                  {savedSuggestedMemory ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#C4B5FD]">
                      <Check className="w-3.5 h-3.5" /> Saved
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await addAiMemoryItem({
                          userId,
                          theme: summaryPreview.suggestedMemoryTheme,
                          summary: summaryPreview.suggestedMemorySummary,
                          sourceConversationId:
                            activeConversation?.conversationId || '',
                        });
                        setSavedSuggestedMemory(true);
                      }}
                      className="unsaid-btn-primary h-7 px-2.5 text-[11px]"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Save to Memory</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto unsaid-scroll p-4 sm:p-5 space-y-4">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="max-w-lg mx-auto text-center py-10 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[rgba(139,92,246,0.16)] border border-[rgba(196,181,253,0.24)] text-[#DDD6FE] flex items-center justify-center mx-auto">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
                    I am here whenever you are ready.
                  </h3>
                  <p className="text-sm text-[#A9A0BE] leading-relaxed">
                    Speak in English, Hindi, or Hinglish. No judgment, no fixing unless you ask — just quiet, thoughtful listening.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleSend(
                        "I've been carrying a lot on my mind lately and just need a quiet place to talk it through."
                      )
                    }
                    className="unsaid-btn-secondary px-3.5 py-2 text-xs"
                  >
                    “I&apos;ve been carrying a lot lately...”
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSend(
                        'Aaj thoda heavy feel ho raha hai, bas kisi se quietly baat karni thi.'
                      )
                    }
                    className="unsaid-btn-secondary px-3.5 py-2 text-xs"
                  >
                    “Aaj thoda heavy feel ho raha hai...”
                  </button>
                </div>
                <p className="text-[11px] text-[#7D7594]">
                  AI Listener is not a human therapist · Private to your account
                </p>
              </div>
            ) : (
              <>
                {activeConversation.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[86%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-1.5 ${
                          isUser
                            ? 'bg-[#6D28D9]/80 border border-[rgba(196,181,253,0.22)] text-[#F8F6FF] rounded-br-sm'
                            : 'bg-white/[0.04] border border-[rgba(196,181,253,0.12)] text-[#EDE9FE] rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[10px] opacity-70">
                          <span className="font-medium">
                            {isUser ? 'You' : 'AI Listener'}
                          </span>
                          <span className="tabular-nums">
                            {formatClock(msg.createdAtIso)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap break-words">
                          {msg.content}
                        </p>
                      </div>
                    </div>
                  );
                })}

                {isEnded && (
                  <div className="p-4 rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.18)] text-center space-y-3">
                    <p className="font-editorial text-xl text-[#F3F0FA]">
                      This conversation is paused.
                    </p>
                    <p className="text-xs text-[#A9A0BE] max-w-md mx-auto">
                      Take all the space you need. You can continue anytime, start fresh, save a short note via Summarise, or reach human crisis helplines.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleResumeConversation(
                            activeConversation.conversationId
                          )
                        }
                        className="unsaid-btn-secondary h-8 px-3 text-xs"
                      >
                        Continue Conversation
                      </button>
                      <button
                        type="button"
                        onClick={handleStartNewConversation}
                        className="unsaid-btn-primary h-8 px-3 text-xs"
                      >
                        Start New
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-[rgba(196,181,253,0.12)] text-xs text-[#B1A8C5]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C4B5FD]" />
                  <span>Listening thoughtfully...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {suggestedFollowUp && !sending && !isEnded && (
            <div className="px-4 py-2.5 bg-[#100D18] border-t border-[rgba(196,181,253,0.08)] flex items-center gap-2 overflow-x-auto">
              <span className="text-[11px] text-[#847B9C] shrink-0">
                Continue:
              </span>
              <button
                type="button"
                onClick={() => handleSend(suggestedFollowUp)}
                className="px-3 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-[rgba(196,181,253,0.14)] text-xs text-[#DDD6FE] whitespace-nowrap cursor-pointer"
              >
                {suggestedFollowUp}
              </button>
            </div>
          )}

          {showVoiceConsentBanner && !voiceConsentAccepted && (
            <div className="px-4 py-3 bg-[rgba(139,92,246,0.12)] border-t border-[rgba(196,181,253,0.22)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#EDE9FE]">
              <div className="flex items-start gap-2 flex-1 min-w-[220px]">
                <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
                <span>
                  Temporary voice audio is sent to our server &amp; Google Gemini only to convert to text, then discarded immediately. Audio is never saved.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    setVoiceConsentAccepted(true);
                    setShowVoiceConsentBanner(false);
                    await startVoiceRecording();
                  }}
                  className="unsaid-btn-primary h-7 px-3 text-[11px]"
                >
                  Agree &amp; Speak
                </button>
                <button
                  type="button"
                  onClick={() => setShowVoiceConsentBanner(false)}
                  className="h-7 px-2 text-[11px] text-[#B1A8C5] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="px-4 py-2.5 bg-[rgba(253,164,175,0.08)] border-t border-[rgba(253,164,175,0.20)] text-xs text-[#FECDD3]">
              {errorMessage}
            </div>
          )}

          {/* Voice-to-text Live Status */}
          {(recordingVoice || transcribingVoice) && (
            <div className="px-4 py-2 bg-[rgba(139,92,246,0.10)] border-t border-[rgba(196,181,253,0.16)] flex items-center justify-between text-xs text-[#EDE9FE]">
              <span>
                {recordingVoice
                  ? 'Listening to your microphone — tap Stop to transcribe.'
                  : 'Transcribing your voice note to text...'}
              </span>
              {transcribingVoice && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C4B5FD]" />
              )}
            </div>
          )}

          {/* Composer */}
          {!isEnded && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3 sm:p-4 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)] flex items-end gap-2"
            >
              <button
                type="button"
                onClick={handleVoiceToggle}
                disabled={transcribingVoice || sending}
                aria-label={
                  recordingVoice
                    ? 'Stop recording and transcribe'
                    : 'Speak your message for voice-to-text'
                }
                aria-pressed={recordingVoice}
                className={`inline-flex items-center justify-center w-11 h-11 rounded-xl border shrink-0 transition-colors cursor-pointer ${
                  recordingVoice
                    ? 'bg-rose-600/85 border-rose-500 text-white'
                    : 'bg-white/[0.04] border-[rgba(196,181,253,0.16)] text-[#CFC6E4] hover:text-[#F3F0FA] hover:border-[rgba(196,181,253,0.32)]'
                }`}
              >
                {transcribingVoice ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : recordingVoice ? (
                  <Square className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <textarea
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  recordingVoice
                    ? 'Speaking... tap Stop when finished.'
                    : 'Share whatever is on your mind (English, Hindi, Hinglish)...'
                }
                className="unsaid-input flex-1 resize-none px-3.5 py-2.5 rounded-xl text-sm leading-relaxed"
              />

              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="unsaid-btn-primary h-11 px-4 text-xs shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Optional AI Memory Drawer */}
      {memoryDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Memory controls"
          className="fixed inset-0 z-50 unsaid-modal-backdrop flex justify-end"
          onClick={() => setMemoryDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#120E1C] h-full border-l border-[rgba(196,181,253,0.16)] p-5 sm:p-6 flex flex-col gap-5 overflow-y-auto unsaid-scroll"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[rgba(196,181,253,0.10)] pb-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
                  Optional AI Memory
                </h2>
                <p className="text-xs text-[#958CB0] mt-0.5">
                  Explicit opt-in only — off by default. Nothing is saved automatically from private chats or journals.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close memory drawer"
                onClick={() => setMemoryDrawerOpen(false)}
                className="w-10 h-10 -mr-1 rounded-xl text-[#958CB0] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-white/[0.03] border border-[rgba(196,181,253,0.12)] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#F3F0FA]">
                    Use saved memories
                  </p>
                  <p className="text-xs text-[#958CB0] mt-0.5">
                    {memoryEnabled
                      ? 'The AI Listener may gently reference your approved notes below.'
                      : 'Disabled. Only your active conversation is read.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingMemorySettings}
                  aria-pressed={memoryEnabled}
                  onClick={handleToggleMemory}
                  className={`h-9 px-3.5 rounded-xl text-xs font-medium cursor-pointer shrink-0 ${
                    memoryEnabled
                      ? 'bg-[#8B5CF6] text-white'
                      : 'bg-white/[0.04] text-[#CFC6E4] border border-[rgba(196,181,253,0.16)]'
                  }`}
                >
                  {memoryEnabled ? 'Enabled' : 'Off'}
                </button>
              </div>
              <p className="text-[11px] text-[#847B9C] leading-relaxed border-t border-[rgba(196,181,253,0.08)] pt-2.5">
                Inspect, edit, or delete any note below anytime. Memories are never shared with other users or used for clinical profiling.
              </p>
            </div>

            <form
              onSubmit={handleSaveManualMemory}
              className="p-4 rounded-2xl bg-white/[0.03] border border-[rgba(196,181,253,0.12)] space-y-3"
            >
              <p className="text-xs font-medium text-[#CFC6E4]">
                Add a note for future conversations
              </p>
              <input
                type="text"
                maxLength={80}
                value={newMemoryTheme}
                onChange={(e) => setNewMemoryTheme(e.target.value)}
                placeholder="Theme (e.g., Boundaries, Work stress)"
                className="unsaid-input w-full px-3 py-2 rounded-xl text-xs"
              />
              <textarea
                rows={2}
                maxLength={400}
                value={newMemorySummary}
                onChange={(e) => setNewMemorySummary(e.target.value)}
                placeholder="What should the AI Listener keep in mind?"
                className="unsaid-input w-full px-3 py-2 rounded-xl text-xs resize-none"
              />
              <button
                type="submit"
                disabled={!newMemorySummary.trim()}
                className="unsaid-btn-primary h-9 px-4 text-xs"
              >
                Save Note
              </button>
            </form>

            <div className="space-y-2.5 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#CFC6E4] tabular-nums">
                  Saved notes ({memories.length})
                </p>
                {memories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => deleteAllAiMemories(userId)}
                    className="text-[11px] text-[#FDA4AF] hover:underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {memories.length === 0 ? (
                <p className="text-xs text-[#8D84A5] bg-white/[0.02] border border-[rgba(196,181,253,0.10)] rounded-xl p-4">
                  No notes stored yet. Add one above or save a suggestion after using Summarise.
                </p>
              ) : (
                <div className="space-y-2">
                  {memories.map((item) => {
                    const isEditing = editingMemoryId === item.memoryId;
                    return (
                      <div
                        key={item.memoryId}
                        className="p-3.5 rounded-xl bg-white/[0.03] border border-[rgba(196,181,253,0.10)] space-y-2"
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              maxLength={80}
                              value={editMemoryTheme}
                              onChange={(e) => setEditMemoryTheme(e.target.value)}
                              className="unsaid-input w-full px-2.5 py-1.5 rounded-lg text-xs"
                              placeholder="Theme"
                            />
                            <textarea
                              rows={2}
                              maxLength={400}
                              value={editMemorySummary}
                              onChange={(e) =>
                                setEditMemorySummary(e.target.value)
                              }
                              className="unsaid-input w-full px-2.5 py-1.5 rounded-lg text-xs resize-none"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingMemoryId(null)}
                                className="unsaid-btn-secondary h-7 px-2.5 text-[11px]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!editMemorySummary.trim()}
                                onClick={() => handleSaveMemoryEdit(item.memoryId)}
                                className="unsaid-btn-primary h-7 px-2.5 text-[11px]"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="space-y-0.5 min-w-0">
                              <span className="text-[11px] font-medium text-[#C4B5FD]">
                                {item.theme}
                              </span>
                              <p className="text-xs text-[#EDE9FE] leading-relaxed">
                                {item.summary}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label="Edit memory note"
                                onClick={() => {
                                  setEditingMemoryId(item.memoryId);
                                  setEditMemoryTheme(item.theme);
                                  setEditMemorySummary(item.summary);
                                }}
                                className="p-1 text-[#7D7594] hover:text-[#EDE9FE] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Delete memory note"
                                onClick={() =>
                                  deleteAiMemoryItem(userId, item.memoryId)
                                }
                                className="p-1 text-[#7D7594] hover:text-[#FDA4AF] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

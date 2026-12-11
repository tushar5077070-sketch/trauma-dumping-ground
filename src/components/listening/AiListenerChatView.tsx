import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  Brain,
  Check,
  FileText,
  HeartHandshake,
  Loader2,
  Mic,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AI_LISTENING_MODES,
  type AiChatMessage,
  type AiConversation,
  type AiListeningMode,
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
  onBack: () => void;
  onSwitchToHuman: () => void;
  onOpenCrisisSupport: () => void;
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
  onBack,
  onSwitchToHuman,
  onOpenCrisisSupport,
}) => {
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [activeMode, setActiveMode] = useState<AiListeningMode>('just_listen');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [suggestedFollowUp, setSuggestedFollowUp] = useState<string>('');

  // Optional AI Memory Drawer
  const [memoryDrawerOpen, setMemoryDrawerOpen] = useState(false);
  const [newMemoryTheme, setNewMemoryTheme] = useState('');
  const [newMemorySummary, setNewMemorySummary] = useState('');
  const [savingMemorySettings, setSavingMemorySettings] = useState(false);

  // Conversation Summary state
  const [summarizing, setSummarizing] = useState(false);
  const [summaryPreview, setSummaryPreview] =
    useState<AiConversationSummaryPayload | null>(null);
  const [savedSuggestedMemory, setSavedSuggestedMemory] = useState(false);

  // Optional Voice-to-Text input (explicitly triggered by user; never recorded in background)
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

  useEffect(() => {
    if (activeConversation && activeConversation.conversationId !== activeConversationId) {
      setActiveConversationId(activeConversation.conversationId);
      setActiveMode(activeConversation.activeMode);
    }
  }, [activeConversation, activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, sending]);

  const activeModeMeta =
    AI_LISTENING_MODES.find((m) => m.id === activeMode) || AI_LISTENING_MODES[0];

  const handleStartNewConversation = async () => {
    setErrorMessage('');
    setSummaryPreview(null);
    setSuggestedFollowUp('');
    try {
      const id = await createAiConversation({
        userId,
        mode: activeMode,
        title: `${activeModeMeta.label} Session`,
      });
      setActiveConversationId(id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to create a new conversation.'
      );
    }
  };

  const handleChangeMode = async (nextMode: AiListeningMode) => {
    setActiveMode(nextMode);
    if (activeConversation) {
      try {
        await updateAiConversation({
          userId,
          conversationId: activeConversation.conversationId,
          title: activeConversation.title,
          activeMode: nextMode,
          summary: activeConversation.summary,
          messages: activeConversation.messages,
        });
      } catch {
        // Mode still updates locally for the next message
      }
    }
  };

  const handleSend = async (overrideText?: string) => {
    const clean = (overrideText ?? draft).trim();
    if (!clean || sending) return;

    setErrorMessage('');
    setSuggestedFollowUp('');
    setSending(true);
    setDraft('');

    try {
      let convId = activeConversation?.conversationId || null;
      let baseMessages: AiChatMessage[] = activeConversation?.messages || [];
      let baseTitle = activeConversation?.title || '';
      const baseSummary = activeConversation?.summary || '';

      if (!convId) {
        baseTitle =
          clean.length > 46 ? `${clean.slice(0, 44).trim()}...` : clean;
        convId = await createAiConversation({
          userId,
          mode: activeMode,
          title: baseTitle,
        });
        setActiveConversationId(convId);
        baseMessages = [];
      } else if (
        baseMessages.length === 0 &&
        (!baseTitle || baseTitle.includes('Session') || baseTitle === 'New Listening Space')
      ) {
        baseTitle =
          clean.length > 46 ? `${clean.slice(0, 44).trim()}...` : clean;
      }

      const userTurn: AiChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: clean,
        mode: activeMode,
        createdAtIso: new Date().toISOString(),
      };

      const withUser = [...baseMessages, userTurn];
      await updateAiConversation({
        userId,
        conversationId: convId,
        title: baseTitle || 'Quiet Conversation',
        activeMode,
        summary: baseSummary,
        messages: withUser,
      });

      const aiResult = await requestAiListenerReply({
        message: clean,
        mode: activeMode,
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
        mode: activeMode,
        createdAtIso: new Date().toISOString(),
        safetyLevel,
        safetyGuidance,
      };

      await updateAiConversation({
        userId,
        conversationId: convId,
        title: baseTitle || 'Quiet Conversation',
        activeMode,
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
    if (!activeConversation || activeConversation.messages.length < 2 || summarizing) {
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

  const handleVoiceToggle = async () => {
    if (recordingVoice && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingVoice(false);
      return;
    }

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
            setErrorMessage('No clear speech was detected. Try speaking a little closer.');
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
      {/* Top Bar: Clear AI Identity + Mode Switcher + Memory Controls */}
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
              <h1 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1E2421]">
                Unsaid AI Listener
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-[#EAF0EC] border border-[#C9DBD0] text-[10px] font-semibold uppercase tracking-wider text-[#2F5241]">
                AI · Not a Human
              </span>
            </div>
            <p className="text-xs text-[#5C6660]">
              Patient, private reflection whenever you need to be heard. Never diagnoses or replaces real human care.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMemoryDrawerOpen(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
              memoryEnabled
                ? 'bg-[#EAF0EC] border-[#C9DBD0] text-[#1F3A2D]'
                : 'bg-white border-[#E7E2D8] text-[#4C5650] hover:border-[#CFC8B9]'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>AI Memory: {memoryEnabled ? `On (${memories.length})` : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateSummary}
            disabled={
              summarizing ||
              !activeConversation ||
              activeConversation.messages.length < 2
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E7E2D8] hover:border-[#CFC8B9] disabled:opacity-50 text-xs font-medium text-[#4C5650] cursor-pointer"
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
            onClick={onSwitchToHuman}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] hover:bg-[#F1EEE7] text-xs font-medium text-[#2F5241] cursor-pointer"
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Talk to a Human Instead</span>
          </button>
        </div>
      </div>

      {/* 5 Selectable Listening Modes (Switchable Anytime Mid-Conversation) */}
      <div className="bg-white border border-[#E7E2D8] rounded-2xl p-3 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5C6660]">
            Listening Mode · Change Anytime
          </p>
          <p className="text-xs text-[#5C6660] hidden sm:block">
            {activeModeMeta.tagline}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {AI_LISTENING_MODES.map((m) => {
            const selected = activeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleChangeMode(m.id)}
                className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#2F5241] border-[#2F5241] text-white'
                    : 'bg-[#FAF8F4] border-[#E7E2D8] text-[#1E2421] hover:border-[#C9DBD0]'
                }`}
              >
                <p className="text-xs font-semibold">{m.label}</p>
                <p
                  className={`text-[11px] line-clamp-1 mt-0.5 ${
                    selected ? 'text-emerald-100' : 'text-[#6B756F]'
                  }`}
                >
                  {m.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace: Conversations Sidebar + Live Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Private Conversation Threads */}
        <aside className="lg:col-span-3 bg-white border border-[#E7E2D8] rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6660]">
              Your Conversations
            </p>
            <button
              type="button"
              onClick={handleStartNewConversation}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF0EC] hover:bg-[#DCE7DF] text-[#1F3A2D] text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          {conversations.length === 0 ? (
            <p className="text-xs text-[#6B756F] py-3">
              Start typing on the right to begin your first private conversation.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[340px] lg:max-h-[460px] overflow-y-auto pr-0.5">
              {conversations.map((conv) => {
                const isSelected =
                  activeConversation?.conversationId === conv.conversationId;
                return (
                  <div
                    key={conv.conversationId}
                    className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-[#EAF0EC] border-[#C9DBD0]'
                        : 'bg-[#FAF8F4] border-transparent hover:border-[#E7E2D8]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConversationId(conv.conversationId);
                        setActiveMode(conv.activeMode);
                        setSummaryPreview(null);
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#1E2421] truncate">
                        {conv.title}
                      </p>
                      <p className="text-[11px] text-[#5C6660] mt-0.5">
                        {conv.messageCount} messages ·{' '}
                        {conv.updatedAt.toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      title="Delete conversation"
                      onClick={async () => {
                        await deleteAiConversation(userId, conv.conversationId);
                        if (activeConversationId === conv.conversationId) {
                          setActiveConversationId(null);
                        }
                      }}
                      className="p-1 rounded-md text-[#8A928D] hover:text-[#8B484E] hover:bg-white/70 cursor-pointer"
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
              className="w-full py-1.5 text-[11px] text-[#8B484E] hover:underline cursor-pointer"
            >
              Delete all AI conversation history
            </button>
          )}
        </aside>

        {/* Right: Active AI Conversation */}
        <section className="lg:col-span-9 bg-white border border-[#E7E2D8] rounded-2xl flex flex-col min-h-[540px] max-h-[680px] overflow-hidden">
          {/* Dynamic Safety Banner for Level 2 / Level 3 / Level 4 */}
          {latestSafetyAlert && (
            <div
              className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                latestSafetyAlert.level === 'level_4_immediate_danger' ||
                latestSafetyAlert.level === 'level_3_crisis'
                  ? 'bg-[#FAF2F3] border-[#EEDCDF] text-[#6F3339]'
                  : 'bg-[#FBF6EE] border-[#EFE1C9] text-[#6D5229]'
              }`}
            >
              <div className="flex items-start gap-2 text-xs leading-relaxed flex-1 min-w-[220px]">
                {latestSafetyAlert.level === 'level_4_immediate_danger' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>
                  {latestSafetyAlert.guidance ||
                    'Free, confidential human support is always available if you want to speak with a trained person.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenCrisisSupport}
                className="px-3 py-1.5 rounded-lg bg-[#8B484E] hover:bg-[#733A3F] text-white text-xs font-medium cursor-pointer shrink-0"
              >
                Open Helplines (Tele-MANAS 14416)
              </button>
            </div>
          )}

          {/* Optional Conversation Summary Banner */}
          {summaryPreview && (
            <div className="px-4 py-3 bg-[#F2F6F3] border-b border-[#DCE7DF] space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2F5241]">
                    Conversation Summary · {summaryPreview.title}
                  </p>
                  <p className="text-xs text-[#2B3731] mt-1 leading-relaxed">
                    {summaryPreview.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSummaryPreview(null)}
                  className="p-1 text-[#5C6660] hover:text-[#1E2421] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {summaryPreview.suggestedMemorySummary && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#DCE7DF]">
                  <p className="text-[11px] text-[#4C5650]">
                    Optional memory note ({summaryPreview.suggestedMemoryTheme}):{' '}
                    <em>“{summaryPreview.suggestedMemorySummary}”</em>
                  </p>
                  {savedSuggestedMemory ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2F5241]">
                      <Check className="w-3.5 h-3.5" /> Saved to your AI Memory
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2F5241] text-white text-[11px] font-medium cursor-pointer"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Save to AI Memory</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#FAF8F4]/50">
            {(!activeConversation || activeConversation.messages.length === 0) ? (
              <div className="max-w-lg mx-auto text-center py-10 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-editorial text-2xl font-semibold text-[#1E2421]">
                    I’m here to listen whenever you’re ready.
                  </h2>
                  <p className="text-sm text-[#5C6660] leading-relaxed">
                    {activeModeMeta.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSend(activeModeMeta.starterPrompt)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#DDD7CB] hover:border-[#2F5241] text-xs font-medium text-[#2F5241] cursor-pointer"
                >
                  <span>Try starter: “{activeModeMeta.starterPrompt}”</span>
                </button>
                <p className="text-[11px] text-[#7A847E]">
                  Your AI conversations are strictly private to your account, never shared with human listeners, and never used for model training.
                </p>
              </div>
            ) : (
              activeConversation.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const modeLabel =
                  AI_LISTENING_MODES.find((m) => m.id === msg.mode)?.shortLabel ||
                  'Listen';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-1.5 ${
                        isUser
                          ? 'bg-[#2F5241] text-white rounded-br-sm'
                          : 'bg-white border border-[#E7E2D8] text-[#1E2421] rounded-bl-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] opacity-75">
                        <span className="font-semibold uppercase tracking-wider">
                          {isUser ? 'You' : `Unsaid AI · ${modeLabel}`}
                        </span>
                        <span>{formatClock(msg.createdAtIso)}</span>
                      </div>
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-[#E7E2D8] text-xs text-[#5C6660]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F5241]" />
                  <span>Listening thoughtfully...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Optional Gentle Follow-up Suggestion */}
          {suggestedFollowUp && !sending && (
            <div className="px-4 py-2 bg-white border-t border-[#EFECE5] flex items-center gap-2 overflow-x-auto">
              <span className="text-[11px] text-[#6B756F] shrink-0">Continue with:</span>
              <button
                type="button"
                onClick={() => handleSend(suggestedFollowUp)}
                className="px-3 py-1 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] hover:border-[#2F5241] text-xs text-[#2F5241] whitespace-nowrap cursor-pointer"
              >
                {suggestedFollowUp}
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="px-4 py-2 bg-[#FAF2F3] border-t border-[#EEDCDF] text-xs text-[#8B484E]">
              {errorMessage}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 sm:p-4 bg-white border-t border-[#E7E2D8] flex items-end gap-2"
          >
            <button
              type="button"
              onClick={handleVoiceToggle}
              disabled={transcribingVoice || sending}
              title={
                recordingVoice
                  ? 'Stop speaking and transcribe'
                  : 'Speak your thoughts (explicitly triggered, never recorded in background)'
              }
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border shrink-0 transition-colors cursor-pointer ${
                recordingVoice
                  ? 'bg-[#8B484E] border-[#8B484E] text-white'
                  : 'bg-[#FAF8F4] border-[#DDD7CB] text-[#4C5650] hover:border-[#2F5241]'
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
                  ? 'Listening to your voice... tap stop when done.'
                  : `Share what's on your mind (${activeModeMeta.label} mode)...`
              }
              className="flex-1 resize-none px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] focus:outline-none focus:border-[#2F5241]"
            />

            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>

      {/* Optional User-Controlled AI Memory Drawer */}
      {memoryDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Memory controls"
          className="fixed inset-0 z-50 bg-stone-950/40 backdrop-blur-xs flex justify-end"
          onClick={() => setMemoryDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FAF8F4] h-full border-l border-[#E7E2D8] p-5 flex flex-col gap-4 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E7E2D8] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1E2421]">
                  Optional AI Memory
                </h2>
                <p className="text-xs text-[#5C6660]">
                  You decide what Unsaid AI remembers — off by default.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemoryDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#5C6660] hover:bg-stone-200/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white border border-[#E7E2D8] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#1E2421]">
                    Use Saved Memories in Replies
                  </p>
                  <p className="text-xs text-[#5C6660]">
                    {memoryEnabled
                      ? 'The AI Listener may gently reference the notes you explicitly saved below.'
                      : 'Paused. The AI Listener only reads your current conversation.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingMemorySettings}
                  onClick={handleToggleMemory}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    memoryEnabled
                      ? 'bg-[#2F5241] text-white'
                      : 'bg-[#F1EEE7] text-[#4C5650] border border-[#DDD7CB]'
                  }`}
                >
                  {memoryEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
              <p className="text-[11px] text-[#6B756F] leading-relaxed border-t border-[#EFECE5] pt-2.5">
                <strong>What is stored:</strong> Only short reflection notes you explicitly
                save below. Private AI conversations and memories are NEVER shared with
                human listeners and NEVER used to train foundation models.
              </p>
            </div>

            {/* Add custom memory note */}
            <form
              onSubmit={handleSaveManualMemory}
              className="p-4 rounded-xl bg-white border border-[#E7E2D8] space-y-2.5"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6660]">
                Add a Note for Future Reflection
              </p>
              <input
                type="text"
                value={newMemoryTheme}
                onChange={(e) => setNewMemoryTheme(e.target.value)}
                placeholder="Theme (e.g., Career transition, Family boundaries)"
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] text-xs text-[#1E2421]"
              />
              <textarea
                rows={2}
                value={newMemorySummary}
                onChange={(e) => setNewMemorySummary(e.target.value)}
                placeholder="What would you like the AI Listener to keep in mind?"
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] border border-[#DDD7CB] text-xs text-[#1E2421] resize-none"
              />
              <button
                type="submit"
                disabled={!newMemorySummary.trim()}
                className="px-3.5 py-1.5 rounded-lg bg-[#2F5241] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                Save Memory Note
              </button>
            </form>

            {/* Stored memories list with individual deletion */}
            <div className="space-y-2 flex-1">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6660]">
                  Saved Memories ({memories.length})
                </p>
                {memories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => deleteAllAiMemories(userId)}
                    className="text-[11px] text-[#8B484E] hover:underline cursor-pointer"
                  >
                    Clear all memories
                  </button>
                )}
              </div>

              {memories.length === 0 ? (
                <p className="text-xs text-[#6B756F] bg-white border border-[#E7E2D8] rounded-xl p-4">
                  No memories stored yet. You can add one above or use the “Summarise”
                  button after a conversation to save a gentle takeaway.
                </p>
              ) : (
                <div className="space-y-2">
                  {memories.map((item) => (
                    <div
                      key={item.memoryId}
                      className="p-3 rounded-xl bg-white border border-[#E7E2D8] flex items-start justify-between gap-2.5"
                    >
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2F5241]">
                          {item.theme}
                        </span>
                        <p className="text-xs text-[#1E2421] leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        title="Delete this memory"
                        onClick={() => deleteAiMemoryItem(userId, item.memoryId)}
                        className="p-1 text-[#8A928D] hover:text-[#8B484E] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

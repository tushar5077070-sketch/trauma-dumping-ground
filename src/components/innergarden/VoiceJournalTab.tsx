import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Feather,
  FileAudio,
  FileText,
  Loader2,
  Mic,
  Pause,
  Pencil,
  Play,
  Square,
  Trash2,
  VolumeX,
} from 'lucide-react';
import {
  InnerAiServerStatus,
  InnerEmotionItem,
  InnerEntryKind,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerStorageChoice,
} from '../../types/garden';
import {
  classifyEmotionWithGemini,
  generateReflectionWithGemini,
  summarizeJournalWithGemini,
  transcribeAudioWithGemini,
} from '../../services/innerGardenAiService';
import {
  createInnerJournalEntry,
  deleteInnerJournalEntry,
  saveInnerPrivacyPrefs,
  updateInnerJournalEntry,
} from '../../services/innerGardenService';
import { getTodayIsoDate } from '../../services/secretGardenService';

interface VoiceJournalTabProps {
  userId: string;
  entries: InnerJournalEntry[];
  prefs: InnerPrivacyPrefs | null;
  aiStatus: InnerAiServerStatus | null;
}

const MAX_RECORDING_SECONDS = 90;

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VoiceJournalTab: React.FC<VoiceJournalTabProps> = ({
  userId,
  entries,
  prefs,
  aiStatus,
}) => {
  const [recordingState, setRecordingState] = useState<
    'idle' | 'recording' | 'paused' | 'preview'
  >('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pendingAudioUrl, setPendingAudioUrl] = useState<string | null>(null);
  const [pendingMimeType, setPendingMimeType] = useState('audio/webm');

  const [title, setTitle] = useState('');
  const [transcript, setTranscript] = useState('');
  const [recordedDate, setRecordedDate] = useState(() => getTodayIsoDate());
  const [storageChoice, setStorageChoice] = useState<InnerStorageChoice>('transcript');
  const [allowAiForEntry, setAllowAiForEntry] = useState(false);

  const [processingLabel, setProcessingLabel] = useState<string | null>(null);
  const [draftAiSummary, setDraftAiSummary] = useState('');
  const [draftAiReflection, setDraftAiReflection] = useState('');
  const [draftPrimaryEmotion, setDraftPrimaryEmotion] = useState('');
  const [draftEmotions, setDraftEmotions] = useState<InnerEmotionItem[]>([]);
  const [draftThemes, setDraftThemes] = useState<string[]>([]);
  const [draftEmotionNote, setDraftEmotionNote] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTranscript, setEditTranscript] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);

  const aiConsent = Boolean(prefs?.allowAiProcessingConsent);
  const audioConsent = Boolean(prefs?.allowAudioStorageConsent);

  const stopWaveformLoop = () => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  };

  const cleanupMedia = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopWaveformLoop();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, []);

  useEffect(() => {
    if (recordingState === 'recording') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bars = 40;
    const barWidth = 4;
    const gap = (w - bars * barWidth) / (bars - 1);
    ctx.fillStyle =
      recordingState === 'paused' ? '#FBBF24' : 'rgba(196,181,253,0.22)';

    for (let i = 0; i < bars; i++) {
      const x = i * (barWidth + gap);
      const barH = recordingState === 'paused' ? 10 : 6;
      const y = (h - barH) / 2;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barH, 2);
      ctx.fill();
    }
  }, [recordingState]);

  const startWaveformVisualization = (stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas || !analyserRef.current) return;
        const c = canvas.getContext('2d');
        if (!c) return;

        analyserRef.current.getByteFrequencyData(dataArray);
        const w = canvas.width;
        const h = canvas.height;
        c.clearRect(0, 0, w, h);

        const bars = 40;
        const barWidth = 4;
        const gap = (w - bars * barWidth) / (bars - 1);

        for (let i = 0; i < bars; i++) {
          const val = dataArray[i % dataArray.length] / 255;
          const barH = Math.max(6, Math.round(val * (h - 10)));
          const x = i * (barWidth + gap);
          const y = (h - barH) / 2;
          c.fillStyle =
            val > 0.55 ? '#FDA4AF' : val > 0.25 ? '#C4B5FD' : '#8B5CF6';
          c.beginPath();
          c.roundRect(x, y, barWidth, barH, 2);
          c.fill();
        }
        animFrameRef.current = requestAnimationFrame(draw);
      };

      animFrameRef.current = requestAnimationFrame(draw);
    } catch {
      // AudioContext unavailable in restricted mode
    }
  };

  const startTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
    }
    timerRef.current = window.setInterval(() => {
      secondsRef.current += 1;
      setElapsedSeconds(secondsRef.current);
      if (secondsRef.current >= MAX_RECORDING_SECONDS) {
        handleStopRecording();
      }
    }, 1000);
  };

  const resetDraft = () => {
    setPendingAudioUrl(null);
    setTitle('');
    setTranscript('');
    setRecordedDate(getTodayIsoDate());
    setElapsedSeconds(0);
    secondsRef.current = 0;
    setDraftAiSummary('');
    setDraftAiReflection('');
    setDraftPrimaryEmotion('');
    setDraftEmotions([]);
    setDraftThemes([]);
    setDraftEmotionNote('');
    setRecordingState('idle');
  };

  const runTranscription = async (dataUrl: string, mime: string) => {
    if (!aiConsent) return;
    if (aiStatus && !aiStatus.configured) {
      setStatusError(
        'Server AI transcription is currently unavailable. You can still type or edit your transcript manually.'
      );
      return;
    }

    setProcessingLabel('Transcribing voice note...');
    setStatusError(null);
    try {
      const result = await transcribeAudioWithGemini({
        audioBase64: dataUrl,
        mimeType: mime,
        aiConsent: true,
      });
      if (result.transcript) {
        setTranscript(result.transcript);
        setFeedback('Voice note transcribed. Review or edit before saving.');
      } else {
        setStatusError(
          'No clear speech was detected. You can type your thoughts manually or re-record.'
        );
      }
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Transcription failed.'
      );
    } finally {
      setProcessingLabel(null);
    }
  };

  const handleStartRecording = async () => {
    setStatusError(null);
    setFeedback(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setStatusError(
        'Microphone recording is not supported in this browser.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const chosenMime =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, {
            mimeType: chosenMime,
            audioBitsPerSecond: 16000,
          })
        : new MediaRecorder(stream, { audioBitsPerSecond: 16000 });

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          setPendingAudioUrl(dataUrl);
          setPendingMimeType(mime);
          setRecordingState('preview');
          if (aiConsent && dataUrl) {
            void runTranscription(dataUrl, mime);
          }
        };
        reader.readAsDataURL(blob);
        cleanupMedia();
      };

      mediaRecorderRef.current = recorder;
      secondsRef.current = 0;
      setElapsedSeconds(0);
      setPendingAudioUrl(null);
      setTranscript('');
      setDraftAiSummary('');
      setDraftAiReflection('');
      setDraftPrimaryEmotion('');
      setDraftEmotions([]);
      setDraftEmotionNote('');

      recorder.start(500);
      setRecordingState('recording');
      setAllowAiForEntry(aiConsent);
      startWaveformVisualization(stream);
      startTimer();
    } catch (err) {
      cleanupMedia();
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('denied') || msg.includes('NotAllowed')) {
        setStatusError(
          'Microphone access was declined. Enable microphone permission in your browser when ready.'
        );
      } else {
        setStatusError('Could not access a microphone on this device.');
      }
    }
  };

  const handlePauseOrResume = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (recordingState === 'recording' && rec.state === 'recording') {
      rec.pause();
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      setRecordingState('paused');
    } else if (recordingState === 'paused' && rec.state === 'paused') {
      rec.resume();
      setRecordingState('recording');
      if (streamRef.current) startWaveformVisualization(streamRef.current);
      startTimer();
    }
  };

  const handleStopRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupMedia();
      setRecordingState('idle');
    }
  };

  const handleGenerateAiInsights = async () => {
    if (!aiConsent) {
      setStatusError(
        'Enable AI consent in the controls above before analyzing this entry.'
      );
      return;
    }
    if (transcript.trim().length < 8) {
      setStatusError(
        'Please transcribe or write at least a few words before requesting a reflection.'
      );
      return;
    }

    setProcessingLabel('Composing summary and gentle reflection...');
    setStatusError(null);
    setFeedback(null);

    try {
      const [sumRes, emoRes, reflRes] = await Promise.all([
        summarizeJournalWithGemini({
          text: transcript,
          title,
          entryDate: recordedDate,
          aiConsent: true,
        }),
        classifyEmotionWithGemini({
          text: transcript,
          aiConsent: true,
        }),
        generateReflectionWithGemini({
          mode: 'entry',
          singleText: transcript,
          aiConsent: true,
        }),
      ]);

      setDraftAiSummary(sumRes.summary);
      if (!title.trim() && sumRes.suggestedTitle) {
        setTitle(sumRes.suggestedTitle);
      }
      setDraftPrimaryEmotion(emoRes.primaryEmotion);
      setDraftEmotions(emoRes.emotions);
      setDraftEmotionNote(emoRes.interpretationNote);
      setDraftAiReflection(reflRes.reflectionText);
      setDraftThemes(reflRes.recurringThemes);
      setAllowAiForEntry(true);
      setFeedback('Reflection and emotional tone added below.');
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Unable to run reflection right now.'
      );
    } finally {
      setProcessingLabel(null);
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const wantsAudio = storageChoice === 'audio' || storageChoice === 'both';
    if (wantsAudio && !audioConsent) {
      setStatusError(
        'Enable "Store private audio clips" consent above, or choose "Transcript Only".'
      );
      return;
    }

    if (wantsAudio && !pendingAudioUrl) {
      setStatusError(
        'No audio clip recorded. Switch to Transcript Only or record first.'
      );
      return;
    }

    if (storageChoice !== 'audio' && transcript.trim().length === 0) {
      setStatusError(
        'Please write or transcribe text before saving as Transcript Only or Both.'
      );
      return;
    }

    setIsSaving(true);
    setStatusError(null);
    setFeedback(null);

    try {
      const entryKind: InnerEntryKind =
        storageChoice === 'both'
          ? 'voice_and_text'
          : storageChoice === 'audio'
          ? 'voice'
          : 'text';

      await createInnerJournalEntry(userId, {
        entryKind,
        storageChoice,
        title: title.trim() || 'Voice Reflection',
        transcript: transcript.trim(),
        durationSeconds: pendingAudioUrl ? Math.max(1, elapsedSeconds) : 0,
        mimeType: pendingMimeType,
        audioDataUrl: wantsAudio && pendingAudioUrl ? pendingAudioUrl : '',
        recordedDate,
        allowAiAnalysis: allowAiForEntry,
        aiSummary: draftAiSummary,
        aiReflection: draftAiReflection,
        primaryEmotion: draftPrimaryEmotion,
        emotions: draftEmotions,
        themes: draftThemes,
        emotionConfidenceNote: draftEmotionNote,
      });

      setFeedback('Saved privately to your vault.');
      resetDraft();
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Could not save entry right now.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleGrantAudioConsentQuick = async () => {
    try {
      await saveInnerPrivacyPrefs(userId, {
        allowAudioStorageConsent: true,
        allowAiProcessingConsent: aiConsent,
      });
      setFeedback('Private audio storage consent enabled.');
      setStatusError(null);
    } catch {
      setStatusError('Unable to update consent right now.');
    }
  };

  const handleSaveInlineEdit = async (entryId: string) => {
    try {
      await updateInnerJournalEntry(userId, entryId, {
        title: editTitle.trim() || 'Voice Reflection',
        transcript: editTranscript,
      });
      setEditingEntryId(null);
      setFeedback('Transcript updated.');
    } catch {
      setStatusError('Unable to update entry.');
    }
  };

  const handleRemoveAudioOnly = async (entry: InnerJournalEntry) => {
    try {
      await updateInnerJournalEntry(userId, entry.entryId, {
        audioDataUrl: '',
        durationSeconds: 0,
        mimeType: '',
        storageChoice: 'transcript',
        entryKind: 'text',
      });
      setFeedback('Audio deleted; transcript preserved.');
    } catch {
      setStatusError('Could not delete audio clip.');
    }
  };

  const handleRemoveTranscriptOnly = async (entry: InnerJournalEntry) => {
    try {
      await updateInnerJournalEntry(userId, entry.entryId, {
        transcript: '',
        aiSummary: '',
        aiReflection: '',
        primaryEmotion: '',
        emotions: [],
        themes: [],
        emotionConfidenceNote: '',
        storageChoice: 'audio',
        entryKind: 'voice',
      });
      setFeedback('Transcript deleted; audio clip preserved.');
    } catch {
      setStatusError('Could not delete transcript.');
    }
  };

  const handleDeleteEntireEntry = async (entryId: string) => {
    if (confirmDeleteId !== entryId) {
      setConfirmDeleteId(entryId);
      return;
    }
    try {
      await deleteInnerJournalEntry(userId, entryId);
      setConfirmDeleteId(null);
      setFeedback('Journal entry deleted.');
    } catch {
      setStatusError('Failed to delete entry.');
    }
  };

  const voiceOrMixedEntries = entries.filter(
    (e) => e.audioDataUrl || e.entryKind !== 'text' || e.transcript
  );

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.22)] text-xs text-[#EDE9FE]">
          <Check className="w-4 h-4 text-[#C4B5FD] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {statusError && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-xs text-[#FECDD3]">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusError}</span>
          </div>
          {(storageChoice === 'audio' || storageChoice === 'both') &&
            !audioConsent && (
              <button
                type="button"
                onClick={handleGrantAudioConsentQuick}
                className="h-7 px-2.5 rounded-lg bg-rose-600/85 text-white text-[11px] font-medium shrink-0 cursor-pointer"
              >
                Enable Audio Storage
              </button>
            )}
        </div>
      )}

      {/* Recorder Studio */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.14)] space-y-5">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium text-[#CFC6E4]">
            <span
              className={`inline-block w-2 h-2 rounded-full ${
                recordingState === 'recording'
                  ? 'bg-[#FDA4AF]'
                  : recordingState === 'paused'
                  ? 'bg-amber-400'
                  : processingLabel
                  ? 'bg-[#C4B5FD]'
                  : 'bg-[#4E4566]'
              }`}
              aria-hidden="true"
            />
            <span>
              {processingLabel
                ? processingLabel
                : recordingState === 'recording'
                ? 'Listening · Microphone active'
                : recordingState === 'paused'
                ? 'Recording paused'
                : recordingState === 'preview'
                ? 'Review & save transcript'
                : 'Ready to record'}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            width={340}
            height={56}
            aria-label="Live microphone waveform"
            className="w-full max-w-[340px] h-14 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)]"
          />

          <p className="font-mono text-2xl font-medium text-[#F3F0FA] tabular-nums">
            {formatTimer(elapsedSeconds)}{' '}
            <span className="text-xs font-normal text-[#7D7594]">
              / {formatTimer(MAX_RECORDING_SECONDS)}
            </span>
          </p>

          <p className="text-xs text-[#8D84A5] max-w-md leading-relaxed">
            Microphone access is only requested when you tap Start Recording.
            Transcript-only saves keep text without storing raw audio.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {recordingState === 'idle' && (
              <button
                type="button"
                onClick={handleStartRecording}
                className="unsaid-btn-primary h-11 px-6 text-xs sm:text-sm"
              >
                <Mic className="w-4 h-4" />
                <span>Start Recording</span>
              </button>
            )}

            {(recordingState === 'recording' || recordingState === 'paused') && (
              <>
                <button
                  type="button"
                  onClick={handlePauseOrResume}
                  className="unsaid-btn-secondary h-11 px-4 text-xs"
                >
                  {recordingState === 'recording' ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Resume</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="h-11 px-4 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  <span>Stop & Review</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Review & Save */}
        {recordingState === 'preview' && pendingAudioUrl && (
          <form
            onSubmit={handleSaveEntry}
            className="pt-5 border-t border-[rgba(196,181,253,0.10)] space-y-4"
          >
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#CFC6E4]">Audio playback</p>
              <audio controls src={pendingAudioUrl} className="w-full h-10" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label
                  htmlFor="ig-voice-title"
                  className="block text-[11px] font-medium text-[#CFC6E4]"
                >
                  Title (optional)
                </label>
                <input
                  id="ig-voice-title"
                  type="text"
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Give this moment a quiet name..."
                  className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="ig-voice-date"
                  className="block text-[11px] font-medium text-[#CFC6E4]"
                >
                  Date
                </label>
                <input
                  id="ig-voice-date"
                  type="date"
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                  className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ig-voice-transcript"
                  className="text-xs font-medium text-[#CFC6E4]"
                >
                  Transcript (editable)
                </label>

                <button
                  type="button"
                  disabled={Boolean(processingLabel) || !aiConsent}
                  onClick={() =>
                    void runTranscription(pendingAudioUrl, pendingMimeType)
                  }
                  className="unsaid-btn-secondary h-8 px-3 text-xs"
                >
                  {processingLabel?.includes('Transcribing') ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  )}
                  <span>
                    {aiConsent
                      ? 'Transcribe Audio'
                      : 'Enable AI Consent Above'}
                  </span>
                </button>
              </div>

              <textarea
                id="ig-voice-transcript"
                rows={4}
                maxLength={8000}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={
                  aiConsent
                    ? 'Your transcript will appear here — edit freely...'
                    : 'AI consent is off — type your notes manually or enable consent above.'
                }
                className="unsaid-input w-full rounded-xl px-4 py-3 text-sm leading-relaxed resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#CFC6E4]">
                What would you like to keep?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'transcript', label: 'Transcript Only (Recommended)' },
                    { id: 'both', label: 'Audio + Transcript' },
                    { id: 'audio', label: 'Audio Only' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={storageChoice === opt.id}
                    onClick={() => setStorageChoice(opt.id)}
                    className={`h-10 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                      storageChoice === opt.id
                        ? 'bg-[rgba(139,92,246,0.22)] border-[rgba(196,181,253,0.34)] text-[#F3F0FA]'
                        : 'bg-white/[0.02] text-[#958CB0] border-[rgba(196,181,253,0.10)] hover:text-[#EDE9FE]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)]">
              <label className="inline-flex items-center gap-2 text-xs text-[#CFC6E4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAiForEntry}
                  onChange={(e) => setAllowAiForEntry(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#8B5CF6]"
                />
                <span>Allow AI to include this entry in reflections</span>
              </label>

              <button
                type="button"
                disabled={
                  Boolean(processingLabel) ||
                  !aiConsent ||
                  transcript.trim().length < 8
                }
                onClick={handleGenerateAiInsights}
                className="unsaid-btn-secondary h-9 px-3.5 text-xs shrink-0"
              >
                {processingLabel?.includes('Composing') ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Feather className="w-3.5 h-3.5 text-[#C4B5FD]" />
                )}
                <span>Generate Reflection</span>
              </button>
            </div>

            {(draftAiReflection || draftPrimaryEmotion) && (
              <div className="p-4 rounded-xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.18)] space-y-2 text-xs text-[#EDE9FE]">
                {draftPrimaryEmotion && (
                  <p className="font-semibold">
                    Tone: {draftPrimaryEmotion}
                    <span className="font-normal text-[#A9A0BE]">
                      {' '}
                      · {draftEmotionNote || 'Tentative estimate, not a diagnosis'}
                    </span>
                  </p>
                )}
                {draftAiSummary && <p className="text-[#CFC6E4]">{draftAiSummary}</p>}
                {draftAiReflection && (
                  <p className="italic leading-relaxed">“{draftAiReflection}”</p>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={resetDraft}
                className="unsaid-btn-secondary h-10 px-4 text-xs"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="unsaid-btn-primary h-10 px-5 text-xs"
              >
                {isSaving ? 'Saving...' : 'Save Privately'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Saved Entries */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium text-[#958CB0] tabular-nums">
          Saved voice & transcript entries ({voiceOrMixedEntries.length})
        </h3>

        {voiceOrMixedEntries.length === 0 ? (
          <div className="p-9 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
            <Mic className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
            <p className="font-editorial text-xl text-[#F3F0FA]">
              No voice notes saved yet.
            </p>
            <p className="text-xs text-[#958CB0] max-w-md mx-auto">
              Tap Start Recording whenever speaking feels easier than typing.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {voiceOrMixedEntries.map((entry) => {
              const isEditing = editingEntryId === entry.entryId;
              const hasAudio = Boolean(entry.audioDataUrl);
              const hasTranscript = Boolean(entry.transcript.trim());

              return (
                <article
                  key={entry.entryId}
                  className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8D84A5]">
                        <span className="tabular-nums">{entry.recordedDate}</span>
                        {entry.durationSeconds > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatTimer(entry.durationSeconds)}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.storageChoice === 'both'
                            ? 'Audio & Transcript'
                            : entry.storageChoice === 'audio'
                            ? 'Audio Only'
                            : 'Transcript Only'}
                        </span>
                        {entry.primaryEmotion && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#C4B5FD]">
                              {entry.primaryEmotion}
                            </span>
                          </>
                        )}
                      </p>

                      {!isEditing && (
                        <h4 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                          {entry.title || 'Voice Reflection'}
                        </h4>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEntryId(entry.entryId);
                          setEditTitle(entry.title);
                          setEditTranscript(entry.transcript);
                        }}
                        className="unsaid-btn-secondary h-8 px-2.5 text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {hasAudio && hasTranscript && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRemoveAudioOnly(entry)}
                            aria-label="Delete audio only"
                            className="unsaid-btn-secondary h-8 px-2.5 text-xs"
                          >
                            <VolumeX className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveTranscriptOnly(entry)}
                            aria-label="Delete transcript only"
                            className="unsaid-btn-secondary h-8 px-2.5 text-xs"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteEntireEntry(entry.entryId)}
                        className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                          confirmDeleteId === entry.entryId
                            ? 'bg-rose-600/90 text-white border-rose-500'
                            : 'bg-white/[0.02] hover:bg-[rgba(253,164,175,0.10)] text-[#FDA4AF] border-[rgba(253,164,175,0.22)]'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {confirmDeleteId === entry.entryId
                            ? 'Confirm'
                            : 'Delete'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.14)]">
                      <input
                        type="text"
                        maxLength={140}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Title"
                        className="unsaid-input w-full rounded-xl px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={4}
                        maxLength={8000}
                        value={editTranscript}
                        onChange={(e) => setEditTranscript(e.target.value)}
                        placeholder="Transcript text"
                        className="unsaid-input w-full rounded-xl px-3 py-2 text-sm"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingEntryId(null)}
                          className="unsaid-btn-secondary h-8 px-3 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveInlineEdit(entry.entryId)}
                          className="unsaid-btn-primary h-8 px-3.5 text-xs"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {hasAudio && (
                        <div className="flex items-center gap-2">
                          <FileAudio className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                          <audio
                            controls
                            src={entry.audioDataUrl}
                            className="w-full h-9"
                          />
                        </div>
                      )}

                      {hasTranscript && (
                        <p className="text-sm text-[#DDD6FE] leading-relaxed whitespace-pre-wrap break-words">
                          {entry.transcript}
                        </p>
                      )}

                      {entry.aiReflection && (
                        <div className="p-3.5 rounded-xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.16)] space-y-1">
                          <p className="text-[11px] font-medium text-[#C4B5FD]">
                            AI reflection
                          </p>
                          <p className="text-xs text-[#EDE9FE] leading-relaxed">
                            {entry.aiReflection}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

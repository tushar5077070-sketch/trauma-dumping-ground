import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
} from '../../types/garden';
import {
  extractThemesWithGemini,
  generateReflectionWithGemini,
} from '../../services/innerGardenAiService';
import {
  createInnerJournalEntry,
  createInnerReflectionMemory,
  deleteInnerJournalEntry,
  deleteInnerReflectionMemory,
  updateInnerJournalEntry,
  updateInnerReflectionMemory,
} from '../../services/innerGardenService';
import { addDaysIso, getTodayIsoDate } from '../../services/secretGardenService';

interface MemoryReflectionTabProps {
  userId: string;
  entries: InnerJournalEntry[];
  reflections: InnerReflectionMemory[];
  prefs: InnerPrivacyPrefs | null;
}

export const MemoryReflectionTab: React.FC<MemoryReflectionTabProps> = ({
  userId,
  entries,
  reflections,
  prefs,
}) => {
  const [periodType, setPeriodType] = useState<'weekly' | 'monthly'>('weekly');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showTextComposer, setShowTextComposer] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newText, setNewText] = useState('');
  const [newDate, setNewDate] = useState(() => getTodayIsoDate());
  const [newAllowAi, setNewAllowAi] = useState(false);
  const [isSavingText, setIsSavingText] = useState(false);

  const [editingReflectionId, setEditingReflectionId] = useState<string | null>(
    null
  );
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');
  const [editTakeaway, setEditTakeaway] = useState('');
  const [confirmDeleteReflectionId, setConfirmDeleteReflectionId] = useState<
    string | null
  >(null);

  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const aiConsent = Boolean(prefs?.allowAiProcessingConsent);

  const windowBounds = useMemo(() => {
    const today = getTodayIsoDate();
    const start =
      periodType === 'weekly'
        ? addDaysIso(new Date(), -7)
        : addDaysIso(new Date(), -30);
    return {
      start,
      end: today,
      label:
        periodType === 'weekly'
          ? `Weekly · ${start} to ${today}`
          : `Monthly · ${start} to ${today}`,
    };
  }, [periodType]);

  const optedInWindowEntries = useMemo(() => {
    return entries.filter((e) => {
      if (!e.allowAiAnalysis) return false;
      if (!e.transcript || e.transcript.trim().length < 5) return false;
      const d = e.recordedDate || getTodayIsoDate();
      return d >= windowBounds.start && d <= windowBounds.end;
    });
  }, [entries, windowBounds]);

  const handleCreateTextEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newText.trim().length < 5 || isSavingText) return;
    setIsSavingText(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      await createInnerJournalEntry(userId, {
        entryKind: 'text',
        storageChoice: 'transcript',
        title: newTitle.trim() || 'Private Entry',
        transcript: newText.trim(),
        recordedDate: newDate,
        allowAiAnalysis: newAllowAi,
      });
      setNewTitle('');
      setNewText('');
      setNewDate(getTodayIsoDate());
      setShowTextComposer(false);
      setFeedback('Private journal entry saved.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save journal entry.'
      );
    } finally {
      setIsSavingText(false);
    }
  };

  const handleToggleEntryAiOptIn = async (entry: InnerJournalEntry) => {
    try {
      await updateInnerJournalEntry(userId, entry.entryId, {
        allowAiAnalysis: !entry.allowAiAnalysis,
      });
      setFeedback(
        !entry.allowAiAnalysis
          ? 'Entry opted in for reflections.'
          : 'Entry excluded from AI analysis.'
      );
    } catch {
      setErrorMsg('Unable to update opt-in setting.');
    }
  };

  const handleGeneratePeriodReflection = async () => {
    if (!aiConsent) {
      setErrorMsg(
        'Enable AI consent in the controls above before generating reflections.'
      );
      return;
    }
    if (optedInWindowEntries.length === 0) {
      setErrorMsg(
        `No opted-in entries found in the ${periodType} window. Opt in at least one entry below first.`
      );
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const payloadEntries = optedInWindowEntries.map((e) => ({
        id: e.entryId,
        date: e.recordedDate,
        title: e.title,
        text: e.transcript,
      }));

      const themeResult = await extractThemesWithGemini({
        entries: payloadEntries.map((e) => ({
          id: e.id,
          date: e.date,
          text: e.text,
        })),
        aiConsent: true,
      });

      const reflectionResult = await generateReflectionWithGemini({
        mode: periodType,
        periodLabel: windowBounds.label,
        entries: payloadEntries,
        aiConsent: true,
      });

      const mergedThemes = Array.from(
        new Set([
          ...themeResult.themes.map((t) => t.theme),
          ...reflectionResult.recurringThemes,
        ])
      ).slice(0, 8);

      await createInnerReflectionMemory(userId, {
        periodType,
        periodLabel: windowBounds.label,
        periodStart: windowBounds.start,
        periodEnd: windowBounds.end,
        title: reflectionResult.title,
        reflectionText: reflectionResult.reflectionText,
        gentleTakeaway: reflectionResult.gentleTakeaway,
        recurringThemes: mergedThemes,
        sourceEntryIds: optedInWindowEntries.map((e) => e.entryId),
        entryCountAnalyzed: optedInWindowEntries.length,
      });

      setFeedback(
        `${periodType === 'weekly' ? 'Weekly' : 'Monthly'} reflection saved.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to generate reflection right now.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveReflectionEdit = async (reflectionId: string) => {
    try {
      await updateInnerReflectionMemory(userId, reflectionId, {
        title: editTitle,
        reflectionText: editText,
        gentleTakeaway: editTakeaway,
      });
      setEditingReflectionId(null);
      setFeedback('Reflection updated.');
    } catch {
      setErrorMsg('Unable to update reflection.');
    }
  };

  const handleDeleteReflection = async (reflectionId: string) => {
    if (confirmDeleteReflectionId !== reflectionId) {
      setConfirmDeleteReflectionId(reflectionId);
      return;
    }
    try {
      await deleteInnerReflectionMemory(userId, reflectionId);
      setConfirmDeleteReflectionId(null);
      setFeedback('Reflection removed.');
    } catch {
      setErrorMsg('Unable to remove reflection.');
    }
  };

  const handleRevisitEntry = (entryId: string) => {
    setHighlightedEntryId(entryId);
    const el = document.getElementById(`inner-entry-${entryId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      setHighlightedEntryId((curr) => (curr === entryId ? null : curr));
    }, 5000);
  };

  const entryMap = useMemo(() => {
    const map = new Map<string, InnerJournalEntry>();
    for (const e of entries) map.set(e.entryId, e);
    return map;
  }, [entries]);

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.22)] text-xs text-[#EDE9FE]">
          <Check className="w-4 h-4 text-[#C4B5FD] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-xs text-[#FECDD3]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Generator */}
      <section className="p-5 sm:p-6 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
              Reflection studio
            </h3>
            <p className="text-xs text-[#958CB0]">
              Reads only entries you explicitly opt in below.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] shrink-0 self-start">
            {(['weekly', 'monthly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={periodType === mode}
                onClick={() => setPeriodType(mode)}
                className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer ${
                  periodType === mode
                    ? 'bg-[rgba(139,92,246,0.24)] text-[#F3F0FA]'
                    : 'text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                {mode === 'weekly' ? 'Weekly (7d)' : 'Monthly (30d)'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.10)]">
          <div className="text-xs text-[#CFC6E4] space-y-0.5">
            <p className="font-medium tabular-nums">{windowBounds.label}</p>
            <p className="text-[#8D84A5]">
              <span className="font-mono tabular-nums text-[#F3F0FA]">
                {optedInWindowEntries.length}
              </span>{' '}
              opted-in {optedInWindowEntries.length === 1 ? 'entry' : 'entries'}{' '}
              in this window.
            </p>
          </div>

          <button
            type="button"
            disabled={
              isGenerating || !aiConsent || optedInWindowEntries.length === 0
            }
            onClick={handleGeneratePeriodReflection}
            className="unsaid-btn-primary h-10 px-4 text-xs shrink-0"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <BookOpen className="w-4 h-4" />
            )}
            <span>
              {isGenerating
                ? 'Composing...'
                : `Generate ${periodType === 'weekly' ? 'Weekly' : 'Monthly'}`}
            </span>
          </button>
        </div>
      </section>

      {/* Reflections Timeline */}
      <section className="space-y-3">
        <h3 className="text-xs font-medium text-[#958CB0] tabular-nums">
          Reflection timeline ({reflections.length})
        </h3>

        {reflections.length === 0 ? (
          <div className="p-9 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
            <Calendar className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
            <p className="font-editorial text-xl text-[#F3F0FA]">
              No reflections generated yet.
            </p>
            <p className="text-xs text-[#958CB0] max-w-md mx-auto">
              Opt in an entry below, enable AI consent, and generate whenever you feel ready.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reflections.map((refl) => {
              const isEditing = editingReflectionId === refl.reflectionId;
              return (
                <article
                  key={refl.reflectionId}
                  className="p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8D84A5]">
                        <span className="font-medium text-[#C4B5FD]">
                          {refl.periodType === 'monthly'
                            ? 'Monthly reflection'
                            : 'Weekly reflection'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{refl.periodLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {refl.entryCountAnalyzed} entries
                        </span>
                      </p>
                      {!isEditing && (
                        <h4 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
                          {refl.title}
                        </h4>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReflectionId(refl.reflectionId);
                          setEditTitle(refl.title);
                          setEditText(refl.reflectionText);
                          setEditTakeaway(refl.gentleTakeaway);
                        }}
                        className="unsaid-btn-secondary h-8 px-2.5 text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteReflection(refl.reflectionId)}
                        className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                          confirmDeleteReflectionId === refl.reflectionId
                            ? 'bg-rose-600/90 text-white border-rose-500'
                            : 'bg-white/[0.02] hover:bg-[rgba(253,164,175,0.10)] text-[#FDA4AF] border-[rgba(253,164,175,0.22)]'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {confirmDeleteReflectionId === refl.reflectionId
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
                        className="unsaid-input w-full rounded-xl px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={5}
                        maxLength={4000}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="unsaid-input w-full rounded-xl px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        maxLength={400}
                        value={editTakeaway}
                        onChange={(e) => setEditTakeaway(e.target.value)}
                        placeholder="Gentle takeaway"
                        className="unsaid-input w-full rounded-xl px-3 py-2 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingReflectionId(null)}
                          className="unsaid-btn-secondary h-8 px-3 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveReflectionEdit(refl.reflectionId)
                          }
                          className="unsaid-btn-primary h-8 px-3.5 text-xs"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-[#DDD6FE] leading-relaxed whitespace-pre-wrap">
                        {refl.reflectionText}
                      </p>

                      {refl.gentleTakeaway && (
                        <p className="text-xs text-[#EDE9FE] bg-[rgba(139,92,246,0.10)] border border-[rgba(196,181,253,0.18)] rounded-xl px-3.5 py-2.5">
                          {refl.gentleTakeaway}
                        </p>
                      )}

                      {refl.recurringThemes.length > 0 && (
                        <p className="text-xs text-[#958CB0]">
                          <span className="font-medium text-[#CFC6E4]">
                            Themes:
                          </span>{' '}
                          {refl.recurringThemes.join(' · ')}
                        </p>
                      )}

                      {refl.sourceEntryIds.length > 0 && (
                        <div className="pt-2 border-t border-[rgba(196,181,253,0.08)] flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-[#8D84A5]">
                            Source entries:
                          </span>
                          {refl.sourceEntryIds.map((srcId) => {
                            const found = entryMap.get(srcId);
                            return (
                              <button
                                key={srcId}
                                type="button"
                                onClick={() => handleRevisitEntry(srcId)}
                                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[11px] text-[#DDD6FE] cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>
                                  {found
                                    ? `${found.title || 'Entry'} (${found.recordedDate})`
                                    : 'View Entry'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Per-Entry AI Opt-In Bank */}
      <section className="space-y-3 pt-4 border-t border-[rgba(196,181,253,0.10)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-medium text-[#CFC6E4] tabular-nums">
              Private entries & AI opt-in ({entries.length})
            </h3>
            <p className="text-[11px] text-[#8D84A5]">
              Choose exactly which entries may be included in reflections.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowTextComposer((v) => !v)}
            className="unsaid-btn-secondary h-9 px-3.5 text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Write Entry</span>
          </button>
        </div>

        {showTextComposer && (
          <form
            onSubmit={handleCreateTextEntry}
            className="p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={140}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Entry title (optional)..."
                className="unsaid-input sm:col-span-2 rounded-xl px-3.5 py-2.5 text-sm"
              />
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="unsaid-input rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>

            <textarea
              rows={4}
              maxLength={8000}
              required
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Write your private thoughts here..."
              className="unsaid-input w-full rounded-xl px-4 py-3 text-sm leading-relaxed"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#CFC6E4] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newAllowAi}
                  onChange={(e) => setNewAllowAi(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#8B5CF6]"
                />
                <span>Allow AI analysis for this entry</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTextComposer(false)}
                  className="unsaid-btn-secondary h-9 px-3.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingText || newText.trim().length < 5}
                  className="unsaid-btn-primary h-9 px-4 text-xs"
                >
                  {isSavingText ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </div>
          </form>
        )}

        {entries.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
            <BookOpen className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
            <p className="font-editorial text-xl text-[#F3F0FA]">
              No private entries yet.
            </p>
            <p className="text-xs text-[#958CB0] max-w-md mx-auto">
              Record a voice note or write a page above to build your reflection history.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {entries.map((entry) => {
              const isHighlighted = highlightedEntryId === entry.entryId;
              return (
                <article
                  key={entry.entryId}
                  id={`inner-entry-${entry.entryId}`}
                  className={`p-4 rounded-2xl border transition-all space-y-2 ${
                    isHighlighted
                      ? 'bg-[rgba(139,92,246,0.14)] border-[rgba(196,181,253,0.45)]'
                      : 'bg-white/[0.025] border-[rgba(196,181,253,0.10)]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8D84A5]">
                        <span className="tabular-nums">{entry.recordedDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.entryKind === 'voice'
                            ? 'Voice note'
                            : entry.entryKind === 'voice_and_text'
                            ? 'Voice & transcript'
                            : 'Written entry'}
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
                      <h4 className="font-editorial text-lg font-semibold text-[#F3F0FA]">
                        {entry.title || 'Private Reflection'}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleEntryAiOptIn(entry)}
                        aria-pressed={entry.allowAiAnalysis}
                        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                          entry.allowAiAnalysis
                            ? 'bg-[rgba(139,92,246,0.18)] text-[#EDE9FE] border-[rgba(196,181,253,0.32)]'
                            : 'bg-white/[0.02] text-[#958CB0] border-[rgba(196,181,253,0.10)] hover:text-[#EDE9FE]'
                        }`}
                      >
                        <Shield className="w-3 h-3" />
                        <span>
                          {entry.allowAiAnalysis ? 'AI Opted-In' : 'Excluded'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void deleteInnerJournalEntry(userId, entry.entryId)
                        }
                        aria-label="Delete entry"
                        className="w-8 h-8 rounded-lg border border-[rgba(253,164,175,0.22)] text-[#FDA4AF] hover:bg-[rgba(253,164,175,0.10)] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {entry.transcript ? (
                    <p className="text-xs sm:text-sm text-[#DDD6FE] leading-relaxed whitespace-pre-wrap break-words">
                      {entry.transcript}
                    </p>
                  ) : (
                    <p className="text-xs italic text-[#7D7594]">
                      Audio-only clip (no written transcript stored).
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

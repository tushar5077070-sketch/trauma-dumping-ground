import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Calendar,
  Check,
  Lock,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DIARY_MOOD_TAGS, DiaryEntry } from '../../types/garden';
import {
  createDiaryEntry,
  deleteDiaryEntry,
  getTodayIsoDate,
  saveDiaryEntryAsMemory,
  updateDiaryEntry,
} from '../../services/secretGardenService';

interface PersonalDiaryViewProps {
  userId: string;
  entries: DiaryEntry[];
}

interface DiaryDraft {
  title: string;
  content: string;
  moodTag: string;
  entryDate: string;
  savedAtIso: string;
}

function draftStorageKey(userId: string): string {
  return `unsaid_diary_draft_${userId}`;
}

export const PersonalDiaryView: React.FC<PersonalDiaryViewProps> = ({
  userId,
  entries,
}) => {
  const [showComposer, setShowComposer] = useState(entries.length === 0);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [moodTag, setMoodTag] = useState('Quiet');
  const [entryDate, setEntryDate] = useState(() => getTodayIsoDate());
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [savedDraft, setSavedDraft] = useState<DiaryDraft | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftStorageKey(userId));
      if (!raw) {
        setSavedDraft(null);
        return;
      }
      const parsed = JSON.parse(raw) as Partial<DiaryDraft>;
      if (parsed && (parsed.title || parsed.content)) {
        setSavedDraft({
          title: String(parsed.title || ''),
          content: String(parsed.content || ''),
          moodTag: String(parsed.moodTag || 'Quiet'),
          entryDate: String(parsed.entryDate || getTodayIsoDate()),
          savedAtIso: String(parsed.savedAtIso || new Date().toISOString()),
        });
      }
    } catch {
      setSavedDraft(null);
    }
  }, [userId]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (dateFilter && (entry.entryDate || '') !== dateFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.content.toLowerCase().includes(q) ||
        (entry.moodTag || '').toLowerCase().includes(q) ||
        (entry.entryDate || '').toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, dateFilter]);

  const resetForm = () => {
    setEditingEntryId(null);
    setTitle('');
    setContent('');
    setMoodTag('Quiet');
    setEntryDate(getTodayIsoDate());
    setShowComposer(false);
  };

  const clearDraftStorage = () => {
    try {
      window.localStorage.removeItem(draftStorageKey(userId));
    } catch {
      // Ignore storage errors
    }
    setSavedDraft(null);
  };

  const handleSaveDraft = () => {
    if (!title.trim() && !content.trim()) {
      setErrorMsg('Write a few words first before saving a draft.');
      return;
    }
    const nextDraft: DiaryDraft = {
      title,
      content,
      moodTag,
      entryDate,
      savedAtIso: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(
        draftStorageKey(userId),
        JSON.stringify(nextDraft)
      );
      setSavedDraft(nextDraft);
      setErrorMsg(null);
      setFeedback('Draft saved privately on this device. Publish whenever ready.');
    } catch {
      setErrorMsg('Could not save draft in this browser.');
    }
  };

  const handleResumeDraft = () => {
    if (!savedDraft) return;
    setEditingEntryId(null);
    setTitle(savedDraft.title);
    setContent(savedDraft.content);
    setMoodTag(savedDraft.moodTag || 'Quiet');
    setEntryDate(savedDraft.entryDate || getTodayIsoDate());
    setShowComposer(true);
    setErrorMsg(null);
    setFeedback(null);
  };

  const openEdit = (entry: DiaryEntry) => {
    setEditingEntryId(entry.entryId);
    setTitle(entry.title);
    setContent(entry.content);
    setMoodTag(entry.moodTag || 'Quiet');
    setEntryDate(entry.entryDate || getTodayIsoDate());
    setShowComposer(true);
    setErrorMsg(null);
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (content.trim().length < 1 || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      if (editingEntryId) {
        await updateDiaryEntry(userId, editingEntryId, {
          title,
          content,
          moodTag,
          entryDate,
        });
        setFeedback('Diary entry updated privately.');
      } else {
        await createDiaryEntry(userId, {
          title,
          content,
          moodTag,
          entryDate,
        });
        clearDraftStorage();
        setFeedback('Entry saved to your private diary.');
      }
      resetForm();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to save diary entry right now. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (entryId: string) => {
    if (confirmDeleteId !== entryId) {
      setConfirmDeleteId(entryId);
      return;
    }
    try {
      await deleteDiaryEntry(userId, entryId);
      setConfirmDeleteId(null);
      setFeedback('Diary entry permanently removed.');
    } catch {
      setErrorMsg('Failed to remove diary entry.');
    }
  };

  const handleBookmarkToMemory = async (entry: DiaryEntry) => {
    try {
      await saveDiaryEntryAsMemory(userId, entry, 'Personal Milestones');
      setFeedback('Saved to Saved Kindness under Personal Milestones.');
    } catch {
      setErrorMsg('Could not bookmark this entry right now.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Privacy Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.16)]">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F3F0FA]">
            <Lock className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span>Strictly private diary</span>
          </div>
          <p className="text-xs text-[#B1A8C5]">
            Owner-only in your account — never posted publicly or shared.
          </p>
        </div>

        {!showComposer && (
          <button
            type="button"
            onClick={() => {
              setEditingEntryId(null);
              setTitle('');
              setContent('');
              setEntryDate(getTodayIsoDate());
              setShowComposer(true);
            }}
            className="unsaid-btn-primary h-9 px-4 text-xs shrink-0 self-start sm:self-center"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Entry</span>
          </button>
        )}
      </div>

      {/* Saved Draft Notice */}
      {savedDraft && !showComposer && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white/[0.03] border border-[rgba(196,181,253,0.18)]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#EDE9FE]">
              Saved draft on this device
              {savedDraft.title ? `: ${savedDraft.title}` : ''}
            </p>
            <p className="text-[11px] text-[#958CB0] truncate max-w-md mt-0.5">
              {savedDraft.content}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResumeDraft}
              className="unsaid-btn-primary h-8 px-3 text-xs"
            >
              Resume Draft
            </button>
            <button
              type="button"
              onClick={clearDraftStorage}
              className="unsaid-btn-secondary h-8 px-2.5 text-xs"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.22)] text-xs text-[#EDE9FE]">
          <Check className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] text-xs text-[#FECDD3]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Composer */}
      {showComposer && (
        <form
          onSubmit={handleSave}
          className="p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
              {editingEntryId ? 'Edit private entry' : 'Write a private page'}
            </h3>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#958CB0] hover:text-[#EDE9FE] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="diary-title"
                className="block text-[11px] font-medium text-[#CFC6E4]"
              >
                Title (optional)
              </label>
              <input
                id="diary-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Give this moment a quiet name..."
                className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="diary-date"
                className="block text-[11px] font-medium text-[#CFC6E4]"
              >
                Date
              </label>
              <input
                id="diary-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="unsaid-input w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#CFC6E4]">
              Personal mood label (optional)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DIARY_MOOD_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={moodTag === tag}
                  onClick={() => setMoodTag(tag)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    moodTag === tag
                      ? 'bg-[rgba(139,92,246,0.22)] border-[rgba(196,181,253,0.34)] text-[#F3F0FA]'
                      : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="diary-content"
                className="text-[11px] font-medium text-[#CFC6E4]"
              >
                Your thoughts
              </label>
              <span className="text-[11px] font-mono tabular-nums text-[#7D7594]">
                {content.length} / 5000
              </span>
            </div>
            <textarea
              id="diary-content"
              rows={6}
              maxLength={5000}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write freely without worrying how it sounds to anyone else..."
              className="unsaid-input w-full rounded-xl px-4 py-3 text-sm leading-relaxed resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {!editingEntryId ? (
              <button
                type="button"
                onClick={handleSaveDraft}
                className="unsaid-btn-secondary h-10 px-4 text-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Draft</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={isSaving || content.trim().length === 0}
              className="unsaid-btn-primary h-10 px-5 text-xs"
            >
              {isSaving
                ? 'Saving...'
                : editingEntryId
                ? 'Update Entry'
                : 'Save Privately'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Browse by Date */}
      {entries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-[#7D7594] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, words, or mood tags..."
              aria-label="Search private diary"
              className="unsaid-input w-full rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Calendar className="w-3.5 h-3.5 text-[#7D7594] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter diary by date"
                className="unsaid-input w-full rounded-xl pl-9 pr-2.5 py-2 text-xs sm:text-sm tabular-nums"
              />
            </div>
            {(dateFilter || searchQuery) && (
              <button
                type="button"
                aria-label="Clear filters"
                onClick={() => {
                  setDateFilter('');
                  setSearchQuery('');
                }}
                className="unsaid-btn-secondary w-9 h-9 p-0 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* History */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium text-[#958CB0] tabular-nums">
          {searchQuery || dateFilter
            ? `Matching diary pages (${filteredEntries.length} of ${entries.length})`
            : `Saved diary pages (${entries.length})`}
        </h3>

        {entries.length === 0 ? (
          <div className="p-9 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
            <BookOpen className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
            <p className="font-editorial text-xl text-[#F3F0FA]">
              Your diary is quiet and waiting.
            </p>
            <p className="text-xs text-[#958CB0] max-w-sm mx-auto">
              Write whenever you need space just for yourself.
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
            <p className="font-editorial text-xl text-[#F3F0FA]">
              No matching pages found.
            </p>
            <p className="text-xs text-[#958CB0]">
              Try a different search word or clear the date filter.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => (
              <article
                key={entry.entryId}
                className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#8D84A5] tabular-nums">
                      <span>
                        {entry.entryDate || entry.createdAt.toLocaleDateString()}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#C4B5FD]">
                        {entry.moodTag || 'Quiet'}
                      </span>
                    </p>
                    <h4 className="font-editorial text-xl font-semibold text-[#F3F0FA] mt-0.5">
                      {entry.title || 'Untitled Reflection'}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleBookmarkToMemory(entry)}
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                        entry.isMemorySaved
                          ? 'bg-[rgba(139,92,246,0.16)] border-[rgba(196,181,253,0.28)] text-[#EDE9FE]'
                          : 'bg-white/[0.02] border-[rgba(196,181,253,0.12)] text-[#B1A8C5] hover:text-[#EDE9FE]'
                      }`}
                    >
                      {entry.isMemorySaved ? (
                        <BookmarkCheck className="w-3.5 h-3.5 text-[#C4B5FD]" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden sm:inline">
                        {entry.isMemorySaved ? 'Saved' : 'Save'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEdit(entry)}
                      aria-label="Edit diary entry"
                      className="w-8 h-8 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] border border-[rgba(196,181,253,0.12)] text-[#B1A8C5] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(entry.entryId)}
                      aria-label="Delete diary entry"
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                        confirmDeleteId === entry.entryId
                          ? 'bg-rose-600/90 text-white border-rose-500'
                          : 'bg-white/[0.02] hover:bg-[rgba(253,164,175,0.10)] text-[#FDA4AF] border-[rgba(253,164,175,0.22)]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {confirmDeleteId === entry.entryId && (
                        <span>Confirm</span>
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#DDD6FE] leading-relaxed whitespace-pre-wrap break-words">
                  {entry.content}
                </p>

                <p className="text-[11px] text-[#7D7594] tabular-nums">
                  Updated{' '}
                  {entry.updatedAt.toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

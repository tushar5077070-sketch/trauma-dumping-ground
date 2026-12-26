import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  Check,
  FolderOpen,
  Heart,
  MessageCircleHeart,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  MEMORY_FOLDERS,
  MemoryFolder,
  SavedMemory,
} from '../../types/garden';
import {
  deleteSavedMemory,
  updateSavedMemory,
} from '../../services/secretGardenService';

interface MemoriesViewProps {
  userId: string;
  memories: SavedMemory[];
}

export const MemoriesView: React.FC<MemoriesViewProps> = ({
  userId,
  memories,
}) => {
  const [selectedFolder, setSelectedFolder] = useState<'All' | MemoryFolder>(
    'All'
  );
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editFolder, setEditFolder] = useState<MemoryFolder>('Unsorted');
  const [editNote, setEditNote] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (selectedFolder === 'All') return memories;
    return memories.filter((m) => m.folder === selectedFolder);
  }, [memories, selectedFolder]);

  const startEdit = (mem: SavedMemory) => {
    setEditingMemoryId(mem.memoryId);
    setEditFolder(mem.folder);
    setEditNote(mem.personalNote || '');
    setEditTitle(mem.title || '');
    setFeedback(null);
    setErrorMsg(null);
  };

  const handleSaveEdit = async (memoryId: string) => {
    try {
      await updateSavedMemory(userId, memoryId, {
        folder: editFolder,
        personalNote: editNote,
        title: editTitle,
      });
      setEditingMemoryId(null);
      setFeedback('Keepsake organization updated.');
    } catch {
      setErrorMsg('Unable to update memory right now.');
    }
  };

  const handleRemove = async (memoryId: string) => {
    if (confirmDeleteId !== memoryId) {
      setConfirmDeleteId(memoryId);
      return;
    }
    try {
      await deleteSavedMemory(userId, memoryId);
      setConfirmDeleteId(null);
      setFeedback('Removed from Saved Kindness.');
    } catch {
      setErrorMsg('Unable to remove saved item.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F3F0FA]">
          <Bookmark className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>Saved kindness collection</span>
        </div>
        <p className="text-xs text-[#958CB0] leading-relaxed">
          Revisit anonymous posts, supportive replies, and diary pages you
          bookmarked. Original authors always stay anonymous.
        </p>
      </div>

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

      {/* Folder Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['All', ...MEMORY_FOLDERS] as const).map((folder) => {
          const count =
            folder === 'All'
              ? memories.length
              : memories.filter((m) => m.folder === folder).length;
          return (
            <button
              key={folder}
              type="button"
              aria-pressed={selectedFolder === folder}
              onClick={() => setSelectedFolder(folder)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                selectedFolder === folder
                  ? 'bg-[rgba(139,92,246,0.22)] border-[rgba(196,181,253,0.34)] text-[#F3F0FA]'
                  : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE]'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>
                {folder} ({count})
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="p-9 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
          <Bookmark className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
          <p className="font-editorial text-xl text-[#F3F0FA]">
            No saved keepsakes here yet.
          </p>
          <p className="text-xs text-[#958CB0] max-w-md mx-auto">
            Bookmark any post, reply, or diary page to keep it close.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((mem) => {
            const isEditing = editingMemoryId === mem.memoryId;
            return (
              <div
                key={mem.memoryId}
                className="p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-3"
              >
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="space-y-1">
                    <p className="flex items-center gap-2 flex-wrap text-[11px] text-[#8D84A5]">
                      <span className="inline-flex items-center gap-1 text-[#CFC6E4] font-medium">
                        {mem.sourceType === 'community_story' && (
                          <>
                            <Heart className="w-3 h-3 text-[#FDA4AF]" />
                            <span>Post</span>
                          </>
                        )}
                        {mem.sourceType === 'supportive_reply' && (
                          <>
                            <MessageCircleHeart className="w-3 h-3 text-[#C4B5FD]" />
                            <span>Supportive reply</span>
                          </>
                        )}
                        {mem.sourceType === 'diary_entry' && (
                          <>
                            <BookOpen className="w-3 h-3 text-emerald-300" />
                            <span>Diary page</span>
                          </>
                        )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#C4B5FD]">{mem.folder}</span>
                      <span aria-hidden="true">·</span>
                      <span>{mem.anonymousLabel}</span>
                    </p>

                    {!isEditing && mem.title && (
                      <h4 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                        {mem.title}
                      </h4>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(mem)}
                      className="unsaid-btn-secondary h-8 px-2.5 text-xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Organize</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemove(mem.memoryId)}
                      aria-label="Remove keepsake"
                      className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                        confirmDeleteId === mem.memoryId
                          ? 'bg-rose-600/90 text-white border-rose-500'
                          : 'bg-white/[0.02] hover:bg-[rgba(253,164,175,0.10)] text-[#FDA4AF] border-[rgba(253,164,175,0.22)]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {confirmDeleteId === mem.memoryId && <span>Confirm</span>}
                    </button>
                  </div>
                </div>

                {/* Clean unbordered quote card */}
                <p className="font-editorial text-lg text-[#EDE9FE] leading-relaxed p-3.5 rounded-xl bg-white/[0.025]">
                  “{mem.excerpt}”
                </p>

                {isEditing ? (
                  <div className="p-3.5 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.14)] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[#CFC6E4] mb-1">
                          Folder
                        </label>
                        <select
                          value={editFolder}
                          onChange={(e) =>
                            setEditFolder(e.target.value as MemoryFolder)
                          }
                          className="unsaid-input w-full rounded-xl px-3 py-2 text-xs"
                        >
                          {MEMORY_FOLDERS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#CFC6E4] mb-1">
                          Title
                        </label>
                        <input
                          type="text"
                          maxLength={140}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="unsaid-input w-full rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[#CFC6E4] mb-1">
                        Private note (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Why this mattered to you..."
                        className="unsaid-input w-full rounded-xl px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMemoryId(null)}
                        className="unsaid-btn-secondary h-8 px-3 text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(mem.memoryId)}
                        className="unsaid-btn-primary h-8 px-3.5 text-xs"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  mem.personalNote && (
                    <p className="text-xs text-[#B1A8C5] bg-white/[0.02] rounded-xl px-3 py-2">
                      <strong className="text-[#EDE9FE]">Note:</strong>{' '}
                      {mem.personalNote}
                    </p>
                  )
                )}

                <p className="text-[11px] text-[#7D7594] tabular-nums">
                  Saved{' '}
                  {mem.savedAt.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

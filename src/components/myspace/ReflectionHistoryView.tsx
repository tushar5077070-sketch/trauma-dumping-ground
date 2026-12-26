import React, { useMemo, useState } from 'react';
import { BookOpen, Bookmark, Calendar, Clock, Filter, Mic } from 'lucide-react';
import { DiaryEntry, SavedMemory, VoiceJournal } from '../../types/garden';

interface ReflectionHistoryViewProps {
  diaryEntries: DiaryEntry[];
  voiceJournals: VoiceJournal[];
  memories: SavedMemory[];
}

type TimelineItem =
  | {
      kind: 'diary';
      id: string;
      dateObj: Date;
      dateIso: string;
      title: string;
      subtitle: string;
      body: string;
      tag: string;
    }
  | {
      kind: 'voice';
      id: string;
      dateObj: Date;
      dateIso: string;
      title: string;
      subtitle: string;
      audioDataUrl: string;
      durationSeconds: number;
    }
  | {
      kind: 'memory';
      id: string;
      dateObj: Date;
      dateIso: string;
      title: string;
      subtitle: string;
      body: string;
      folder: string;
    };

function toIsoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export const ReflectionHistoryView: React.FC<ReflectionHistoryViewProps> = ({
  diaryEntries,
  voiceJournals,
  memories,
}) => {
  const [kindFilter, setKindFilter] = useState<
    'all' | 'diary' | 'voice' | 'memory'
  >('all');
  const [dateRangePreset, setDateRangePreset] = useState<
    'all' | '7d' | '30d' | 'custom'
  >('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const timeline = useMemo(() => {
    const combined: TimelineItem[] = [];

    for (const d of diaryEntries) {
      combined.push({
        kind: 'diary',
        id: `d_${d.entryId}`,
        dateObj: d.createdAt,
        dateIso: d.entryDate || toIsoDay(d.createdAt),
        title: d.title || 'Untitled Diary Entry',
        subtitle: 'Private Diary',
        body: d.content,
        tag: d.moodTag || 'Quiet',
      });
    }

    for (const v of voiceJournals) {
      combined.push({
        kind: 'voice',
        id: `v_${v.voiceId}`,
        dateObj: v.createdAt,
        dateIso: v.recordedDate || toIsoDay(v.createdAt),
        title: v.title || 'Private Voice Note',
        subtitle: 'Voice Journal',
        audioDataUrl: v.audioDataUrl,
        durationSeconds: v.durationSeconds,
      });
    }

    for (const m of memories) {
      combined.push({
        kind: 'memory',
        id: `m_${m.memoryId}`,
        dateObj: m.savedAt,
        dateIso: toIsoDay(m.savedAt),
        title: m.title || m.anonymousLabel,
        subtitle: `Saved Kindness · ${m.anonymousLabel}`,
        body: m.excerpt,
        folder: m.folder,
      });
    }

    combined.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

    const nowMs = Date.now();
    return combined.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (dateRangePreset === '7d') {
        return nowMs - item.dateObj.getTime() <= 7 * 24 * 60 * 60 * 1000;
      }
      if (dateRangePreset === '30d') {
        return nowMs - item.dateObj.getTime() <= 30 * 24 * 60 * 60 * 1000;
      }
      if (dateRangePreset === 'custom') {
        if (fromDate && item.dateIso < fromDate) return false;
        if (toDate && item.dateIso > toDate) return false;
      }
      return true;
    });
  }, [
    diaryEntries,
    voiceJournals,
    memories,
    kindFilter,
    dateRangePreset,
    fromDate,
    toDate,
  ]);

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F3F0FA]">
          <Clock className="w-3.5 h-3.5 text-[#C4B5FD]" />
          <span>Chronological timeline</span>
        </div>
        <p className="text-xs text-[#958CB0] leading-relaxed">
          Revisit your diary pages, voice recordings, and saved kindness over
          time at your own pace.
        </p>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'diary', label: 'Diary' },
                { id: 'voice', label: 'Voice' },
                { id: 'memory', label: 'Saved' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={kindFilter === opt.id}
                onClick={() => setKindFilter(opt.id)}
                className={`h-8 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                  kindFilter === opt.id
                    ? 'bg-[rgba(139,92,246,0.22)] border-[rgba(196,181,253,0.34)] text-[#F3F0FA]'
                    : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#7D7594] mr-0.5" />
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'custom', label: 'By Date' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                aria-pressed={dateRangePreset === preset.id}
                onClick={() => setDateRangePreset(preset.id)}
                className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                  dateRangePreset === preset.id
                    ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.28)] text-[#EDE9FE]'
                    : 'bg-white/[0.02] border-[rgba(196,181,253,0.08)] text-[#8D84A5] hover:text-[#EDE9FE]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {dateRangePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[rgba(196,181,253,0.08)]">
            <div>
              <label className="block text-[11px] font-medium text-[#CFC6E4] mb-1">
                From date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="unsaid-input w-full rounded-xl px-3 py-1.5 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#CFC6E4] mb-1">
                To date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="unsaid-input w-full rounded-xl px-3 py-1.5 text-xs tabular-nums"
              />
            </div>
          </div>
        )}
      </div>

      {timeline.length === 0 ? (
        <div className="p-9 text-center rounded-2xl bg-white/[0.02] border border-[rgba(196,181,253,0.10)] space-y-2">
          <Calendar className="w-6 h-6 text-[#C4B5FD] mx-auto opacity-80" />
          <p className="font-editorial text-xl text-[#F3F0FA]">
            No reflections match this filter yet.
          </p>
          <p className="text-xs text-[#958CB0] max-w-sm mx-auto">
            As you journal, record voice notes, or bookmark keepsakes, they gather here in order.
          </p>
        </div>
      ) : (
        <div className="relative pl-5 sm:pl-6 space-y-3.5 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-[rgba(196,181,253,0.18)]">
          {timeline.map((item) => (
            <div
              key={item.id}
              className="relative p-4 sm:p-5 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] space-y-2"
            >
              <span
                aria-hidden="true"
                className={`absolute -left-[22px] sm:-left-[26px] top-5 w-2.5 h-2.5 rounded-full ring-4 ring-[#120E1C] ${
                  item.kind === 'diary'
                    ? 'bg-[#C4B5FD]'
                    : item.kind === 'voice'
                    ? 'bg-sky-400'
                    : 'bg-amber-300'
                }`}
              />

              <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-[#8D84A5]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#CFC6E4]">
                  {item.kind === 'diary' && (
                    <BookOpen className="w-3.5 h-3.5 text-[#C4B5FD]" />
                  )}
                  {item.kind === 'voice' && (
                    <Mic className="w-3.5 h-3.5 text-sky-300" />
                  )}
                  {item.kind === 'memory' && (
                    <Bookmark className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{item.subtitle}</span>
                </span>
                <span className="tabular-nums">{item.dateIso}</span>
              </div>

              <h4 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                {item.title}
              </h4>

              {item.kind === 'diary' && (
                <>
                  <p className="text-sm text-[#DDD6FE] leading-relaxed whitespace-pre-wrap break-words">
                    {item.body}
                  </p>
                  <p className="text-[11px] text-[#C4B5FD]">{item.tag}</p>
                </>
              )}

              {item.kind === 'voice' && (
                <div className="space-y-1.5">
                  {item.audioDataUrl && (
                    <audio
                      controls
                      src={item.audioDataUrl}
                      className="w-full h-10"
                    />
                  )}
                  <p className="text-[11px] text-[#8D84A5] tabular-nums">
                    Duration: {item.durationSeconds}s
                  </p>
                </div>
              )}

              {item.kind === 'memory' && (
                <>
                  <p className="text-sm text-[#EDE9FE] leading-relaxed italic">
                    “{item.body}”
                  </p>
                  <p className="text-[11px] text-amber-200/80">
                    Folder: {item.folder}
                  </p>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

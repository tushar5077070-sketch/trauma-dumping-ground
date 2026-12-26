import React, { useEffect, useState } from 'react';
import { Ban, RotateCcw, X } from 'lucide-react';
import { formatRelativeTimeCompact } from '../../utils/expressCategories';
import type { ExpressBlock } from '../../types/express';

interface BlockedAuthorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  blocks: ExpressBlock[];
  onUnblock: (blockedAuthorId: string) => Promise<void>;
}

export const BlockedAuthorsModal: React.FC<BlockedAuthorsModalProps> = ({
  isOpen,
  onClose,
  blocks,
  onUnblock,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleUnblock = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await onUnblock(id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not unblock this ID right now.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06050A]/80 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="blocked-authors-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-[rgba(255,255,255,0.1)] bg-[#100E16] shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.07)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Ban className="h-4.5 w-4.5 text-[#A78BFA]" />
            <h2
              id="blocked-authors-title"
              className="text-sm font-medium text-[#F5F3FA]"
            >
              Blocked Express IDs ({blocks.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close blocked IDs"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] text-[#9F98AF] transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-2.5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          {blocks.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#9F98AF]">
              You have not blocked any Express Unsaid IDs.
            </p>
          ) : (
            blocks.map((block) => (
              <div
                key={block.blockedAuthorId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[rgba(255,255,255,0.07)] bg-[#15121D] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-medium text-[#DDD6FE]">
                    {block.blockedAuthorId}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8E869E]">
                    Blocked {formatRelativeTimeCompact(block.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === block.blockedAuthorId}
                  onClick={() => handleUnblock(block.blockedAuthorId)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#1C1826] px-3 py-1.5 text-xs font-medium text-[#DDD6FE] transition hover:border-[rgba(167,139,250,0.4)] hover:text-white disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  {busyId === block.blockedAuthorId ? 'Working...' : 'Unblock'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

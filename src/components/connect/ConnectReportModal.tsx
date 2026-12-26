import React, { useEffect, useState } from 'react';
import { Flag, ShieldAlert, X } from 'lucide-react';
import {
  CONNECT_REPORT_REASONS,
  type ConnectReportReason,
} from '../../types/connect';

interface ConnectReportModalProps {
  target: {
    type: 'profile' | 'request' | 'message';
    targetId: string;
    pairId?: string;
    targetUnsaidId: string;
    label: string;
  } | null;
  onClose: () => void;
  onSubmit: (payload: {
    targetType: 'profile' | 'request' | 'message';
    targetId: string;
    pairId?: string;
    targetUnsaidId: string;
    reason: ConnectReportReason;
    details: string;
  }) => Promise<void>;
}

export const ConnectReportModal: React.FC<ConnectReportModalProps> = ({
  target,
  onClose,
  onSubmit,
}) => {
  const [reason, setReason] = useState<ConnectReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setReason('harassment');
    setDetails('');
    setError(null);
    setIsSubmitting(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, isSubmitting, onClose]);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit({
        targetType: target.type,
        targetId: target.targetId,
        pairId: target.pairId,
        targetUnsaidId: target.targetUnsaidId,
        reason,
        details: details.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not submit report right now.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06050A]/80 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-report-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-[24px] border border-[rgba(255,255,255,0.1)] bg-[#100E16] shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.07)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Flag className="h-4 w-4 text-[#A78BFA]" />
            <div>
              <h2
                id="connect-report-title"
                className="text-sm font-medium text-[#F5F3FA]"
              >
                Report {target.label}
              </h2>
              <p className="font-mono text-[11px] text-[#8E869E]">
                {target.targetUnsaidId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] text-[#9F98AF] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CONNECT_REPORT_REASONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setReason(item.id)}
                className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                  reason === item.id
                    ? 'border-[rgba(167,139,250,0.5)] bg-[rgba(139,92,246,0.16)] text-[#F5F3FA]'
                    : 'border-[rgba(255,255,255,0.08)] bg-[#14121C] text-[#9F98AF] hover:text-[#EDE9FE]'
                }`}
              >
                <p className="text-xs font-medium text-[#F5F3FA]">{item.label}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-[#8E869E]">
                  {item.description}
                </p>
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value.slice(0, 500))}
            placeholder="Optional context for private safety review (do not include real names or private contact info)"
            className="w-full resize-none rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3.5 py-2.5 text-xs text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none"
          />

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] p-3 text-xs text-[#FCA5A5]">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.1)] px-4 py-2 text-xs text-[#B8B1C7] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white hover:bg-[#8B5CF6] disabled:opacity-50"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Private Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

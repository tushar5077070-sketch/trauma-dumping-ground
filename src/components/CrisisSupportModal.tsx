import React, { useEffect, useState } from 'react';
import {
  HeartHandshake,
  Phone,
  Wind,
  X,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { CRISIS_HELPLINES } from '../utils/crisisSupport';

interface CrisisSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type BreathPhase = 'idle' | 'inhale' | 'hold' | 'exhale';

export const CrisisSupportModal: React.FC<CrisisSupportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('idle');
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setBreathPhase('idle');
      setSecondsLeft(0);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (breathPhase === 'idle') return;
    if (secondsLeft > 0) {
      const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
      return () => window.clearTimeout(timer);
    }
    if (breathPhase === 'inhale') {
      setBreathPhase('hold');
      setSecondsLeft(7);
    } else if (breathPhase === 'hold') {
      setBreathPhase('exhale');
      setSecondsLeft(8);
    } else if (breathPhase === 'exhale') {
      setBreathPhase('inhale');
      setSecondsLeft(4);
    }
  }, [breathPhase, secondsLeft]);

  if (!isOpen) return null;

  const toggleBreathing = () => {
    if (breathPhase === 'idle') {
      setBreathPhase('inhale');
      setSecondsLeft(4);
    } else {
      setBreathPhase('idle');
      setSecondsLeft(0);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crisis-support-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="unsaid-modal-backdrop fixed inset-0 z-[80] flex items-center justify-center p-2.5 sm:p-6"
    >
      <div className="unsaid-modal-surface relative w-full max-w-2xl rounded-2xl sm:rounded-3xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-[rgba(196,181,253,0.10)]">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#FDA4AF]">
              Always Free · Immediate Human Support
            </p>
            <h2
              id="crisis-support-heading"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] mt-1"
            >
              You do not have to carry this moment alone.
            </h2>
            <p className="text-xs sm:text-sm text-[#A9A0BE] mt-1 leading-relaxed max-w-prose">
              Unsaid is a reflective community space, not a medical or emergency
              service. If you feel overwhelmed, unsafe, or are thinking about
              hurting yourself, please reach out to a trained human listener
              right now.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support resources"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full text-[#A9A0BE] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0 -mr-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto garden-scroll px-5 sm:px-7 py-5 space-y-6">
          {/* Gentle 4-7-8 Grounding Pause */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[rgba(139,92,246,0.08)] border border-[rgba(196,181,253,0.16)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#EDE9FE]">
                <Wind className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                <span>Take a 60-Second Grounding Breath (4-7-8)</span>
              </div>
              <p className="text-xs text-[#A9A0BE] leading-relaxed">
                {breathPhase === 'idle' &&
                  'Slow your nervous system before making a call or sending a message.'}
                {breathPhase === 'inhale' &&
                  'Breathe in softly through your nose...'}
                {breathPhase === 'hold' && 'Hold gently without tension...'}
                {breathPhase === 'exhale' &&
                  'Exhale slowly through your mouth, letting your shoulders drop...'}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {breathPhase !== 'idle' && (
                <span
                  aria-live="polite"
                  className="font-mono tabular-nums text-lg font-medium text-[#EDE9FE] min-w-[44px] text-center"
                >
                  {secondsLeft}s
                </span>
              )}
              <button
                type="button"
                aria-pressed={breathPhase !== 'idle'}
                onClick={toggleBreathing}
                className={
                  breathPhase === 'idle'
                    ? 'unsaid-btn-primary h-10 px-4 text-xs whitespace-nowrap'
                    : 'unsaid-btn-secondary h-10 px-4 text-xs whitespace-nowrap'
                }
              >
                {breathPhase === 'idle' ? 'Start Breathing' : 'Stop'}
              </button>
            </div>
          </div>

          {/* Verified Human Helplines */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#EDE9FE]">
              <HeartHandshake className="w-4 h-4 text-[#FDA4AF]" />
              <span>Free, Confidential Human Helplines</span>
            </div>

            <div className="divide-y divide-[rgba(196,181,253,0.08)] rounded-2xl bg-[#100D18]/85 border border-[rgba(196,181,253,0.12)] overflow-hidden">
              {CRISIS_HELPLINES.map((line) => (
                <div
                  key={`${line.region}-${line.name}`}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-[11px] font-medium text-[#8D84A5]">
                      {line.region}
                    </p>
                    <p className="text-sm font-medium text-[#F3F0FA]">
                      {line.name}
                    </p>
                    <p className="text-xs text-[#958CB0]">{line.hours}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.24)] text-xs font-medium text-[#FECDD3] font-mono tabular-nums">
                      <Phone className="w-3.5 h-3.5 shrink-0 text-[#FDA4AF]" />
                      <span>{line.contact}</span>
                    </span>
                    {line.url && (
                      <a
                        href={line.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${line.name} website`}
                        className="w-9 h-9 rounded-xl border border-[rgba(196,181,253,0.14)] text-[#A9A0BE] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Emergency note */}
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.12)] text-xs text-[#A9A0BE] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
            <p>
              If you are in immediate physical danger, please call your local
              emergency number (112, 911, 999, or 000) or go to the nearest
              emergency room. Safety resources on Unsaid are always free and
              never require an account.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 sm:px-7 py-3.5 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="unsaid-btn-secondary h-10 px-5 text-xs"
          >
            Return to Unsaid
          </button>
        </div>
      </div>
    </div>
  );
};

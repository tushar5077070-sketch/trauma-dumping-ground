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
    }
  }, [isOpen]);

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
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-stone-950/45 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#FAF8F4] border border-[#E5DFD3] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-7 py-5 bg-white border-b border-[#E7E2D8]">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-widest text-[#8B484E]">
              Always Free · Immediate Human Support
            </p>
            <h2
              id="crisis-support-heading"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421] mt-1"
            >
              You do not have to carry this moment alone.
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6660] mt-1 leading-relaxed max-w-prose">
              Unsaid is a reflective community space, not a medical or emergency service. If you feel overwhelmed, unsafe, or are thinking about hurting yourself, please reach out to a trained human listener right now.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close support resources"
            className="p-2 rounded-full text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto garden-scroll px-5 sm:px-7 py-5 space-y-6">
          {/* Gentle 4-7-8 Grounding Pause */}
          <div className="p-4 sm:p-5 rounded-xl bg-white border border-[#E7E2D8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#2F5241]">
                <Wind className="w-4 h-4" />
                <span>Take a 60-Second Grounding Breath (4-7-8)</span>
              </div>
              <p className="text-xs text-[#5C6660] leading-relaxed">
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
                <span className="font-mono tabular-nums text-lg font-semibold text-[#2F5241] min-w-[40px] text-center">
                  {secondsLeft}s
                </span>
              )}
              <button
                type="button"
                onClick={toggleBreathing}
                className="px-4 py-2 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                {breathPhase === 'idle' ? 'Start Breathing' : 'Stop'}
              </button>
            </div>
          </div>

          {/* Verified Human Helplines */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5C6660]">
              <HeartHandshake className="w-4 h-4 text-[#8B484E]" />
              <span>Free, Confidential Human Helplines</span>
            </div>

            <div className="divide-y divide-[#E7E2D8] rounded-xl bg-white border border-[#E7E2D8] overflow-hidden">
              {CRISIS_HELPLINES.map((line) => (
                <div
                  key={`${line.region}-${line.name}`}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C6660]">
                      {line.region}
                    </p>
                    <p className="text-sm font-semibold text-[#1E2421]">
                      {line.name}
                    </p>
                    <p className="text-xs text-[#5C6660]">{line.hours}</p>
                  </div>
                  <div className="flex items-center gap-2 sm:text-right shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-xs font-semibold text-[#8B484E] font-mono tabular-nums">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{line.contact}</span>
                    </span>
                    {line.url && (
                      <a
                        href={line.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${line.name} website`}
                        className="p-2 rounded-lg border border-[#E7E2D8] text-[#5C6660] hover:text-[#1E2421] hover:bg-stone-50 transition-colors"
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
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#F2F5F0] border border-[#DCE5D9] text-xs text-[#34443B] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#2F5241] shrink-0 mt-0.5" />
            <p>
              If you are in immediate physical danger, please call your local emergency number (112, 911, 999, or 000) or go to the nearest emergency room. Safety resources on Unsaid are always free and never require an account or subscription.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 sm:px-7 py-3.5 bg-white border-t border-[#E7E2D8] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg border border-[#D8D1C4] text-xs font-medium text-[#1E2421] hover:bg-stone-50 transition-colors cursor-pointer"
          >
            Return to Unsaid
          </button>
        </div>
      </div>
    </div>
  );
};

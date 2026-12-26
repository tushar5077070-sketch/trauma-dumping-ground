import React, { useState } from 'react';
import {
  HeartHandshake,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AgeVerificationRecord } from '../../types/listening';
import { saveAgeVerification } from '../../services/listeningFirestoreService';

interface AgeSafetyGateCardProps {
  userId: string;
  existingRecord: AgeVerificationRecord | null;
  onOpenCrisisSupport: () => void;
}

export const AgeSafetyGateCard: React.FC<AgeSafetyGateCardProps> = ({
  userId,
  existingRecord,
  onOpenCrisisSupport,
}) => {
  const currentYear = new Date().getFullYear();
  const [birthYearInput, setBirthYearInput] = useState(
    existingRecord?.birthYear ? String(existingRecord.birthYear) : ''
  );
  const [confirmedPolicies, setConfirmedPolicies] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isUnder18Restricted = existingRecord?.status === 'under_18_restricted';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsedYear = Number(birthYearInput.trim());
    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < 1920 ||
      parsedYear > currentYear
    ) {
      setError('Please enter a valid 4-digit birth year (e.g., 1998).');
      return;
    }
    if (!confirmedPolicies) {
      setError(
        'Please confirm that you understand Unsaid’s anonymity, safety, and non-clinical boundaries.'
      );
      return;
    }

    setSaving(true);
    try {
      await saveAgeVerification({
        userId,
        birthYear: parsedYear,
        confirmedPolicies: true,
        existing: existingRecord,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save age safety confirmation right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (isUnder18Restricted) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl bg-white/[0.03] border border-[rgba(253,164,175,0.22)] p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-[rgba(253,164,175,0.12)] border border-[rgba(253,164,175,0.25)] text-[#FDA4AF] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </span>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#FDA4AF]">
              Youth Safeguarding Protection
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
              Listening spaces are currently 18+ only
            </h2>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#B1A8C5]">
          To protect young people completely, Unsaid never matches minors with
          adult listeners. Dedicated teen support spaces remain paused until
          independent youth-safeguarding controls are formally completed.
        </p>

        <div className="rounded-xl bg-[rgba(253,164,175,0.06)] border border-[rgba(253,164,175,0.18)] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#FFE4E6]">
            Free, confidential youth and crisis support available 24/7:
          </p>
          <ul className="text-xs text-[#FECDD3] space-y-1.5 list-disc pl-4">
            <li>
              <strong>India — Tele-MANAS:</strong> Call 14416 or 1-800-891-4416
            </li>
            <li>
              <strong>India — CHILDLINE:</strong> Call 1098 (under-18 support)
            </li>
            <li>
              <strong>US & Canada:</strong> Call or text 988
            </li>
          </ul>
          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="h-10 px-4 rounded-xl bg-[rgba(253,164,175,0.16)] hover:bg-[rgba(253,164,175,0.24)] border border-[rgba(253,164,175,0.3)] text-[#FFE4E6] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4" />
            <span>Open Helpline Directory</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] p-6 sm:p-8 space-y-6">
      <div className="flex items-start gap-3.5">
        <span className="w-11 h-11 rounded-xl bg-[rgba(139,92,246,0.16)] border border-[rgba(196,181,253,0.24)] text-[#DDD6FE] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </span>
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#C4B5FD]">
            One-time private safety check
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA]">
            Confirm age eligibility (18+)
          </h2>
          <p className="text-sm text-[#A9A0BE] leading-relaxed">
            Before entering AI or human listening, we confirm your birth year
            privately. It is never shown to listeners or other members.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="unsaid-birth-year"
            className="block text-xs font-medium text-[#CFC6E4]"
          >
            Birth year (private)
          </label>
          <input
            id="unsaid-birth-year"
            type="number"
            min={1920}
            max={currentYear}
            placeholder="e.g. 1999"
            value={birthYearInput}
            onChange={(e) => setBirthYearInput(e.target.value)}
            required
            className="unsaid-input w-full sm:w-56 px-3.5 py-2.5 rounded-xl text-sm tabular-nums"
          />
          <p className="text-xs text-[#8D84A5] leading-relaxed">
            You will also receive a gentle anonymous alias so your real name and
            email stay completely hidden.
          </p>
        </div>

        <label className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.025] border border-[rgba(196,181,253,0.10)] cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedPolicies}
            onChange={(e) => setConfirmedPolicies(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-[#8B5CF6] cursor-pointer"
          />
          <span className="text-xs text-[#B1A8C5] leading-relaxed">
            I understand that Unsaid provides empathetic AI and peer support — not
            medical diagnosis or emergency crisis treatment. I agree not to share
            personal contact details inside anonymous sessions.
          </span>
        </label>

        {error && (
          <p className="text-xs text-[#FECDD3] bg-[rgba(253,164,175,0.08)] border border-[rgba(253,164,175,0.22)] rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#8D84A5]">
            <Lock className="w-3.5 h-3.5 text-[#C4B5FD]" />
            <span>Stored privately in your own vault</span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="unsaid-btn-primary h-10 px-5 text-xs"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{saving ? 'Confirming...' : 'Continue'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

import React, { useState } from 'react';
import {
  HeartHandshake,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
      <div className="max-w-2xl mx-auto bg-white border border-[#E7E2D8] rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex items-start gap-3.5">
          <span className="w-11 h-11 rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </span>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B484E]">
              Youth Safeguarding Protection
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
              Listening Spaces Are Currently 18+ Only
            </h2>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#4C5650]">
          To protect young people completely, Unsaid never matches minors with adult
          listeners. Dedicated teen support spaces remain paused until independent
          youth-safeguarding controls, parental consent workflows, and Indian
          privacy/child-safety legal compliance checks are formally completed.
        </p>

        <div className="rounded-xl bg-[#FAF2F3] border border-[#EEDCDF] p-4 space-y-2.5">
          <p className="text-sm font-semibold text-[#6F3339]">
            Need someone to talk to right now? Free, confidential youth & crisis support:
          </p>
          <ul className="text-xs text-[#6F3339] space-y-1.5 list-disc pl-4">
            <li>
              <strong>India — Tele-MANAS:</strong> Call 14416 or 1-800-891-4416 (24/7, free, multilingual)
            </li>
            <li>
              <strong>India — CHILDLINE:</strong> Call 1098 (24/7 free support for under-18s)
            </li>
            <li>
              <strong>US & Canada:</strong> Call or Text 988 (24/7)
            </li>
          </ul>
          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B484E] hover:bg-[#733A3F] text-white text-xs font-medium cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4" />
            <span>Open Full Helpline Directory</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#E7E2D8] rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex items-start gap-3.5">
        <span className="w-11 h-11 rounded-xl bg-[#EAF0EC] border border-[#D4E2D8] text-[#2F5241] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </span>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2F5241]">
            One-Time Private Safety Check
          </p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
            Confirm Age Eligibility (18+ Adult Space)
          </h2>
          <p className="text-sm text-[#5C6660] leading-relaxed">
            Before entering AI or Human Listening, we confirm your birth year privately to
            enforce strict age separation. Your birth year is never shown to listeners or
            other users.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="unsaid-birth-year"
            className="block text-xs font-semibold uppercase tracking-wider text-[#4C5650]"
          >
            Birth Year (Private)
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
            className="w-full sm:w-56 px-3.5 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#DDD7CB] text-sm text-[#1E2421] focus:outline-none focus:border-[#2F5241]"
          />
          <p className="text-xs text-[#6B756F]">
            You will also be assigned a gentle anonymous alias (like{' '}
            <span className="font-mono text-[#2F5241]">SilentCloud_24</span>) so your real
            name and email remain completely hidden during listening sessions.
          </p>
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF8F4] border border-[#E7E2D8] cursor-pointer">
          <input
            type="checkbox"
            checked={confirmedPolicies}
            onChange={(e) => setConfirmedPolicies(e.target.checked)}
            className="mt-0.5 rounded border-[#C7C0B3] text-[#2F5241] focus:ring-[#2F5241]"
          />
          <span className="text-xs text-[#4C5650] leading-relaxed">
            I understand that Unsaid provides empathetic AI and peer human listening — not
            medical diagnosis or emergency crisis treatment. I agree never to share
            personal contact details (phone numbers, emails, or social handles) inside
            anonymous listening sessions.
          </span>
        </label>

        {error && (
          <p className="text-xs text-[#8B484E] bg-[#FAF2F3] border border-[#EEDCDF] rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#5C6660]">
            <Lock className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>Stored privately in your own encrypted account vault</span>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F5241] hover:bg-[#244032] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{saving ? 'Confirming...' : 'Continue to Listening Space'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

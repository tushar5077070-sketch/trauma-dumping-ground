import React, { useState } from 'react';
import { AlertTriangle, Check, Feather, ShieldCheck, VolumeX } from 'lucide-react';
import { InnerAiServerStatus, InnerPrivacyPrefs } from '../../types/garden';
import { saveInnerPrivacyPrefs } from '../../services/innerGardenService';

interface PrivacyConsentBannerProps {
  userId: string;
  prefs: InnerPrivacyPrefs | null;
  aiStatus: InnerAiServerStatus | null;
  onFeedback?: (msg: string) => void;
}

export const PrivacyConsentBanner: React.FC<PrivacyConsentBannerProps> = ({
  userId,
  prefs,
  aiStatus,
  onFeedback,
}) => {
  const [isUpdating, setIsUpdating] = useState(false);

  const aiConsent = Boolean(prefs?.allowAiProcessingConsent);

  const handleToggleAiConsent = async () => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const nextAi = !aiConsent;
      await saveInnerPrivacyPrefs(userId, {
        allowAudioStorageConsent: false,
        allowAiProcessingConsent: nextAi,
      });

      if (onFeedback) {
        onFeedback(
          nextAi
            ? 'Consent enabled. Temporary audio may be sent to Google Gemini for transcription when you tap Transcribe, and opted-in entries may be used for reflections.'
            : 'External AI consent turned off. Nothing is sent for transcription or reflection.'
        );
      }
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <section
      aria-label="Privacy and external audio processing consent"
      className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="text-xs sm:text-sm font-semibold text-[#F3F0FA]">
            Privacy &amp; external audio processing disclosure
          </h3>
          <p className="text-[11px] sm:text-xs text-[#A9A0BE] leading-relaxed">
            When you consent and tap Transcribe, your temporary audio recording is sent over HTTPS to Unsaid&apos;s server and Google Gemini only to convert speech into editable text. It is discarded right after transcription — <strong className="text-[#EDE9FE]">raw audio is never permanently saved in Firestore</strong>.
          </p>
        </div>
      </div>

      {aiStatus && !aiStatus.configured && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[rgba(251,191,36,0.08)] border border-[rgba(251,191,36,0.22)] text-xs text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            Server-side AI transcription is currently unavailable. Written journaling and editing transcripts manually remain fully available.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl border bg-white/[0.015] border-[rgba(196,181,253,0.10)] text-[#CFC6E4]">
          <VolumeX className="w-4 h-4 text-[#C4B5FD] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate text-[#F3F0FA]">
              Transcript-only storage
            </p>
            <p className="text-[11px] text-[#958CB0]">
              Only text you review &amp; save is stored privately.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleAiConsent}
          disabled={isUpdating}
          aria-pressed={aiConsent}
          className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
            aiConsent
              ? 'bg-[rgba(139,92,246,0.14)] border-[rgba(196,181,253,0.32)] text-[#F3F0FA]'
              : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#CFC6E4] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Feather className="w-4 h-4 text-[#C4B5FD] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                Allow external AI transcription &amp; reflections
              </p>
              <p className="text-[11px] text-[#958CB0] truncate">
                {aiConsent
                  ? 'Consented · Temporary audio only, revoke anytime'
                  : 'Off · Nothing leaves your device'}
              </p>
            </div>
          </div>
          <span
            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
              aiConsent
                ? 'bg-[#8B5CF6] border-[#A78BFA] text-white'
                : 'bg-transparent border-[rgba(196,181,253,0.28)]'
            }`}
          >
            {aiConsent && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>
      </div>
    </section>
  );
};

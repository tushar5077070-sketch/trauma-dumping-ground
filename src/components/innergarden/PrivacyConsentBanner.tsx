import React, { useState } from 'react';
import { AlertTriangle, Check, Feather, Mic, ShieldCheck } from 'lucide-react';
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

  const audioConsent = Boolean(prefs?.allowAudioStorageConsent);
  const aiConsent = Boolean(prefs?.allowAiProcessingConsent);

  const toggleConsent = async (
    field: 'allowAudioStorageConsent' | 'allowAiProcessingConsent'
  ) => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      const nextAudio =
        field === 'allowAudioStorageConsent' ? !audioConsent : audioConsent;
      const nextAi =
        field === 'allowAiProcessingConsent' ? !aiConsent : aiConsent;

      await saveInnerPrivacyPrefs(userId, {
        allowAudioStorageConsent: nextAudio,
        allowAiProcessingConsent: nextAi,
      });

      if (onFeedback) {
        onFeedback(
          field === 'allowAiProcessingConsent'
            ? nextAi
              ? 'AI processing consent enabled for opted-in entries.'
              : 'AI processing consent turned off. Nothing is sent for transcription or reflection.'
            : nextAudio
            ? 'Private audio storage consent enabled.'
            : 'Private audio storage consent turned off.'
        );
      }
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <section
      aria-label="Privacy and consent controls"
      className="rounded-2xl bg-white/[0.025] border border-[rgba(196,181,253,0.14)] p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <h3 className="text-xs sm:text-sm font-semibold text-[#F3F0FA]">
            Privacy & explicit audio consent
          </h3>
          <p className="text-[11px] sm:text-xs text-[#958CB0] leading-relaxed">
            Private to your account only. Audio is only processed when you tap
            transcribe, and transcripts stay editable before saving.
          </p>
        </div>
      </div>

      {aiStatus && !aiStatus.configured && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[rgba(251,191,36,0.08)] border border-[rgba(251,191,36,0.22)] text-xs text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <span>
            Server-side AI transcription is currently unavailable. Local recording
            and written journaling remain fully functional.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => toggleConsent('allowAudioStorageConsent')}
          disabled={isUpdating}
          aria-pressed={audioConsent}
          className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
            audioConsent
              ? 'bg-[rgba(139,92,246,0.14)] border-[rgba(196,181,253,0.32)] text-[#F3F0FA]'
              : 'bg-white/[0.02] border-[rgba(196,181,253,0.10)] text-[#CFC6E4] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Mic className="w-4 h-4 text-[#C4B5FD] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">
                Store private audio clips
              </p>
              <p className="text-[11px] text-[#958CB0] truncate">
                {audioConsent
                  ? 'Permitted · Delete anytime'
                  : 'Off · Text transcripts only'}
              </p>
            </div>
          </div>
          <span
            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
              audioConsent
                ? 'bg-[#8B5CF6] border-[#A78BFA] text-white'
                : 'bg-transparent border-[rgba(196,181,253,0.28)]'
            }`}
          >
            {audioConsent && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>

        <button
          type="button"
          onClick={() => toggleConsent('allowAiProcessingConsent')}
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
                AI transcription & reflections
              </p>
              <p className="text-[11px] text-[#958CB0] truncate">
                {aiConsent
                  ? 'Permitted · Opted-in entries only'
                  : 'Off · Nothing sent to AI'}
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

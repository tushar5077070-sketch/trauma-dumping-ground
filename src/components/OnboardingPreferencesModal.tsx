import React, { useEffect, useState } from 'react';
import { Check, Feather, ShieldCheck, X } from 'lucide-react';
import {
  EMOTIONAL_INTENTIONS,
  EmotionalIntentionId,
  UserEmotionalPreferences,
} from '../types/garden';

interface OnboardingPreferencesModalProps {
  isOpen: boolean;
  initialPrefs: UserEmotionalPreferences | null;
  onSave: (input: {
    intentions: EmotionalIntentionId[];
    anonymousAlias: string;
    onboardingCompleted: boolean;
  }) => Promise<void>;
  onSkip: () => Promise<void>;
  onClose: () => void;
}

const SUGGESTED_ALIASES = [
  'Quiet Cedar',
  'Warm Dusk',
  'Soft Meadow',
  'Evening Rain',
  'Kind Lantern',
];

export const OnboardingPreferencesModal: React.FC<
  OnboardingPreferencesModalProps
> = ({ isOpen, initialPrefs, onSave, onSkip, onClose }) => {
  const [selected, setSelected] = useState<EmotionalIntentionId[]>([]);
  const [alias, setAlias] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelected(initialPrefs?.intentions || []);
      setAlias(initialPrefs?.anonymousAlias || '');
    }
  }, [isOpen, initialPrefs]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const toggleIntention = (id: EmotionalIntentionId) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        intentions: selected,
        anonymousAlias: alias.trim().slice(0, 32),
        onboardingCompleted: true,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    try {
      await onSkip();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
      className="unsaid-modal-backdrop fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-6"
    >
      <div className="unsaid-modal-surface relative w-full max-w-2xl rounded-2xl sm:rounded-3xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-[rgba(196,181,253,0.10)]">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#C4B5FD] flex items-center gap-1.5">
              <Feather className="w-3.5 h-3.5" />
              <span>Optional Personalisation</span>
            </p>
            <h2
              id="onboarding-heading"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] mt-1"
            >
              What would feel most helpful right now?
            </h2>
            <p className="text-xs sm:text-sm text-[#A9A0BE] mt-1 leading-relaxed">
              Choose any interests that resonate, or skip entirely. You can edit
              your alias and interests anytime from Profile.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            disabled={saving}
            aria-label="Skip personalisation"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full text-[#A9A0BE] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0 -mr-1.5 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto garden-scroll px-5 sm:px-7 py-5 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EMOTIONAL_INTENTIONS.map((item) => {
              const isSelected = selected.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleIntention(item.id)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-[rgba(139,92,246,0.14)] border-[rgba(196,181,253,0.42)] text-[#F3F0FA]'
                      : 'bg-[#100D18]/80 border-[rgba(196,181,253,0.12)] hover:border-[rgba(196,181,253,0.26)] text-[#EDE9FE]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-snug">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#958CB0] mt-1 leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      isSelected
                        ? 'bg-[#8B5CF6] border-[#C4B5FD]/70 text-white'
                        : 'border-[rgba(196,181,253,0.25)] bg-transparent'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Optional Anonymous Alias */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-3">
            <div>
              <label
                htmlFor="onboarding-alias-input"
                className="text-xs font-semibold text-[#EDE9FE] block"
              >
                Optional anonymous display name
              </label>
              <p className="text-[11px] text-[#8D84A5] mt-0.5">
                Leave blank to stay “Anonymous Member”. Never use your real name,
                phone number, or social handle.
              </p>
            </div>

            <input
              id="onboarding-alias-input"
              type="text"
              maxLength={32}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="e.g., Quiet Cedar"
              className="unsaid-input w-full px-3.5 py-2.5 text-sm"
            />

            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_ALIASES.map((suggestion) => {
                const isChosen = alias.trim() === suggestion;
                return (
                  <button
                    key={suggestion}
                    type="button"
                    aria-pressed={isChosen}
                    onClick={() => setAlias(suggestion)}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                      isChosen
                        ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.40)] text-[#EDE9FE]'
                        : 'bg-white/[0.03] border-[rgba(196,181,253,0.12)] hover:border-[rgba(196,181,253,0.28)] text-[#A9A0BE] hover:text-[#EDE9FE]'
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#958CB0]">
            <ShieldCheck className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Your preferences are stored strictly inside your private account
              and can be updated or wiped anytime in Profile.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 sm:px-7 py-3.5 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSkip}
            disabled={saving}
            className="text-xs font-medium text-[#A9A0BE] hover:text-[#F3F0FA] underline underline-offset-4 cursor-pointer min-h-[40px] px-1 disabled:opacity-50"
          >
            Skip for now
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="unsaid-btn-primary h-10 px-5 text-xs"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
};

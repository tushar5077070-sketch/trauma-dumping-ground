import React, { useEffect, useState } from 'react';
import { Check, Flower2, ShieldCheck, X } from 'lucide-react';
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
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-stone-950/40 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#FAF8F4] border border-[#E7E2D8] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-6 pt-6 pb-4 bg-white border-b border-[#E7E2D8]">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-widest text-[#2F5241] flex items-center gap-1.5">
              <Flower2 className="w-3.5 h-3.5" />
              <span>Optional Personalisation</span>
            </p>
            <h2
              id="onboarding-heading"
              className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421] mt-1"
            >
              What would feel most helpful right now?
            </h2>
            <p className="text-xs sm:text-sm text-[#5C6660] mt-1 leading-relaxed">
              Choose as many as resonate—or skip entirely. Unsaid uses this only to gently shape your Home sanctuary and prompts.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            disabled={saving}
            aria-label="Skip personalisation"
            className="p-2 rounded-full text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto garden-scroll px-6 py-5 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EMOTIONAL_INTENTIONS.map((item) => {
              const isSelected = selected.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleIntention(item.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#EAF0EC] border-[#2F5241] text-[#1E2421]'
                      : 'bg-white border-[#E7E2D8] hover:border-[#CFC8B9] text-[#1E2421]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold leading-snug">
                      {item.label}
                    </p>
                    <p className="text-xs text-[#5C6660] mt-1 leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected
                        ? 'bg-[#2F5241] border-[#2F5241] text-white'
                        : 'border-[#CFC8B9] bg-white'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Optional Anonymous Alias */}
          <div className="p-4 rounded-xl bg-white border border-[#E7E2D8] space-y-3">
            <div>
              <label
                htmlFor="onboarding-alias-input"
                className="text-xs font-semibold text-[#1E2421] block"
              >
                Optional quiet pen name (leave blank to stay “Anonymous Soul”)
              </label>
              <p className="text-[11px] text-[#5C6660] mt-0.5">
                Never use your real name, phone number, or social handle.
              </p>
            </div>

            <input
              id="onboarding-alias-input"
              type="text"
              maxLength={32}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="e.g., Quiet Cedar"
              className="w-full rounded-lg bg-[#FAF8F4] border border-[#E2DDD2] px-3.5 py-2 text-sm text-[#1E2421] placeholder:text-[#98A09B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F5241]/25"
            />

            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_ALIASES.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setAlias(suggestion)}
                  className="px-2.5 py-1 rounded-md bg-[#F3F0E9] hover:bg-[#EAE5DB] text-[11px] font-medium text-[#4C5650] transition-colors cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#5C6660]">
            <ShieldCheck className="w-4 h-4 text-[#2F5241] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Your preferences are stored strictly in your private account and can be edited or deleted anytime in Profile.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-4 bg-white border-t border-[#E7E2D8] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSkip}
            disabled={saving}
            className="text-xs font-medium text-[#5C6660] hover:text-[#1E2421] underline underline-offset-4 cursor-pointer"
          >
            Skip for now
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
};

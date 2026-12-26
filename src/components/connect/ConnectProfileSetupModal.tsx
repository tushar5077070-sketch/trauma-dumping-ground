import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CONNECT_INTERESTS,
  CONNECT_TOPICS,
  type ConnectInterestId,
  type ConnectProfile,
  type ConnectTopicId,
} from '../../types/connect';
import { getAnonymousAvatarGradient } from '../../utils/expressCategories';

interface ConnectProfileSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  unsaidId: string;
  defaultDisplayName: string;
  expressPostCount: number;
  existingProfile: ConnectProfile | null;
  onSave: (payload: {
    displayName: string;
    bio: string;
    introPrompt: string;
    interests: ConnectInterestId[];
    topics: ConnectTopicId[];
    discoverable: boolean;
    expressPostCount: number;
  }) => Promise<void>;
}

export const ConnectProfileSetupModal: React.FC<ConnectProfileSetupModalProps> = ({
  isOpen,
  onClose,
  unsaidId,
  defaultDisplayName,
  expressPostCount,
  existingProfile,
  onSave,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [introPrompt, setIntroPrompt] = useState('');
  const [interests, setInterests] = useState<ConnectInterestId[]>([]);
  const [topics, setTopics] = useState<ConnectTopicId[]>([]);
  const [discoverable, setDiscoverable] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setIsSaving(false);
    if (existingProfile) {
      setDisplayName(existingProfile.displayName);
      setBio(existingProfile.bio);
      setIntroPrompt(existingProfile.introPrompt);
      setInterests(existingProfile.interests);
      setTopics(existingProfile.topics);
      setDiscoverable(existingProfile.discoverable);
    } else {
      setDisplayName(defaultDisplayName.trim() || `Quiet-${unsaidId.slice(-4)}`);
      setBio('');
      setIntroPrompt('');
      setInterests([]);
      setTopics(['just_listening']);
      setDiscoverable(true);
    }
  }, [isOpen, existingProfile, defaultDisplayName, unsaidId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const toggleInterest = (id: ConnectInterestId) => {
    setInterests((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length < 8
          ? [...prev, id]
          : prev
    );
  };

  const toggleTopic = (id: ConnectTopicId) => {
    setTopics((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length < 6
          ? [...prev, id]
          : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!displayName.trim()) {
      setError('Please choose an anonymous display name.');
      return;
    }
    setIsSaving(true);
    try {
      await onSave({
        displayName: displayName.trim(),
        bio: bio.trim(),
        introPrompt: introPrompt.trim(),
        interests,
        topics,
        discoverable,
        expressPostCount,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not save your Connect profile right now.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const monogram = displayName.trim()
    ? displayName.trim().slice(0, 2).toUpperCase()
    : unsaidId.slice(4, 6);
  const avatarGradient = getAnonymousAvatarGradient(unsaidId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#06050A]/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-profile-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-[rgba(255,255,255,0.1)] bg-[#100E16] shadow-[0_32px_90px_rgba(0,0,0,0.75)] sm:rounded-[26px]">
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(255,255,255,0.07)] px-5 pb-4 pt-5 sm:px-6">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#A78BFA]">
              Connect Identity Card
            </p>
            <h2
              id="connect-profile-modal-title"
              className="mt-1 font-display text-2xl font-medium tracking-[-0.02em] text-[#F5F3FA]"
            >
              {existingProfile
                ? 'Update your anonymous card'
                : 'Create your anonymous card'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close Connect profile editor"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[rgba(255,255,255,0.1)] bg-[rgba(255,255,255,0.03)] text-[#B8B1C7] transition hover:text-[#F5F3FA] disabled:opacity-50"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {/* Anonymous Identity Preview */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(255,255,255,0.08)] bg-[#14121C] p-4">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${avatarGradient} text-xs font-semibold text-white ring-1 ring-white/10`}
                >
                  {monogram}
                </div>
                <div>
                  <p className="text-sm font-medium text-[#F5F3FA]">
                    {displayName.trim() || 'Your Display Name'}
                  </p>
                  <p className="text-xs text-[#9F98AF]">
                    <span className="font-mono text-[#C4B5FD]">{unsaidId}</span> · No photo or real name shown
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9F98AF]">
                <Lock className="h-3.5 w-3.5 text-[#A78BFA]" />
                UID never stored publicly
              </span>
            </div>

            {/* Display Name */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="connect-display-name"
                  className="text-xs font-medium text-[#C8C1D6]"
                >
                  Anonymous display name
                </label>
                <span className="text-[11px] text-[#7F788E]">
                  {displayName.length} / 32
                </span>
              </div>
              <input
                id="connect-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, 32))}
                placeholder="e.g., QuietHarbor, RainyWindow"
                className="mt-2 h-11 w-full rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3.5 text-sm text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-[#8E869E]">
                Avoid real names, surnames, or social handles.
              </p>
            </div>

            {/* Bio */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="connect-bio"
                  className="text-xs font-medium text-[#C8C1D6]"
                >
                  Optional short bio
                </label>
                <span className="text-[11px] text-[#7F788E]">
                  {bio.length} / 280
                </span>
              </div>
              <textarea
                id="connect-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 280))}
                placeholder="What kinds of supportive friendships or quiet conversations feel comforting right now?"
                className="mt-2 w-full resize-none rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3.5 py-2.5 text-sm leading-relaxed text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none"
              />
            </div>

            {/* Short Introduction */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="connect-intro"
                  className="text-xs font-medium text-[#C8C1D6]"
                >
                  Short conversation starter / introduction
                </label>
                <span className="text-[11px] text-[#7F788E]">
                  {introPrompt.length} / 220
                </span>
              </div>
              <textarea
                id="connect-intro"
                rows={2}
                value={introPrompt}
                onChange={(e) => setIntroPrompt(e.target.value.slice(0, 220))}
                placeholder="e.g., Always happy to swap calm music recs or just listen after a long week."
                className="mt-2 w-full resize-none rounded-xl border border-[rgba(255,255,255,0.1)] bg-[#0A0810] px-3.5 py-2.5 text-sm leading-relaxed text-[#F5F3FA] placeholder:text-[#6E677D] focus:border-[rgba(167,139,250,0.45)] focus:outline-none"
              />
            </div>

            {/* Shared Interests */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#C8C1D6]">
                  Experiences &amp; interests (pick up to 8)
                </label>
                <span className="text-[11px] text-[#8E869E]">
                  {interests.length} / 8
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {CONNECT_INTERESTS.map((item) => {
                  const selected = interests.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleInterest(item.id)}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        selected
                          ? 'border-[rgba(167,139,250,0.5)] bg-[rgba(139,92,246,0.18)] text-[#F5F3FA]'
                          : 'border-[rgba(255,255,255,0.08)] bg-[#14121C] text-[#9F98AF] hover:text-[#EDE9FE]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: item.dotColor }}
                      />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conversation Topics */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#C8C1D6]">
                  Preferred conversation styles (up to 6)
                </label>
                <span className="text-[11px] text-[#8E869E]">
                  {topics.length} / 6
                </span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CONNECT_TOPICS.map((topic) => {
                  const selected = topics.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => toggleTopic(topic.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                        selected
                          ? 'border-[rgba(167,139,250,0.45)] bg-[rgba(139,92,246,0.15)] text-[#F5F3FA]'
                          : 'border-[rgba(255,255,255,0.08)] bg-[#14121C] text-[#9F98AF] hover:text-[#EDE9FE]'
                      }`}
                    >
                      <span>{topic.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-[#C4B5FD]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Discovery Visibility */}
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-[rgba(255,255,255,0.08)] bg-[#14121C] p-4">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F3FA]">
                  {discoverable ? (
                    <Eye className="h-3.5 w-3.5 text-[#A78BFA]" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-[#9F98AF]" />
                  )}
                  {discoverable
                    ? 'Visible in Discover'
                    : 'Paused from Discover'}
                </p>
                <p className="mt-1 text-[11px] text-[#8E869E]">
                  Even when visible, nobody can message you until you mutually accept a friend request.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiscoverable((prev) => !prev)}
                className={`shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                  discoverable
                    ? 'border-[rgba(167,139,250,0.4)] bg-[rgba(139,92,246,0.16)] text-[#EDE9FE]'
                    : 'border-[rgba(255,255,255,0.12)] bg-[#1A1624] text-[#9F98AF]'
                }`}
              >
                {discoverable ? 'Pause' : 'Show card'}
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[rgba(248,113,113,0.3)] bg-[rgba(239,68,68,0.1)] p-3 text-xs text-[#FCA5A5]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.07)] bg-[#0D0B12] px-5 py-4 sm:px-6">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8E869E]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A78BFA]" />
              Moderated to block real names &amp; contact info
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="cursor-pointer rounded-xl border border-[rgba(255,255,255,0.1)] px-4 py-2.5 text-xs font-medium text-[#B8B1C7] hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#8B5CF6] disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Checking &amp; saving...
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Save Connect Card
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

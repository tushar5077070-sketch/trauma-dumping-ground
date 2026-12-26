import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MessageSquare,
  PencilLine,
  Users,
} from 'lucide-react';
import {
  CONNECT_INTERESTS,
  CONNECT_TOPICS,
  getInterestDotColor,
  getInterestLabel,
  getTopicLabel,
  type ConnectInterestId,
  type ConnectProfile,
  type ConnectTopicId,
} from '../../types/connect';
import { saveConnectProfile } from '../../services/connectService';
import { AbstractUnsaidAvatar } from './AbstractUnsaidAvatar';

interface ProfileEditorPanelProps {
  unsaidId: string;
  emailVerified: boolean;
  connectProfile: ConnectProfile | null;
  fallbackDisplayName: string;
  expressPostCount: number;
  onProfileSaved: (profile: ConnectProfile) => void;
}

type EditorMode = 'edit' | 'preview' | 'visibility';

const PUBLIC_VS_PRIVATE_ROWS: Array<{
  field: string;
  visibility: 'public' | 'private';
  note: string;
}> = [
  {
    field: 'Unsaid ID',
    visibility: 'public',
    note: 'Your permanent anonymous identifier shown on posts, replies, and Connect cards.',
  },
  {
    field: 'Display name & abstract avatar',
    visibility: 'public',
    note: 'Custom anonymous alias and geometric avatar. Real photos are never uploaded.',
  },
  {
    field: 'Bio, intro prompt & interests',
    visibility: 'public',
    note: 'Shown in Connect only while your profile visibility is turned on.',
  },
  {
    field: 'Google account name & photo',
    visibility: 'private',
    note: 'Never exposed in Express, Connect, messages, or profile previews.',
  },
  {
    field: 'Email address & Firebase UID',
    visibility: 'private',
    note: 'Used solely for authentication and strict database ownership checks.',
  },
  {
    field: 'Journals, diary, check-ins & AI chats',
    visibility: 'private',
    note: 'Locked strictly to your owner-only vault. Blocked from all other users and admins.',
  },
  {
    field: 'Blocked users list',
    visibility: 'private',
    note: 'Stored strictly in your private vault. Others never see who you blocked.',
  },
];

export const ProfileEditorPanel: React.FC<ProfileEditorPanelProps> = ({
  unsaidId,
  emailVerified,
  connectProfile,
  fallbackDisplayName,
  expressPostCount,
  onProfileSaved,
}) => {
  const [mode, setMode] = useState<EditorMode>('edit');
  const [displayName, setDisplayName] = useState(
    connectProfile?.displayName || fallbackDisplayName || ''
  );
  const [bio, setBio] = useState(connectProfile?.bio || '');
  const [introPrompt, setIntroPrompt] = useState(connectProfile?.introPrompt || '');
  const [interests, setInterests] = useState<ConnectInterestId[]>(
    connectProfile?.interests || []
  );
  const [topics, setTopics] = useState<ConnectTopicId[]>(
    connectProfile?.topics || []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (connectProfile) {
      setDisplayName(connectProfile.displayName);
      setBio(connectProfile.bio);
      setIntroPrompt(connectProfile.introPrompt);
      setInterests(connectProfile.interests);
      setTopics(connectProfile.topics);
    } else if (!displayName && fallbackDisplayName) {
      setDisplayName(fallbackDisplayName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectProfile?.unsaidId, connectProfile?.updatedAt?.getTime()]);

  const toggleInterest = (id: ConnectInterestId) => {
    setSaveMessage(null);
    setInterests((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length >= 8
        ? prev
        : [...prev, id]
    );
  };

  const toggleTopic = (id: ConnectTopicId) => {
    setSaveMessage(null);
    setTopics((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length >= 6
        ? prev
        : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailVerified) {
      setSaveError(
        'Please verify your email address before saving your public anonymous profile.'
      );
      return;
    }
    const cleanName = displayName.trim();
    if (!cleanName) {
      setSaveError('Please enter a short anonymous display name.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const saved = await saveConnectProfile({
        displayName: cleanName,
        bio,
        introPrompt,
        interests,
        topics,
        discoverable: connectProfile?.discoverable ?? false,
        friendRequestPolicy: connectProfile?.friendRequestPolicy ?? 'everyone',
        expressPostCount,
      });
      onProfileSaved(saved);
      setSaveMessage('Anonymous profile saved.');
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Unable to save your profile right now. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const previewName = displayName.trim() || 'Quiet Member';
  const isDiscoverable = connectProfile?.discoverable ?? false;

  return (
    <section className="rounded-3xl unsaid-card p-5 sm:p-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h2 className="text-lg font-semibold text-[#F3F0FA]">
            Anonymous Profile
          </h2>
          <p className="text-xs text-[#958CB0] mt-0.5">
            Customize how others see you without ever revealing your real identity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Profile editor views">
          {(
            [
              { id: 'edit', label: 'Edit', icon: PencilLine },
              { id: 'preview', label: 'Public Preview', icon: Eye },
              { id: 'visibility', label: 'Public vs Private', icon: Lock },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.40)] text-[#F3F0FA]'
                    : 'bg-white/[0.025] border-[rgba(196,181,253,0.10)] text-[#958CB0] hover:text-[#EDE9FE]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {saveMessage && (
        <div
          role="status"
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.28)] text-xs text-[#EDE9FE]"
        >
          <Check className="w-4 h-4 text-[#C4B5FD] shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]"
        >
          <AlertCircle className="w-4 h-4 text-[#FDA4AF] shrink-0 mt-0.5" />
          <span>{saveError}</span>
        </div>
      )}

      {mode === 'edit' && (
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#EDE9FE]">
                  Display name <span className="text-[#8D84A5] font-normal">(public)</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#8D84A5]">
                  {displayName.length}/32
                </span>
              </div>
              <input
                type="text"
                value={displayName}
                onChange={(e) => {
                  setSaveMessage(null);
                  setDisplayName(e.target.value.slice(0, 32));
                }}
                maxLength={32}
                placeholder="e.g., Quiet Harbor"
                className="unsaid-input w-full px-3.5 py-2.5 text-sm"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#EDE9FE] block">
                Generated abstract avatar <span className="text-[#8D84A5] font-normal">(no uploads)</span>
              </span>
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)]">
                <AbstractUnsaidAvatar unsaidId={unsaidId} size="sm" />
                <p className="text-xs text-[#958CB0] leading-snug">
                  Uniquely generated from your Unsaid ID so photos and personal imagery never appear.
                </p>
              </div>
            </div>
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#EDE9FE]">
                Short bio <span className="text-[#8D84A5] font-normal">(optional, public when discoverable)</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#8D84A5]">
                {bio.length}/280
              </span>
            </div>
            <textarea
              value={bio}
              onChange={(e) => {
                setSaveMessage(null);
                setBio(e.target.value.slice(0, 280));
              }}
              rows={3}
              maxLength={280}
              placeholder="A gentle note about who you are anonymously — avoid real names, emails, or social handles."
              className="unsaid-input w-full px-3.5 py-2.5 text-sm resize-none leading-relaxed"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#EDE9FE]">
                Conversation starter <span className="text-[#8D84A5] font-normal">(optional, shown on Connect card)</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#8D84A5]">
                {introPrompt.length}/220
              </span>
            </div>
            <input
              type="text"
              value={introPrompt}
              onChange={(e) => {
                setSaveMessage(null);
                setIntroPrompt(e.target.value.slice(0, 220));
              }}
              maxLength={220}
              placeholder="e.g., Currently learning to rest without guilt."
              className="unsaid-input w-full px-3.5 py-2.5 text-sm"
            />
          </label>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#EDE9FE]">
                Interests <span className="text-[#8D84A5] font-normal">(select up to 8)</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#8D84A5]">
                {interests.length}/8
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {CONNECT_INTERESTS.map((item) => {
                const selected = interests.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInterest(item.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.40)] text-[#F3F0FA]'
                        : 'bg-[#100D18] border-[rgba(196,181,253,0.12)] text-[#958CB0] hover:text-[#EDE9FE]'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.dotColor }}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#EDE9FE]">
                Conversation topics <span className="text-[#8D84A5] font-normal">(select up to 6)</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#8D84A5]">
                {topics.length}/6
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {CONNECT_TOPICS.map((topic) => {
                const selected = topics.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTopic(topic.id)}
                    className={`px-3 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[rgba(99,102,241,0.18)] border-[rgba(165,180,252,0.42)] text-[#EDE9FE]'
                        : 'bg-[#100D18] border-[rgba(196,181,253,0.12)] text-[#958CB0] hover:text-[#EDE9FE]'
                    }`}
                  >
                    {topic.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(196,181,253,0.08)]">
            <p className="text-[11px] text-[#8D84A5]">
              Changes are checked automatically for safety and personal info before saving.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMode('preview')}
                className="unsaid-btn-secondary h-10 px-4 text-xs"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="submit"
                disabled={isSaving || !emailVerified}
                className="unsaid-btn-primary h-10 px-5 text-xs disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Profile</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {mode === 'preview' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-[#958CB0]">
            <span>This is exactly how other members see you on Connect.</span>
            <span className="inline-flex items-center gap-1.5 text-[#C4B5FD]">
              {isDiscoverable ? (
                <>
                  <Users className="w-3.5 h-3.5" />
                  <span>Discoverable</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-[#958CB0]" />
                  <span className="text-[#958CB0]">Hidden from discovery</span>
                </>
              )}
            </span>
          </div>

          <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.16)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <AbstractUnsaidAvatar unsaidId={unsaidId} size="lg" />
              <div className="min-w-0 space-y-0.5">
                <p className="text-base font-semibold text-[#F3F0FA] truncate">
                  {previewName}
                </p>
                <p className="font-mono text-xs text-[#A78BFA] tabular-nums">
                  {unsaidId}
                </p>
              </div>
            </div>

            {bio.trim() ? (
              <p className="text-sm text-[#D6CEF0] leading-relaxed">{bio.trim()}</p>
            ) : (
              <p className="text-xs text-[#7D7594] italic">No bio added yet.</p>
            )}

            {introPrompt.trim() && (
              <div className="rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] px-3.5 py-2.5 flex items-start gap-2.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#A78BFA] shrink-0 mt-0.5" />
                <p className="text-xs text-[#EDE9FE] leading-relaxed">
                  “{introPrompt.trim()}”
                </p>
              </div>
            )}

            {interests.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {interests.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.16)] text-[11px] text-[#EDE9FE]"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: getInterestDotColor(id) }}
                      aria-hidden="true"
                    />
                    {getInterestLabel(id)}
                  </span>
                ))}
              </div>
            )}

            {topics.length > 0 && (
              <p className="text-[11px] text-[#958CB0]">
                Open to:{' '}
                <span className="text-[#D6CEF0]">
                  {topics.map(getTopicLabel).join(' · ')}
                </span>
              </p>
            )}

            <div className="pt-2 border-t border-[rgba(196,181,253,0.08)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8D84A5]">
              <span className="tabular-nums">
                {expressPostCount} Express {expressPostCount === 1 ? 'post' : 'posts'}
              </span>
              <span>Zero email, real name, photo, or auth ID exposed</span>
            </div>
          </div>
        </div>
      )}

      {mode === 'visibility' && (
        <div className="divide-y divide-[rgba(196,181,253,0.08)] rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] overflow-hidden">
          {PUBLIC_VS_PRIVATE_ROWS.map((row) => (
            <div
              key={row.field}
              className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#F3F0FA]">{row.field}</p>
                <p className="text-[11px] text-[#958CB0] mt-0.5 leading-relaxed">
                  {row.note}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium shrink-0 self-start sm:self-center ${
                  row.visibility === 'public'
                    ? 'bg-[rgba(139,92,246,0.14)] border-[rgba(196,181,253,0.28)] text-[#D6CEF0]'
                    : 'bg-[#161221] border-[rgba(196,181,253,0.12)] text-[#958CB0]'
                }`}
              >
                {row.visibility === 'public' ? (
                  <Eye className="w-3 h-3" />
                ) : (
                  <Lock className="w-3 h-3" />
                )}
                <span>{row.visibility === 'public' ? 'Public' : 'Private'}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Brain,
  Check,
  Eye,
  Loader2,
  Mic,
  ShieldBan,
  UserPlus,
} from 'lucide-react';
import type { ConnectBlock, ConnectFriendRequestPolicy, ConnectProfile } from '../../types/connect';
import type { ExpressBlock } from '../../types/express';
import type { InnerPrivacyPrefs } from '../../types/garden';
import type { AiMemorySettings } from '../../types/listening';
import {
  subscribeToConnectBlocks,
  unblockConnectUser,
} from '../../services/connectService';
import {
  subscribeToExpressBlocks,
  unblockExpressAuthor,
} from '../../services/expressService';
import {
  saveAiMemorySettings,
  subscribeToAiMemories,
  subscribeToAiMemorySettings,
} from '../../services/listeningFirestoreService';
import { saveInnerPrivacyPrefs } from '../../services/innerGardenService';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  saveProfileSettings,
  updateConnectPrivacyPolicy,
  type ProfileNotificationSettings,
} from '../../services/profileService';
import { AbstractUnsaidAvatar } from './AbstractUnsaidAvatar';

interface PrivacySettingsSectionProps {
  userId: string;
  unsaidId: string;
  emailVerified: boolean;
  connectProfile: ConnectProfile | null;
  profileSettings: ProfileNotificationSettings | null;
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  onConnectProfileChange: (next: ConnectProfile) => void;
  onOpenUnderstandTab?: (tab: 'ai_listener' | 'journal' | 'check_ins' | 'insights') => void;
}

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  busy?: boolean;
  onChange: (next: boolean) => void;
}

const ToggleSwitchRow: React.FC<ToggleRowProps> = ({
  id,
  label,
  description,
  checked,
  disabled = false,
  busy = false,
  onChange,
}) => (
  <div className="flex items-start justify-between gap-4 py-3.5">
    <label htmlFor={id} className="min-w-0 cursor-pointer flex-1">
      <p className="text-sm font-medium text-[#F3F0FA]">{label}</p>
      <p className="text-xs text-[#958CB0] mt-0.5 leading-relaxed">{description}</p>
    </label>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
      className={`relative mt-0.5 w-11 h-6 rounded-full border transition-colors shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        checked
          ? 'bg-[#7C3AED] border-[#A78BFA]'
          : 'bg-[#171324] border-[rgba(196,181,253,0.22)]'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform flex items-center justify-center ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      >
        {busy && <Loader2 className="w-2.5 h-2.5 text-[#4C1D95] animate-spin" />}
      </span>
    </button>
  </div>
);

export const PrivacySettingsSection: React.FC<PrivacySettingsSectionProps> = ({
  userId,
  unsaidId,
  emailVerified,
  connectProfile,
  profileSettings,
  innerPrivacyPrefs,
  onConnectProfileChange,
  onOpenUnderstandTab,
}) => {
  const [connectBlocks, setConnectBlocks] = useState<ConnectBlock[]>([]);
  const [expressBlocks, setExpressBlocks] = useState<ExpressBlock[]>([]);
  const [aiMemorySettings, setAiMemorySettings] = useState<AiMemorySettings | null>(
    null
  );
  const [aiMemoryCount, setAiMemoryCount] = useState<number>(0);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubConnect = subscribeToConnectBlocks(
      userId,
      setConnectBlocks,
      () => {}
    );
    const unsubExpress = subscribeToExpressBlocks(
      userId,
      setExpressBlocks,
      () => {}
    );
    const unsubAiSettings = subscribeToAiMemorySettings(
      userId,
      setAiMemorySettings
    );
    const unsubAiMemories = subscribeToAiMemories(userId, (items) => {
      setAiMemoryCount(items.length);
    });
    return () => {
      unsubConnect();
      unsubExpress();
      unsubAiSettings();
      unsubAiMemories();
    };
  }, [userId]);

  const showNotice = (message: string) => {
    setError(null);
    setFeedback(message);
    window.setTimeout(() => {
      setFeedback((curr) => (curr === message ? null : curr));
    }, 3000);
  };

  const notifState = useMemo(
    () => ({
      notifyFriendRequests:
        profileSettings?.notifyFriendRequests ??
        DEFAULT_NOTIFICATION_SETTINGS.notifyFriendRequests,
      notifyMessages:
        profileSettings?.notifyMessages ??
        DEFAULT_NOTIFICATION_SETTINGS.notifyMessages,
      notifyExpressReplies:
        profileSettings?.notifyExpressReplies ??
        DEFAULT_NOTIFICATION_SETTINGS.notifyExpressReplies,
      notifyCheckInReminders:
        profileSettings?.notifyCheckInReminders ??
        DEFAULT_NOTIFICATION_SETTINGS.notifyCheckInReminders,
    }),
    [profileSettings]
  );

  const handleToggleDiscoverable = async (next: boolean) => {
    if (!connectProfile) {
      setError('Save your anonymous profile above first to manage visibility.');
      return;
    }
    setBusyKey('discoverable');
    setError(null);
    try {
      await updateConnectPrivacyPolicy({
        unsaidId,
        discoverable: next,
      });
      onConnectProfileChange({ ...connectProfile, discoverable: next });
      showNotice(
        next
          ? 'Your profile is now discoverable in Connect.'
          : 'Your profile is now hidden from Connect discovery.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update profile visibility.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleFriendRequestPolicy = async (policy: ConnectFriendRequestPolicy) => {
    if (!connectProfile) {
      setError('Save your anonymous profile above first to manage friend requests.');
      return;
    }
    if ((connectProfile.friendRequestPolicy ?? 'everyone') === policy) return;
    setBusyKey('friendRequestPolicy');
    setError(null);
    try {
      await updateConnectPrivacyPolicy({
        unsaidId,
        friendRequestPolicy: policy,
      });
      onConnectProfileChange({ ...connectProfile, friendRequestPolicy: policy });
      showNotice(
        policy === 'nobody'
          ? 'New friend requests are paused and blocked by database rules.'
          : 'Anyone in Connect can now send you a friend request.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update friend request settings.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleNotification = async (
    key:
      | 'notifyFriendRequests'
      | 'notifyMessages'
      | 'notifyExpressReplies'
      | 'notifyCheckInReminders',
    next: boolean
  ) => {
    setBusyKey(key);
    setError(null);
    try {
      await saveProfileSettings({
        userId,
        ...notifState,
        [key]: next,
        existing: profileSettings,
      });
      showNotice('Notification preferences saved.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save notification preferences.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAiMemory = async (next: boolean) => {
    setBusyKey('aiMemory');
    setError(null);
    try {
      await saveAiMemorySettings({
        userId,
        memoryEnabled: next,
        consentNoteAccepted: next ? true : Boolean(aiMemorySettings?.consentNoteAccepted),
        existing: aiMemorySettings,
      });
      showNotice(
        next
          ? 'AI Listener memory enabled. Only notes you approve are remembered.'
          : 'AI Listener memory turned off.'
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update AI memory preference.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleVoiceConsent = async (next: boolean) => {
    setBusyKey('voiceConsent');
    setError(null);
    try {
      await saveInnerPrivacyPrefs(userId, {
        allowAudioStorageConsent: next,
        allowAiProcessingConsent: Boolean(
          innerPrivacyPrefs?.allowAiProcessingConsent
        ),
      });
      showNotice(
        next
          ? 'Voice transcription consent saved (transcript text only).'
          : 'Voice transcription consent turned off.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update voice journaling consent.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleJournalAiConsent = async (next: boolean) => {
    setBusyKey('journalAiConsent');
    setError(null);
    try {
      await saveInnerPrivacyPrefs(userId, {
        allowAudioStorageConsent: Boolean(
          innerPrivacyPrefs?.allowAudioStorageConsent
        ),
        allowAiProcessingConsent: next,
      });
      showNotice(
        next
          ? 'Private journal AI reflection consent saved.'
          : 'Private journal AI reflection consent turned off.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update journal AI consent.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblockConnect = async (blockedId: string) => {
    setBusyKey(`c_${blockedId}`);
    setError(null);
    try {
      await unblockConnectUser(blockedId);
      showNotice(`Unblocked ${blockedId} in Connect.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to unblock this member.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblockExpress = async (blockedId: string) => {
    setBusyKey(`e_${blockedId}`);
    setError(null);
    try {
      await unblockExpressAuthor(blockedId);
      showNotice(`Unblocked ${blockedId} in Express.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to unblock this author.'
      );
    } finally {
      setBusyKey(null);
    }
  };

  const unifiedBlocks = useMemo(() => {
    const items: Array<{
      id: string;
      source: 'connect' | 'express';
      reason: string;
      createdAt: Date;
    }> = [];
    connectBlocks.forEach((b) =>
      items.push({
        id: b.blockedUnsaidId,
        source: 'connect',
        reason: b.reason,
        createdAt: b.createdAt,
      })
    );
    expressBlocks.forEach((b) =>
      items.push({
        id: b.blockedAuthorId,
        source: 'express',
        reason: b.reason,
        createdAt: b.createdAt,
      })
    );
    return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [connectBlocks, expressBlocks]);

  const currentPolicy: ConnectFriendRequestPolicy =
    connectProfile?.friendRequestPolicy === 'nobody' ? 'nobody' : 'everyone';

  return (
    <section className="rounded-3xl unsaid-card p-5 sm:p-7 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#F3F0FA]">
          Privacy Settings
        </h2>
        <p className="text-xs text-[#958CB0] mt-0.5">
          Every switch saves immediately to your private database settings and enforces real protections.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.28)] text-xs text-[#EDE9FE]"
        >
          <Check className="w-4 h-4 text-[#C4B5FD] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]"
        >
          <AlertCircle className="w-4 h-4 text-[#FDA4AF] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. Profile Visibility & Friend Requests */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
          <Eye className="w-3.5 h-3.5" />
          <span>Discovery &amp; Connections</span>
        </div>

        <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] px-4 sm:px-5 divide-y divide-[rgba(196,181,253,0.08)]">
          <ToggleSwitchRow
            id="toggle-discoverable"
            label="Show my profile in Connect discovery"
            description={
              connectProfile
                ? 'When off, your anonymous profile card is hidden from discovery lists.'
                : 'Save your anonymous profile above to enable Connect discovery controls.'
            }
            checked={Boolean(connectProfile?.discoverable)}
            disabled={!emailVerified || !connectProfile}
            busy={busyKey === 'discoverable'}
            onChange={handleToggleDiscoverable}
          />

          <div className="py-4 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <UserPlus className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-[#F3F0FA]">
                  Who can send you friend requests
                </p>
                <p className="text-xs text-[#958CB0] mt-0.5 leading-relaxed">
                  Enforced directly by Firestore security rules. Private messaging always requires mutual acceptance.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {(
                [
                  {
                    id: 'everyone',
                    label: 'Everyone in Connect',
                    note: 'Members can send requests; you choose who to accept.',
                  },
                  {
                    id: 'nobody',
                    label: 'No one (Paused)',
                    note: 'All new incoming friend requests are blocked.',
                  },
                ] as const
              ).map((opt) => {
                const selected = currentPolicy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    disabled={!emailVerified || !connectProfile || busyKey === 'friendRequestPolicy'}
                    onClick={() => handleFriendRequestPolicy(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      selected
                        ? 'bg-[rgba(139,92,246,0.16)] border-[rgba(196,181,253,0.40)]'
                        : 'bg-[#161221] border-[rgba(196,181,253,0.10)] hover:border-[rgba(196,181,253,0.22)]'
                    }`}
                  >
                    <p className="text-xs font-medium text-[#F3F0FA]">{opt.label}</p>
                    <p className="text-[11px] text-[#958CB0] mt-0.5">{opt.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Notification Preferences */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
          <Bell className="w-3.5 h-3.5" />
          <span>Notification Preferences</span>
        </div>

        <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] px-4 sm:px-5 divide-y divide-[rgba(196,181,253,0.08)]">
          <ToggleSwitchRow
            id="toggle-notify-replies"
            label="Supportive replies in Express"
            description="Show unread reply badges and gentle toast alerts when someone replies to your posts."
            checked={notifState.notifyExpressReplies}
            busy={busyKey === 'notifyExpressReplies'}
            onChange={(next) => handleToggleNotification('notifyExpressReplies', next)}
          />
          <ToggleSwitchRow
            id="toggle-notify-requests"
            label="Friend requests"
            description="Highlight incoming mutual friendship requests inside Connect."
            checked={notifState.notifyFriendRequests}
            busy={busyKey === 'notifyFriendRequests'}
            onChange={(next) => handleToggleNotification('notifyFriendRequests', next)}
          />
          <ToggleSwitchRow
            id="toggle-notify-messages"
            label="Private friend messages"
            description="Show unread indicators for new messages from mutually accepted friends."
            checked={notifState.notifyMessages}
            busy={busyKey === 'notifyMessages'}
            onChange={(next) => handleToggleNotification('notifyMessages', next)}
          />
          <ToggleSwitchRow
            id="toggle-notify-checkins"
            label="Daily check-in reminders"
            description="Show gentle in-app check-in prompts inside Understand."
            checked={notifState.notifyCheckInReminders}
            busy={busyKey === 'notifyCheckInReminders'}
            onChange={(next) => handleToggleNotification('notifyCheckInReminders', next)}
          />
        </div>
      </div>

      {/* 3. AI Memory & Voice Journaling Consent */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
          <Brain className="w-3.5 h-3.5" />
          <span>AI Memory &amp; Voice Consent</span>
        </div>

        <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] px-4 sm:px-5 divide-y divide-[rgba(196,181,253,0.08)]">
          <div className="py-1">
            <ToggleSwitchRow
              id="toggle-ai-memory"
              label="Allow AI Listener memory"
              description={`Lets the AI Listener recall only short themes you explicitly approve. You currently have ${aiMemoryCount} saved ${
                aiMemoryCount === 1 ? 'note' : 'notes'
              }.`}
              checked={Boolean(aiMemorySettings?.memoryEnabled)}
              busy={busyKey === 'aiMemory'}
              onChange={handleToggleAiMemory}
            />
            {onOpenUnderstandTab && (
              <button
                type="button"
                onClick={() => onOpenUnderstandTab('ai_listener')}
                className="mb-3 text-[11px] font-medium text-[#C4B5FD] hover:text-[#EDE9FE] cursor-pointer"
              >
                Manage saved AI memories in Understand →
              </button>
            )}
          </div>

          <ToggleSwitchRow
            id="toggle-journal-ai-consent"
            label="Allow AI reflections on opted-in journals"
            description="Required alongside per-entry consent before any private journal text is processed for gentle summaries."
            checked={Boolean(innerPrivacyPrefs?.allowAiProcessingConsent)}
            busy={busyKey === 'journalAiConsent'}
            onChange={handleToggleJournalAiConsent}
          />

          <div className="py-1">
            <ToggleSwitchRow
              id="toggle-voice-consent"
              label="Voice-to-text journaling consent"
              description="Audio is processed externally only to produce a text transcript. Raw audio files are never permanently stored in Firestore."
              checked={Boolean(innerPrivacyPrefs?.allowAudioStorageConsent)}
              busy={busyKey === 'voiceConsent'}
              onChange={handleToggleVoiceConsent}
            />
            <div className="mb-3 flex items-center gap-2 text-[11px] text-[#8D84A5]">
              <Mic className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
              <span>Transcripts only · Saved strictly inside your private vault.</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Blocked Users List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C4B5FD]">
            <ShieldBan className="w-3.5 h-3.5" />
            <span>Blocked Users</span>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-[#8D84A5]">
            {unifiedBlocks.length}
          </span>
        </div>

        {unifiedBlocks.length === 0 ? (
          <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] px-4 py-4 text-xs text-[#958CB0]">
            You have not blocked any anonymous IDs in Express or Connect.
          </div>
        ) : (
          <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] divide-y divide-[rgba(196,181,253,0.08)]">
            {unifiedBlocks.map((entry) => {
              const key = `${entry.source === 'connect' ? 'c' : 'e'}_${entry.id}`;
              return (
                <div
                  key={key}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AbstractUnsaidAvatar unsaidId={entry.id} size="sm" />
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#EDE9FE] tabular-nums truncate">
                        {entry.id}
                      </p>
                      <p className="text-[11px] text-[#8D84A5] mt-0.5 truncate">
                        {entry.source === 'connect' ? 'Connect block' : 'Express block'}
                        {entry.reason ? ` · ${entry.reason}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === key}
                    onClick={() =>
                      entry.source === 'connect'
                        ? handleUnblockConnect(entry.id)
                        : handleUnblockExpress(entry.id)
                    }
                    className="unsaid-btn-secondary h-8 px-3 text-xs shrink-0 disabled:opacity-50"
                  >
                    {busyKey === key ? 'Unblocking...' : 'Unblock'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

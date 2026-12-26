import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  X,
  ShieldCheck,
  Download,
  Trash2,
  Check,
  AlertCircle,
  Loader2,
  LogIn,
  FileCode2,
  MicOff,
  Database,
} from 'lucide-react';
import {
  DailyCheckIn,
  DiaryEntry,
  GrowthItem,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
  SavedMemory,
  UserEmotionalPreferences,
  VoiceJournal,
} from '../types/garden';
import {
  downloadUserVaultExport,
  permanentlyWipeUserVault,
  WipeVaultReport,
} from '../services/privacyVaultService';
import { signInWithGoogleAndRecord } from '../services/authAccountService';
import { deriveUnsaidIdPreview } from '../utils/expressCategories';

export type PrivacyTrustTab = 'overview' | 'ownership';

interface PrivacyTrustModalProps {
  isOpen: boolean;
  initialTab?: PrivacyTrustTab;
  currentUser: User | null;
  diaryEntries: DiaryEntry[];
  innerEntries: InnerJournalEntry[];
  innerReflections: InnerReflectionMemory[];
  voiceJournals: VoiceJournal[];
  memories: SavedMemory[];
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  emotionalPreferences?: UserEmotionalPreferences | null;
  dailyCheckIns?: DailyCheckIn[];
  growthItems?: GrowthItem[];
  onClose: () => void;
}

const SAMPLE_PUBLIC_PAYLOAD = {
  storyId: 'bloom_9f2a8c1d',
  storyText: 'I finally let go of something I held onto for three years.',
  seedType: 'daisy',
  flowerVariant: 'soft-cream',
  positionX: 48.2,
  positionY: 61.7,
  warmthCount: 1,
  createdAt: '<serverTimestamp>',
  isApproved: true,
};

const OMITTED_IDENTITY_FIELDS = [
  'userId (never attached)',
  'email (never attached)',
  'displayName (never attached)',
  'ipAddress (never stored)',
  'trackingCookies (none)',
];

export const PrivacyTrustModal: React.FC<PrivacyTrustModalProps> = ({
  isOpen,
  initialTab = 'overview',
  currentUser,
  diaryEntries,
  innerEntries,
  innerReflections,
  voiceJournals,
  memories,
  innerPrivacyPrefs,
  emotionalPreferences = null,
  dailyCheckIns = [],
  growthItems = [],
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PrivacyTrustTab>(initialTab);

  // Data ownership & permanent wipe state
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const [isWiping, setIsWiping] = useState(false);
  const [wipeReport, setWipeReport] = useState<WipeVaultReport | null>(null);
  const [ownershipFeedback, setOwnershipFeedback] = useState<string | null>(null);
  const [ownershipError, setOwnershipError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Sync initial tab when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setOwnershipError(null);
      setOwnershipFeedback(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isWiping) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isWiping, onClose]);

  if (!isOpen) return null;

  const unsaidId = currentUser ? deriveUnsaidIdPreview(currentUser.uid) : null;

  const handleGoogleSignIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    try {
      await signInWithGoogleAndRecord();
    } catch {
      // Popup closed or cancelled
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleExportData = () => {
    if (!currentUser) return;
    setOwnershipError(null);
    downloadUserVaultExport({
      userEmail: currentUser.email || 'Signed-in Member',
      diaryEntries,
      voiceJournals,
      memories,
      innerEntries,
      innerReflections,
      innerPrivacyPrefs,
      emotionalPreferences,
      dailyCheckIns,
      growthItems,
    });
    setOwnershipFeedback(
      'Downloaded your complete private data archive as a local JSON file.'
    );
  };

  const handlePermanentWipe = async () => {
    if (!currentUser || wipeConfirmText.trim().toUpperCase() !== 'WIPE') return;
    setIsWiping(true);
    setOwnershipError(null);
    setOwnershipFeedback(null);
    setWipeReport(null);

    try {
      const report = await permanentlyWipeUserVault(currentUser.uid);
      setWipeReport(report);
      setWipeConfirmText('');
      setOwnershipFeedback(
        `Permanent wipe complete. Removed ${report.totalDeleted} private ${
          report.totalDeleted === 1 ? 'record' : 'records'
        } across all 9 owner-only collections and cleared browser storage.`
      );
    } catch (err) {
      setOwnershipError(
        err instanceof Error
          ? err.message
          : 'Unable to wipe private data right now. Please try again.'
      );
    } finally {
      setIsWiping(false);
    }
  };

  const totalPrivateItems =
    diaryEntries.length +
    voiceJournals.length +
    memories.length +
    innerEntries.length +
    innerReflections.length +
    dailyCheckIns.length +
    growthItems.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-trust-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isWiping) onClose();
      }}
      className="unsaid-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5"
    >
      <div className="unsaid-modal-surface relative w-full max-w-4xl rounded-2xl sm:rounded-3xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="shrink-0 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-[rgba(196,181,253,0.10)] space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#C4B5FD]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Unsaid Privacy &amp; Trust Center</span>
              </div>
              <h2
                id="privacy-trust-heading"
                className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F3F0FA] tracking-tight"
              >
                Verifiable privacy, never just promises.
              </h2>
              <p className="text-xs text-[#A9A0BE]">
                Inspect exactly what leaves your browser, or export and
                permanently wipe your private account data at any time.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Privacy and Trust Center"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full text-[#A9A0BE] hover:text-[#F3F0FA] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer shrink-0 -mr-1.5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 2-Tab Segmented Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: 'overview',
                  label: 'How We Protect You',
                  icon: ShieldCheck,
                },
                {
                  id: 'ownership',
                  label: 'Export & Wipe Data',
                  icon: Download,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[rgba(139,92,246,0.18)] border-[rgba(196,181,253,0.42)] text-[#F3F0FA]'
                      : 'bg-white/[0.025] border-[rgba(196,181,253,0.10)] text-[#A9A0BE] hover:text-[#EDE9FE] hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto garden-scroll px-5 sm:px-7 py-5 space-y-5">
          {/* TAB 1: HOW WE PROTECT YOU */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <section className="p-4 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-2">
                  <div className="flex items-center gap-2 text-[#F3F0FA]">
                    <FileCode2 className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                    <h3 className="text-sm font-medium">
                      Anonymous Public Feed
                    </h3>
                  </div>
                  <p className="text-xs text-[#958CB0] leading-relaxed">
                    Public posts and supportive replies never display your name,
                    email, or account photo. A private receipt saved strictly in
                    your owner-only vault lets you revisit or delete your posts.
                  </p>
                </section>

                <section className="p-4 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-2">
                  <div className="flex items-center gap-2 text-[#F3F0FA]">
                    <Database className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                    <h3 className="text-sm font-medium">
                      Owner-Only Private Storage
                    </h3>
                  </div>
                  <p className="text-xs text-[#958CB0] leading-relaxed">
                    Journals, voice transcripts, memories, and check-ins live
                    under{' '}
                    <code className="font-mono text-[11px] text-[#D6CEF0]">
                      /userAccounts/&#123;uid&#125;/...
                    </code>{' '}
                    enforced by server-side Firestore Rules and blocked for
                    every other user.
                  </p>
                </section>

                <section className="p-4 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-2">
                  <div className="flex items-center gap-2 text-[#F3F0FA]">
                    <MicOff className="w-4 h-4 text-[#C4B5FD] shrink-0" />
                    <h3 className="text-sm font-medium">
                      Mic &amp; AI Double Opt-In
                    </h3>
                  </div>
                  <p className="text-xs text-[#958CB0] leading-relaxed">
                    Your microphone is never accessed until you tap Record. AI
                    reflections never receive private entries unless both global
                    AI consent and the per-entry switch are enabled.
                  </p>
                </section>
              </div>

              {/* Live Public Payload Inspector */}
              <section className="p-5 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-4">
                <div className="space-y-1">
                  <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                    Live Public Payload Inspector
                  </h3>
                  <p className="text-xs text-[#958CB0]">
                    When you publish an anonymous post in Express, Firestore
                    security rules enforce this exact allowlisted JSON shape and
                    reject any undocumented field.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                  <div className="lg:col-span-3 p-4 rounded-xl bg-[#09070E] border border-[rgba(196,181,253,0.14)] overflow-x-auto">
                    <p className="text-[11px] font-mono text-[#C4B5FD] mb-2">
                      POST /stories/&#123;storyId&#125; · Exact Allowlisted Fields
                    </p>
                    <pre className="text-[11px] font-mono leading-relaxed text-[#E2DBF7]">
                      {JSON.stringify(SAMPLE_PUBLIC_PAYLOAD, null, 2)}
                    </pre>
                  </div>

                  <div className="lg:col-span-2 p-4 rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] space-y-2.5">
                    <p className="text-xs font-semibold text-[#F3F0FA]">
                      Explicitly Omitted &amp; Blocked
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#A9A0BE]">
                      {OMITTED_IDENTITY_FIELDS.map((field) => (
                        <li key={field} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0" />
                          <span className="font-mono text-[11px]">{field}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-[#8D84A5] pt-1 leading-relaxed">
                      Zero third-party ad pixels, social trackers, or analytics
                      scripts are loaded anywhere in Unsaid.
                    </p>
                  </div>
                </div>
              </section>

              {/* 30-Second Browser DevTools Verification */}
              <section className="p-5 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                      Verify It Yourself in 30 Seconds
                    </h3>
                    <p className="text-xs text-[#958CB0]">
                      Check live browser network traffic directly whenever you
                      share.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('ownership')}
                    className="unsaid-btn-secondary h-10 px-4 text-xs self-start sm:self-auto shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C4B5FD]" />
                    <span>Export or Wipe Data</span>
                  </button>
                </div>

                <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#A9A0BE]">
                  <li className="p-3.5 rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#C4B5FD]">
                      01 · Open DevTools
                    </p>
                    <p className="leading-relaxed">
                      Press{' '}
                      <kbd className="px-1.5 py-0.5 rounded bg-[#09070E] border border-[rgba(196,181,253,0.18)] font-mono text-[10px] text-[#EDE9FE]">
                        F12
                      </kbd>{' '}
                      and switch to the <strong className="text-[#EDE9FE]">Network</strong> tab filtered by{' '}
                      <strong className="text-[#EDE9FE]">Fetch/XHR</strong>.
                    </p>
                  </li>
                  <li className="p-3.5 rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#C4B5FD]">
                      02 · Inspect Writes
                    </p>
                    <p className="leading-relaxed">
                      Share a post in Express and inspect the outgoing Firestore
                      request payload in real time.
                    </p>
                  </li>
                  <li className="p-3.5 rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] space-y-1">
                    <p className="font-mono text-[11px] font-medium text-[#C4B5FD]">
                      03 · Confirm Anonymity
                    </p>
                    <p className="leading-relaxed">
                      Public posts transmit zero emails, photos, or real names,
                      and no third-party ad requests ever fire.
                    </p>
                  </li>
                </ol>
              </section>
            </>
          )}

          {/* TAB 2: EXPORT & WIPE DATA */}
          {activeTab === 'ownership' && (
            <>
              {ownershipFeedback && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.28)] text-xs text-[#EDE9FE]">
                  <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#C4B5FD]" />
                  <span>{ownershipFeedback}</span>
                </div>
              )}

              {ownershipError && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FDA4AF]" />
                  <span>{ownershipError}</span>
                </div>
              )}

              {!currentUser ? (
                <section className="p-6 sm:p-8 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] text-center space-y-4">
                  <Download className="w-7 h-7 text-[#C4B5FD] mx-auto" />
                  <h3 className="font-editorial text-2xl font-semibold text-[#F3F0FA]">
                    Sign in to export or wipe your private data
                  </h3>
                  <p className="text-xs sm:text-sm text-[#958CB0] max-w-lg mx-auto leading-relaxed">
                    Only your signed-in private collections (Diary, Voice
                    Transcripts, Memories, Reflections, Check-Ins, and
                    Preferences) are tied to your account.
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isSigningIn}
                    className="unsaid-btn-primary h-11 px-5 text-xs sm:text-sm mx-auto"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {isSigningIn ? 'Signing in...' : 'Sign In Privately'}
                    </span>
                  </button>
                </section>
              ) : (
                <>
                  {/* Live Inventory Across Private Collections */}
                  <section className="p-5 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] space-y-3.5">
                    <div>
                      <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                        Your Private Data Inventory
                      </h3>
                      <p className="text-xs text-[#958CB0] mt-0.5">
                        Unsaid ID:{' '}
                        <span className="font-mono text-[#D6CEF0] tabular-nums">
                          {unsaidId}
                        </span>{' '}
                        ·{' '}
                        <span className="font-mono tabular-nums font-medium text-[#EDE9FE]">
                          {totalPrivateItems}
                        </span>{' '}
                        total private records
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {[
                        {
                          label: 'Personal Diary',
                          count: diaryEntries.length,
                        },
                        { label: 'Voice Notes', count: voiceJournals.length },
                        { label: 'Saved Memories', count: memories.length },
                        {
                          label: 'Inner Journals',
                          count: innerEntries.length,
                        },
                        {
                          label: 'AI Reflections',
                          count: innerReflections.length,
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="p-3 rounded-xl bg-[#161221] border border-[rgba(196,181,253,0.10)] space-y-0.5"
                        >
                          <p className="font-mono text-lg font-medium text-[#F3F0FA] tabular-nums">
                            {item.count}
                          </p>
                          <p className="text-[11px] text-[#958CB0]">
                            {item.label}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* One-Click Local JSON Export */}
                  <section className="p-5 rounded-2xl bg-[#100D18]/80 border border-[rgba(196,181,253,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="font-editorial text-xl font-semibold text-[#F3F0FA]">
                        Export Everything You Own
                      </h3>
                      <p className="text-xs text-[#958CB0] leading-relaxed max-w-xl">
                        Generates a clean JSON archive directly inside your
                        browser with zero backend upload. All private entries
                        and preferences are included.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleExportData}
                      className="unsaid-btn-primary h-10 px-4 text-xs shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      <span>Export My Data (JSON)</span>
                    </button>
                  </section>

                  {/* Permanent Data Wipe */}
                  <section className="p-5 rounded-2xl bg-[rgba(244,63,94,0.05)] border border-[rgba(253,164,175,0.22)] space-y-4">
                    <div className="space-y-1">
                      <h3 className="font-editorial text-xl font-semibold text-[#FECDD3]">
                        Permanently Wipe My Private Data
                      </h3>
                      <p className="text-xs text-[#A9A0BE] leading-relaxed">
                        Immediately and irreversibly deletes every document
                        across all 9 owner-only Firestore subcollections and
                        clears local browser storage.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={wipeConfirmText}
                        onChange={(e) => setWipeConfirmText(e.target.value)}
                        placeholder='Type "WIPE" to confirm permanent deletion'
                        aria-label="Type WIPE to confirm permanent deletion"
                        className="unsaid-input flex-1 px-3.5 py-2.5 text-xs sm:text-sm"
                      />
                      <button
                        type="button"
                        disabled={
                          isWiping ||
                          wipeConfirmText.trim().toUpperCase() !== 'WIPE'
                        }
                        onClick={handlePermanentWipe}
                        className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                      >
                        {isWiping ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                        <span>
                          {isWiping
                            ? 'Wiping Data...'
                            : 'Permanently Wipe My Data'}
                        </span>
                      </button>
                    </div>

                    {wipeReport && (
                      <div className="p-3.5 rounded-xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] text-xs text-[#A9A0BE] space-y-1">
                        <p className="font-medium text-[#F3F0FA]">
                          Deletion Receipt ({wipeReport.totalDeleted} total
                          removed)
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-[#958CB0]">
                          Diary: {wipeReport.byCollection.personalDiary} · Voice:{' '}
                          {wipeReport.byCollection.voiceJournals} · Memories:{' '}
                          {wipeReport.byCollection.memories} · Inner Journals:{' '}
                          {wipeReport.byCollection.innerJournalEntries} ·
                          Reflections: {wipeReport.byCollection.innerReflections}{' '}
                          · Check-Ins: {wipeReport.byCollection.dailyCheckIns} ·
                          Growth: {wipeReport.byCollection.growthItems} · Prefs:{' '}
                          {wipeReport.byCollection.innerPrivacyPrefs +
                            wipeReport.byCollection.emotionalPreferences}
                        </p>
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-3.5 bg-[#100D18]/90 border-t border-[rgba(196,181,253,0.10)]">
          <p className="text-[11px] text-[#8D84A5]">
            Zero ad trackers · Owner-only Firestore rules · One-click export &amp;
            wipe
          </p>
          <button
            type="button"
            onClick={onClose}
            className="unsaid-btn-secondary h-9 px-4 text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

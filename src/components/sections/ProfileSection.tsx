import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Download,
  Flower2,
  HeartHandshake,
  LogIn,
  LogOut,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  DailyCheckIn,
  DiaryEntry,
  EMOTIONAL_INTENTIONS,
  GardenCustomisationSettings,
  GrowthItem,
  InnerJournalEntry,
  InnerPrivacyPrefs,
  InnerReflectionMemory,
  PlantedStoryReceipt,
  SavedMemory,
  SecretGardenMembership,
  Story,
  UserEmotionalPreferences,
  VoiceJournal,
} from '../../types/garden';
import { signOutUser } from '../../services/authAccountService';
import { deleteOwnStory } from '../../services/gardenService';
import { downloadUserVaultExport } from '../../services/privacyVaultService';
import { GardenCustomisationView } from '../myspace/GardenCustomisationView';
import { SubscriptionSettingsView } from '../myspace/SubscriptionSettingsView';
import { PrivacyTrustTab } from '../PrivacyTrustModal';

interface ProfileSectionProps {
  currentUser: User | null;
  isAdmin: boolean;
  hasPremiumAccess: boolean;
  membership: SecretGardenMembership | null;
  preferences: UserEmotionalPreferences | null;
  gardenCustomisation: GardenCustomisationSettings;
  ownPlantedStories: PlantedStoryReceipt[];
  stories: Story[];
  diaryEntries: DiaryEntry[];
  voiceJournals: VoiceJournal[];
  memories: SavedMemory[];
  innerEntries: InnerJournalEntry[];
  innerReflections: InnerReflectionMemory[];
  innerPrivacyPrefs: InnerPrivacyPrefs | null;
  dailyCheckIns: DailyCheckIn[];
  growthItems: GrowthItem[];
  onOpenSignIn: () => void;
  onOpenOnboarding: () => void;
  onOpenUpgrade: (featureName?: string) => void;
  onUpdateCustomisation: (next: GardenCustomisationSettings) => Promise<void>;
  onOpenPrivacyTrust: (tab?: PrivacyTrustTab) => void;
  onOpenCrisisSupport: () => void;
  onOpenAdminConsole: () => void;
  onSelectStory: (story: Story) => void;
  onStoryDeleted: (storyId: string) => void;
}

export const ProfileSection: React.FC<ProfileSectionProps> = ({
  currentUser,
  isAdmin,
  hasPremiumAccess,
  membership,
  preferences,
  gardenCustomisation,
  ownPlantedStories,
  stories,
  diaryEntries,
  voiceJournals,
  memories,
  innerEntries,
  innerReflections,
  innerPrivacyPrefs,
  dailyCheckIns,
  growthItems,
  onOpenSignIn,
  onOpenOnboarding,
  onOpenUpgrade,
  onUpdateCustomisation,
  onOpenPrivacyTrust,
  onOpenCrisisSupport,
  onOpenAdminConsole,
  onSelectStory,
  onStoryDeleted,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-6">
        <div className="rounded-2xl bg-white border border-[#E7E2D8] p-7 sm:p-10 text-center space-y-5">
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1E2421]">
            Your privacy, preferences, and sanctuary settings.
          </h2>
          <p className="text-sm text-[#5C6660] max-w-lg mx-auto leading-relaxed">
            Sign in with Google to manage your emotional preferences, private journal vault, planted flowers, and Secret Garden 30-day free trial.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenSignIn}
              className="px-5 py-2.5 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
            <button
              type="button"
              onClick={onOpenCrisisSupport}
              className="px-4 py-2.5 rounded-lg bg-[#FAF2F3] border border-[#EEDCDF] text-[#8B484E] text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Free Crisis Support</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleDeleteOwnFlower = async (storyId: string) => {
    setDeletingId(storyId);
    setDeleteError(null);
    try {
      await deleteOwnStory(storyId);
      onStoryDeleted(storyId);
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Could not delete your story right now.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = () => {
    downloadUserVaultExport({
      userEmail: currentUser.email || '',
      diaryEntries,
      voiceJournals,
      memories,
      innerEntries,
      innerReflections,
      innerPrivacyPrefs,
      emotionalPreferences: preferences,
      dailyCheckIns,
      growthItems,
    });
    setExportNotice('Your private Unsaid JSON backup has been downloaded.');
  };

  const selectedIntentionLabels = (preferences?.intentions || [])
    .map((id) => EMOTIONAL_INTENTIONS.find((o) => o.id === id)?.label)
    .filter(Boolean);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-7 sm:py-10 space-y-8">
      {/* Account Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E7E2D8]">
        <div className="flex items-center gap-3.5">
          {currentUser.photoURL ? (
            <img
              src={currentUser.photoURL}
              alt={currentUser.displayName || 'Profile'}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border border-[#E2DDD2]"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#2F5241] text-white font-semibold flex items-center justify-center">
              {(currentUser.displayName || currentUser.email || 'U')
                .charAt(0)
                .toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1E2421]">
              {currentUser.displayName || 'Unsaid Member'}
            </h2>
            <p className="text-xs text-[#5C6660]">{currentUser.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Console</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => signOutUser()}
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5F2EB] border border-[#E2DDD2] text-xs font-medium text-[#4C5650] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* 1. Emotional Preferences & Personalisation */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Emotional Preferences & Personalisation
            </h3>
            <p className="text-xs text-[#5C6660] mt-0.5">
              Shapes your gentle Home greeting and suggested prompts. Strictly private.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="self-start sm:self-center px-3.5 py-2 rounded-lg bg-[#FAF8F4] hover:bg-[#EAF0EC] border border-[#E2DDD2] text-xs font-medium text-[#1F3A2D] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Edit Preferences</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#EBE6DC] space-y-1.5">
            <p className="font-semibold text-[#1E2421]">Current Focus</p>
            {selectedIntentionLabels.length > 0 ? (
              <ul className="space-y-1 text-[#4C5650]">
                {selectedIntentionLabels.map((label) => (
                  <li key={label}>· {label}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[#6B756F]">
                No intentions selected yet. Tap Edit Preferences anytime.
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#EBE6DC] space-y-1.5">
            <p className="font-semibold text-[#1E2421]">Quiet Pen Name</p>
            <p className="text-[#4C5650]">
              {preferences?.anonymousAlias || 'Anonymous Soul (default)'}
            </p>
            <p className="text-[11px] text-[#6B756F]">
              Your Google name and email are never displayed on public community posts.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Your Planted Anonymous Flowers (Owner Deletion Controls) */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
              Your Planted Flowers ({ownPlantedStories.length})
            </h3>
            <p className="text-xs text-[#5C6660] mt-0.5">
              Private receipts visible only to you, letting you revisit or permanently remove any flower you planted.
            </p>
          </div>
        </div>

        {deleteError && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
            {deleteError}
          </p>
        )}

        {ownPlantedStories.length === 0 ? (
          <p className="text-xs text-[#6B756F] py-2">
            You have not planted any anonymous flowers from this account yet.
          </p>
        ) : (
          <div className="divide-y divide-[#EFEBE2]">
            {ownPlantedStories.map((receipt) => {
              const liveStory = stories.find(
                (s) => s.storyId === receipt.storyId
              );
              const isConfirming = confirmDeleteId === receipt.storyId;
              const isDeleting = deletingId === receipt.storyId;

              return (
                <div
                  key={receipt.storyId}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-[#1E2421] line-clamp-2">
                      “{liveStory?.content || receipt.preview}”
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-[#7A847E] mt-0.5">
                      {receipt.seedType} ·{' '}
                      {receipt.createdAt.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {liveStory && (
                      <button
                        type="button"
                        onClick={() => onSelectStory(liveStory)}
                        className="px-3 py-1.5 rounded-lg bg-[#FAF8F4] hover:bg-[#EAF0EC] border border-[#E2DDD2] text-xs font-medium text-[#1F3A2D] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Flower2 className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </button>
                    )}

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteOwnFlower(receipt.storyId)}
                          disabled={isDeleting}
                          className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                        >
                          {isDeleting ? 'Removing...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={isDeleting}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2DDD2] text-xs text-[#5C6660] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(receipt.storyId)}
                        className="p-2 rounded-lg text-[#7A847E] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        aria-label="Delete planted flower"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Free vs Secret Garden Membership & 30-Day No-Card Trial */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            Membership & Free Trial
          </h3>
          <p className="text-xs text-[#5C6660] mt-0.5">
            No ads ever. Safety and crisis resources are always free.
          </p>
        </div>
        <SubscriptionSettingsView
          userId={currentUser.uid}
          membership={membership}
          isAdmin={isAdmin}
          onOpenUpgrade={() => onOpenUpgrade('Secret Garden Membership')}
        />
      </section>

      {/* 4. Living Garden Atmosphere Customisation */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            Living Garden Atmosphere
          </h3>
          <p className="text-xs text-[#5C6660] mt-0.5">
            Personalise the lighting, sky, and ambient motion of your Home meadow.
          </p>
        </div>
        <GardenCustomisationView
          customisation={gardenCustomisation}
          hasPremiumAccess={hasPremiumAccess}
          onUpdateCustomisation={onUpdateCustomisation}
          onRequestUpgrade={onOpenUpgrade}
        />
      </section>

      {/* 5. Trust, Honest Privacy & Data Ownership */}
      <section className="rounded-2xl bg-white border border-[#E7E2D8] p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="font-editorial text-2xl font-semibold text-[#1E2421]">
            Privacy, Honest Anonymity & Data Ownership
          </h3>
          <p className="text-xs sm:text-sm text-[#5C6660] leading-relaxed max-w-prose">
            Public community stories never display your name, email, or account profile. To let you delete your own stories and keep private journals across devices, your account maintains strictly owner-only Firestore records protected by security rules. We never sell your data or run ads.
          </p>
        </div>

        {exportNotice && (
          <p className="text-xs font-medium text-[#2F5241]">{exportNotice}</p>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2 rounded-lg bg-[#2F5241] hover:bg-[#244032] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export All Private Data (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPrivacyTrust('overview')}
            className="px-4 py-2 rounded-lg bg-white hover:bg-[#FAF8F4] border border-[#E2DDD2] text-xs font-medium text-[#1E2421] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#2F5241]" />
            <span>Inspect Privacy Vault & Wipe Controls</span>
          </button>

          <button
            type="button"
            onClick={onOpenCrisisSupport}
            className="px-4 py-2 rounded-lg bg-[#FAF2F3] hover:bg-[#F5E4E7] border border-[#EEDCDF] text-xs font-medium text-[#8B484E] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Free Crisis Helplines</span>
          </button>
        </div>
      </section>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  FileText,
  HeartHandshake,
  Loader2,
  LogOut,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { PrivacyTrustTab } from '../PrivacyTrustModal';
import {
  cancelAccountDeletionRequest,
  deleteOwnFirestoreData,
  exportCompleteUserData,
  submitAccountDeletionRequest,
  type AccountDeletionRequestRecord,
  type FullSelfServiceWipeResult,
} from '../../services/profileService';

interface AccountManagementSectionProps {
  userId: string;
  unsaidId: string;
  emailVerified: boolean;
  isAdmin: boolean;
  accountCreatedAt: string | null;
  deletionRequest: AccountDeletionRequestRecord | null;
  onOpenPrivacyTrust: (tab?: PrivacyTrustTab) => void;
  onOpenCrisisSupport: () => void;
  onOpenAdminConsole: () => void;
  onSignOut: () => Promise<void>;
}

export const AccountManagementSection: React.FC<AccountManagementSectionProps> = ({
  userId,
  unsaidId,
  emailVerified,
  isAdmin,
  accountCreatedAt,
  deletionRequest,
  onOpenPrivacyTrust,
  onOpenCrisisSupport,
  onOpenAdminConsole,
  onSignOut,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deleteReason, setDeleteReason] = useState(deletionRequest?.reason || '');
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [isWipingData, setIsWipingData] = useState(false);
  const [wipeResult, setWipeResult] = useState<FullSelfServiceWipeResult | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    setExportError(null);
    setExportStatus(null);
    try {
      const result = await exportCompleteUserData({ userId, unsaidId });
      const warning =
        result.failedCollections.length > 0
          ? ` (${result.failedCollections.length} collection(s) unavailable and skipped.)`
          : '';
      setExportStatus(
        `Exported ${result.totalRecords} record${result.totalRecords === 1 ? '' : 's'} as JSON without exposing your email, Google photo, or auth ID.${warning}`
      );
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Unable to export your data right now. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleSubmitDeletionRequest = async () => {
    setIsSubmittingRequest(true);
    setDeleteError(null);
    setDeleteFeedback(null);
    try {
      await submitAccountDeletionRequest({
        userId,
        unsaidId,
        reason: deleteReason,
        existing: deletionRequest,
      });
      setDeleteFeedback(
        'Your account deletion request has been saved. Your Firebase Auth login record still requires backend Admin deletion.'
      );
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Unable to save deletion request right now.'
      );
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleCancelRequest = async () => {
    setIsSubmittingRequest(true);
    setDeleteError(null);
    setDeleteFeedback(null);
    try {
      await cancelAccountDeletionRequest({ userId });
      setDeleteFeedback('Account deletion request cancelled.');
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel deletion request right now.'
      );
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleWipeMyDataNow = async () => {
    if (deleteConfirmInput.trim().toUpperCase() !== 'DELETE') return;
    setIsWipingData(true);
    setDeleteError(null);
    setDeleteFeedback(null);
    setWipeResult(null);
    try {
      const result = await deleteOwnFirestoreData({ userId, unsaidId });
      setWipeResult(result);
      setDeleteConfirmInput('');
      await submitAccountDeletionRequest({
        userId,
        unsaidId,
        reason: deleteReason,
        existing: deletionRequest,
        dataDeletedLocally: true,
        deletedRecordCount: result.totalDeleted,
      }).catch(() => {});
      setDeleteFeedback(
        `Confirmed: removed ${result.totalDeleted} Firestore record${
          result.totalDeleted === 1 ? '' : 's'
        }${result.connectProfileDeleted ? ' including your Connect profile' : ''}. Your underlying Google sign-in record is NOT deleted automatically because backend Admin SDK access is not enabled on this hosting tier.`
      );
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Unable to complete data erasure right now.'
      );
    } finally {
      setIsWipingData(false);
    }
  };

  const handleSignOutClick = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  const isRequestActive = deletionRequest?.status === 'requested';

  return (
    <section className="rounded-3xl unsaid-card p-5 sm:p-7 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#F3F0FA]">
          Account Management
        </h2>
        <p className="text-xs text-[#958CB0] mt-0.5">
          Manage your private account, export your data, or submit a deletion request.
        </p>
      </div>

      {/* Anonymous Account Summary — zero email, Google name, photoURL, or Firebase UID */}
      <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <p className="text-[11px] text-[#8D84A5]">Sign-in status</p>
          <p className="text-sm font-medium text-[#F3F0FA] mt-0.5">
            {emailVerified ? 'Verified session' : 'Verification pending'}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#8D84A5]">Account privacy</p>
          <p className="text-sm font-medium text-[#F3F0FA] mt-0.5">
            Email &amp; auth ID hidden
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#8D84A5]">Member since</p>
          <p className="text-sm font-medium text-[#F3F0FA] mt-0.5 tabular-nums">
            {accountCreatedAt || 'Active member'}
          </p>
        </div>
      </div>

      {/* Data Export */}
      <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-[#F3F0FA]">Export your data</p>
            <p className="text-xs text-[#958CB0] leading-relaxed">
              Download a JSON copy of your journals, check-ins, AI notes, preferences, Express receipts, and Connect profile directly in your browser.
            </p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            className="unsaid-btn-secondary h-10 px-4 text-xs shrink-0 self-start sm:self-center disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C4B5FD]" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 text-[#C4B5FD]" />
                <span>Export JSON</span>
              </>
            )}
          </button>
        </div>

        {exportStatus && (
          <p className="text-xs text-[#D6CEF0] flex items-start gap-2 pt-1">
            <Check className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0 mt-0.5" />
            <span>{exportStatus}</span>
          </p>
        )}
        {exportError && (
          <p className="text-xs text-[#FECDD3] flex items-start gap-2 pt-1">
            <AlertCircle className="w-3.5 h-3.5 text-[#FDA4AF] shrink-0 mt-0.5" />
            <span>{exportError}</span>
          </p>
        )}
      </div>

      {/* Account Deletion Request */}
      <div className="rounded-2xl bg-[#100D18] border border-[rgba(253,164,175,0.20)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-[#FECDD3]">
                Account deletion request
              </p>
              {isRequestActive && (
                <span className="px-2 py-0.5 rounded-md bg-[rgba(244,63,94,0.16)] border border-[rgba(253,164,175,0.32)] text-[10px] font-medium text-[#FECDD3]">
                  Request recorded
                </span>
              )}
            </div>
            <p className="text-xs text-[#958CB0] leading-relaxed">
              Submit a deletion request and optionally erase your own Firestore records immediately. Permanent removal of your underlying Firebase Auth sign-in record requires server-side Admin SDK support, which is not active on this hosting tier.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowDeletePanel((v) => !v)}
            className="h-9 px-3.5 rounded-xl border border-[rgba(253,164,175,0.28)] bg-[rgba(244,63,94,0.08)] hover:bg-[rgba(244,63,94,0.16)] text-xs font-medium text-[#FECDD3] shrink-0 self-start transition-colors cursor-pointer"
          >
            {showDeletePanel ? 'Hide' : isRequestActive ? 'Manage Request' : 'Request Deletion'}
          </button>
        </div>

        {deleteFeedback && (
          <div
            role="status"
            className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(139,92,246,0.12)] border border-[rgba(196,181,253,0.28)] text-xs text-[#EDE9FE]"
          >
            <Check className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
            <span>{deleteFeedback}</span>
          </div>
        )}

        {deleteError && (
          <div
            role="alert"
            className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[rgba(244,63,94,0.10)] border border-[rgba(253,164,175,0.28)] text-xs text-[#FECDD3]"
          >
            <AlertCircle className="w-4 h-4 text-[#FDA4AF] shrink-0 mt-0.5" />
            <span>{deleteError}</span>
          </div>
        )}

        {showDeletePanel && (
          <div className="space-y-4 pt-3 border-t border-[rgba(253,164,175,0.14)]">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#EDE9FE]">
                Optional reason <span className="text-[#8D84A5] font-normal">(kept strictly private)</span>
              </span>
              <textarea
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value.slice(0, 300))}
                rows={2}
                maxLength={300}
                placeholder="Share anything that would help us improve (optional)..."
                className="unsaid-input w-full px-3.5 py-2 text-xs sm:text-sm resize-none"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSubmittingRequest || isWipingData}
                onClick={handleSubmitDeletionRequest}
                className="unsaid-btn-secondary h-9 px-4 text-xs disabled:opacity-50"
              >
                {isSubmittingRequest ? 'Saving...' : isRequestActive ? 'Update Deletion Request' : 'Save Deletion Request'}
              </button>

              {isRequestActive && (
                <button
                  type="button"
                  disabled={isSubmittingRequest || isWipingData}
                  onClick={handleCancelRequest}
                  className="text-xs text-[#C4B5FD] hover:text-[#EDE9FE] px-2 h-9 cursor-pointer disabled:opacity-50"
                >
                  Cancel request
                </button>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[rgba(244,63,94,0.06)] border border-[rgba(253,164,175,0.18)] space-y-3">
              <p className="text-xs text-[#FECDD3] font-medium">
                Optional: Erase my Firestore data immediately
              </p>
              <p className="text-[11px] text-[#A9A0BE] leading-relaxed">
                This permanently deletes your private journals, diary entries, check-ins, AI chats, settings, blocks, receipts, and Connect profile card. Type{' '}
                <code className="font-mono text-[#FECDD3]">DELETE</code> to confirm. Your Firebase Auth sign-in record will remain until processed by an administrator.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={deleteConfirmInput}
                  onChange={(e) => setDeleteConfirmInput(e.target.value)}
                  placeholder='Type "DELETE" to confirm'
                  aria-label="Type DELETE to confirm immediate Firestore data erasure"
                  className="unsaid-input flex-1 px-3.5 py-2 text-xs sm:text-sm"
                />
                <button
                  type="button"
                  disabled={isWipingData || deleteConfirmInput.trim().toUpperCase() !== 'DELETE'}
                  onClick={handleWipeMyDataNow}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium transition-colors cursor-pointer shrink-0"
                >
                  {isWipingData ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{isWipingData ? 'Deleting...' : 'Delete My Data Now'}</span>
                </button>
              </div>
              {wipeResult && (
                <p className="text-[11px] font-mono tabular-nums text-[#D6CEF0]">
                  Deleted {wipeResult.totalDeleted} records · Connect profile:{' '}
                  {wipeResult.connectProfileDeleted ? 'deleted' : 'none'} · Firebase Auth record: still pending backend deletion
                  {wipeResult.failedCollections.length > 0
                    ? ` · Skipped: ${wipeResult.failedCollections.join(', ')}`
                    : ''}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Links: Privacy Policy & Terms, Crisis Support, Admin Console, Sign Out */}
      <div className="rounded-2xl bg-[#100D18] border border-[rgba(196,181,253,0.12)] divide-y divide-[rgba(196,181,253,0.08)] overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenPrivacyTrust('overview')}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.025] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm text-[#EDE9FE]">
            <FileText className="w-4 h-4 text-[#C4B5FD] shrink-0" />
            <span>Privacy Policy, Commitments &amp; Terms</span>
          </span>
          <span className="text-xs text-[#8D84A5]">Open</span>
        </button>

        <button
          type="button"
          onClick={onOpenCrisisSupport}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.025] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm text-[#EDE9FE]">
            <HeartHandshake className="w-4 h-4 text-[#FDA4AF] shrink-0" />
            <span>Crisis Support &amp; 24/7 Helplines</span>
          </span>
          <span className="text-xs text-[#8D84A5]">Open</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdminConsole}
            className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-amber-400/[0.04] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm text-amber-100">
              <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Admin Safety Console</span>
            </span>
            <span className="text-xs text-amber-300/80">Open</span>
          </button>
        )}

        <button
          type="button"
          disabled={isSigningOut}
          onClick={handleSignOutClick}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer disabled:opacity-50"
        >
          <span className="flex items-center gap-3 text-sm text-[#FECDD3]">
            {isSigningOut ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <LogOut className="w-4 h-4 shrink-0" />
            )}
            <span>{isSigningOut ? 'Signing out...' : 'Sign out safely'}</span>
          </span>
          <span className="text-xs text-[#8D84A5]">End session</span>
        </button>
      </div>
    </section>
  );
};

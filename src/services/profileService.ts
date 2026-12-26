import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { deriveUnsaidIdPreview } from '../utils/expressCategories';
import type { ConnectFriendRequestPolicy } from '../types/connect';

const USER_ACCOUNTS_COL = 'userAccounts';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || `id_${Date.now()}`;
}

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

export interface ProfileNotificationSettings {
  settingId: 'default';
  userId: string;
  notifyFriendRequests: boolean;
  notifyMessages: boolean;
  notifyExpressReplies: boolean;
  notifyCheckInReminders: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_NOTIFICATION_SETTINGS: Omit<
  ProfileNotificationSettings,
  'userId' | 'createdAt' | 'updatedAt'
> = {
  settingId: 'default',
  notifyFriendRequests: true,
  notifyMessages: true,
  notifyExpressReplies: true,
  notifyCheckInReminders: true,
};

export interface AccountDeletionRequestRecord {
  requestId: 'primary';
  userId: string;
  unsaidId: string;
  status: 'requested' | 'cancelled';
  reason: string;
  dataDeletedLocally: boolean;
  deletedRecordCount: number;
  requestedAt: Date;
  updatedAt: Date;
}

export interface AnonymousAvatarSpec {
  bgFrom: string;
  bgTo: string;
  accent: string;
  secondary: string;
  ringCount: number;
  nodeCount: number;
  rotationDeg: number;
  pattern: 'orbital' | 'prism' | 'horizon' | 'bloom';
}

const AVATAR_PALETTES = [
  { bgFrom: '#1B1130', bgTo: '#3B1E6E', accent: '#C4B5FD', secondary: '#818CF8' },
  { bgFrom: '#14132E', bgTo: '#312E81', accent: '#A5B4FC', secondary: '#C4B5FD' },
  { bgFrom: '#1F102E', bgTo: '#4C1D95', accent: '#DDD6FE', secondary: '#A78BFA' },
  { bgFrom: '#121226', bgTo: '#2E1A5F', accent: '#93C5FD', secondary: '#C4B5FD' },
  { bgFrom: '#1C0E2B', bgTo: '#581C87', accent: '#E9D5FF', secondary: '#8B5CF6' },
];

const AVATAR_PATTERNS: AnonymousAvatarSpec['pattern'][] = [
  'orbital',
  'prism',
  'horizon',
  'bloom',
];

/**
 * Generates a deterministic abstract geometric avatar spec from a user's
 * permanent Unsaid ID — never using photos, external URLs, or real names.
 */
export function getAnonymousAvatarSpec(unsaidId: string): AnonymousAvatarSpec {
  let hash = 2166136261;
  for (let i = 0; i < unsaidId.length; i += 1) {
    hash ^= unsaidId.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const palette = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
  const pattern = AVATAR_PATTERNS[(hash >>> 4) % AVATAR_PATTERNS.length];
  const ringCount = 2 + ((hash >>> 8) % 2);
  const nodeCount = 3 + ((hash >>> 12) % 3);
  const rotationDeg = (hash >>> 16) % 360;
  return {
    ...palette,
    ringCount,
    nodeCount,
    rotationDeg,
    pattern,
  };
}

/**
 * Ensures the user has a persisted connectIdentity/primary and an immutable
 * global uniqueness lock in unsaidIdClaims/{unsaidId}. Returns the verified
 * permanent Unsaid ID and whether the backend uniqueness claim is locked.
 */
export async function ensureUniqueUnsaidIdentity(userId: string): Promise<{
  unsaidId: string;
  isLocked: boolean;
}> {
  const uid = sanitizeId(userId);
  const identityRef = doc(db, USER_ACCOUNTS_COL, uid, 'connectIdentity', 'primary');
  const existingIdentity = await getDoc(identityRef).catch(() => null);
  if (existingIdentity?.exists()) {
    const rawId = (existingIdentity.data() as Record<string, unknown>).unsaidId;
    const unsaidId =
      typeof rawId === 'string' && /^UNS-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(rawId)
        ? rawId
        : deriveUnsaidIdPreview(uid);
    const claimSnap = await getDoc(doc(db, 'unsaidIdClaims', unsaidId)).catch(
      () => null
    );
    return {
      unsaidId,
      isLocked: Boolean(claimSnap?.exists()),
    };
  }

  const candidate = deriveUnsaidIdPreview(uid);
  const claimRef = doc(db, 'unsaidIdClaims', candidate);
  const batch = writeBatch(db);
  batch.set(claimRef, {
    unsaidId: candidate,
    userId: uid,
    createdAt: serverTimestamp(),
  });
  batch.set(identityRef, {
    unsaidId: candidate,
    userId: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { unsaidId: candidate, isLocked: true };
  } catch {
    // Non-fatal if user email isn't verified yet or network is temporarily offline
    return { unsaidId: candidate, isLocked: false };
  }
}

export function subscribeToProfileSettings(
  userId: string,
  onUpdate: (settings: ProfileNotificationSettings | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const path = `${USER_ACCOUNTS_COL}/${uid}/profileSettings/default`;
  return onSnapshot(
    doc(db, USER_ACCOUNTS_COL, uid, 'profileSettings', 'default'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onUpdate({
        settingId: 'default',
        userId: String(d.userId || uid),
        notifyFriendRequests: d.notifyFriendRequests !== false,
        notifyMessages: d.notifyMessages !== false,
        notifyExpressReplies: d.notifyExpressReplies !== false,
        notifyCheckInReminders: d.notifyCheckInReminders !== false,
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (err) {
        if (onError && err instanceof Error) onError(err);
      }
    }
  );
}

export async function saveProfileSettings(params: {
  userId: string;
  notifyFriendRequests: boolean;
  notifyMessages: boolean;
  notifyExpressReplies: boolean;
  notifyCheckInReminders: boolean;
  existing?: ProfileNotificationSettings | null;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const path = `${USER_ACCOUNTS_COL}/${uid}/profileSettings/default`;
  const ref = doc(db, USER_ACCOUNTS_COL, uid, 'profileSettings', 'default');

  try {
    if (params.existing) {
      await updateDoc(ref, {
        notifyFriendRequests: Boolean(params.notifyFriendRequests),
        notifyMessages: Boolean(params.notifyMessages),
        notifyExpressReplies: Boolean(params.notifyExpressReplies),
        notifyCheckInReminders: Boolean(params.notifyCheckInReminders),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        settingId: 'default',
        userId: uid,
        notifyFriendRequests: Boolean(params.notifyFriendRequests),
        notifyMessages: Boolean(params.notifyMessages),
        notifyExpressReplies: Boolean(params.notifyExpressReplies),
        notifyCheckInReminders: Boolean(params.notifyCheckInReminders),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function updateConnectPrivacyPolicy(params: {
  unsaidId: string;
  discoverable?: boolean;
  friendRequestPolicy?: ConnectFriendRequestPolicy;
}): Promise<void> {
  const ref = doc(db, 'connectProfiles', params.unsaidId);
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof params.discoverable === 'boolean') {
    patch.discoverable = params.discoverable;
  }
  if (params.friendRequestPolicy === 'everyone' || params.friendRequestPolicy === 'nobody') {
    patch.friendRequestPolicy = params.friendRequestPolicy;
  }
  try {
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `connectProfiles/${params.unsaidId}`);
    throw error;
  }
}

export function subscribeToAccountDeletionRequest(
  userId: string,
  onUpdate: (record: AccountDeletionRequestRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const path = `${USER_ACCOUNTS_COL}/${uid}/accountDeletionRequests/primary`;
  return onSnapshot(
    doc(db, USER_ACCOUNTS_COL, uid, 'accountDeletionRequests', 'primary'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onUpdate({
        requestId: 'primary',
        userId: String(d.userId || uid),
        unsaidId: String(d.unsaidId || deriveUnsaidIdPreview(uid)),
        status: d.status === 'cancelled' ? 'cancelled' : 'requested',
        reason: typeof d.reason === 'string' ? d.reason : '',
        dataDeletedLocally: d.dataDeletedLocally === true,
        deletedRecordCount:
          typeof d.deletedRecordCount === 'number' ? d.deletedRecordCount : 0,
        requestedAt: toDate(d.requestedAt),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (err) {
        if (onError && err instanceof Error) onError(err);
      }
    }
  );
}

export async function submitAccountDeletionRequest(params: {
  userId: string;
  unsaidId: string;
  reason: string;
  existing?: AccountDeletionRequestRecord | null;
  dataDeletedLocally?: boolean;
  deletedRecordCount?: number;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const path = `${USER_ACCOUNTS_COL}/${uid}/accountDeletionRequests/primary`;
  const ref = doc(db, USER_ACCOUNTS_COL, uid, 'accountDeletionRequests', 'primary');
  const cleanReason = params.reason.trim().slice(0, 300);
  const dataDeletedLocally =
    params.dataDeletedLocally ?? params.existing?.dataDeletedLocally ?? false;
  const deletedRecordCount = Math.max(
    0,
    Math.min(100000, params.deletedRecordCount ?? params.existing?.deletedRecordCount ?? 0)
  );

  try {
    if (params.existing) {
      await updateDoc(ref, {
        status: 'requested',
        reason: cleanReason,
        dataDeletedLocally,
        deletedRecordCount,
        requestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        requestId: 'primary',
        userId: uid,
        unsaidId: params.unsaidId,
        status: 'requested',
        reason: cleanReason,
        dataDeletedLocally,
        deletedRecordCount,
        requestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function cancelAccountDeletionRequest(params: {
  userId: string;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const path = `${USER_ACCOUNTS_COL}/${uid}/accountDeletionRequests/primary`;
  try {
    await updateDoc(doc(db, path), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

const OWNER_EXPORT_SUBCOLLECTIONS = [
  'personalDiary',
  'voiceJournals',
  'memories',
  'innerJournalEntries',
  'innerReflections',
  'innerPrivacyPrefs',
  'emotionalPreferences',
  'dailyCheckIns',
  'growthItems',
  'aiConversations',
  'aiMemories',
  'aiMemorySettings',
  'expressPostReceipts',
  'expressReplyReceipts',
  'expressBlocks',
  'connectBlocks',
  'profileSettings',
  'notificationState',
  'plantedStories',
  'accountDeletionRequests',
] as const;

const OWNER_DELETABLE_SUBCOLLECTIONS = [
  'personalDiary',
  'voiceJournals',
  'memories',
  'innerJournalEntries',
  'innerReflections',
  'innerPrivacyPrefs',
  'emotionalPreferences',
  'dailyCheckIns',
  'growthItems',
  'aiConversations',
  'aiMemories',
  'aiMemorySettings',
  'expressPostReceipts',
  'expressReplyReceipts',
  'expressBlocks',
  'connectBlocks',
  'profileSettings',
  'notificationState',
  'plantedStories',
  'ageVerification',
] as const;

function stripSecretsForExport(record: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (k === 'userId' || k === 'reporterUid' || k === 'uid' || k === 'email' || k === 'photoURL') {
      continue;
    }
    if (v instanceof Timestamp) {
      out[k] = v.toDate().toISOString();
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function sanitizeExportBundleForDownload(input: {
  unsaidId: string;
  collections: Record<string, Record<string, unknown>[]>;
  connectProfile: Record<string, unknown> | null;
}) {
  const counts: Record<string, number> = {};
  const data: Record<string, unknown> = {};
  let totalRecords = 0;

  for (const [key, list] of Object.entries(input.collections)) {
    const cleanList = list.map(stripSecretsForExport);
    counts[key] = cleanList.length;
    totalRecords += cleanList.length;
    data[key] = cleanList;
  }

  data.connectProfile = input.connectProfile
    ? stripSecretsForExport(input.connectProfile)
    : null;
  if (input.connectProfile) {
    totalRecords += 1;
  }

  return {
    exportedAt: new Date().toISOString(),
    platform: 'Unsaid',
    unsaidId: input.unsaidId,
    privacyNotice:
      'Generated directly in your browser. Your Google account name, email address, profile photo, and internal Firebase UID are intentionally omitted from this archive.',
    totalRecords,
    counts,
    data,
  };
}

/**
 * Queries live Firestore state across all strictly owner-only collections and
 * downloads a clean privacy-safe JSON archive without exposing auth UIDs or tokens.
 */
export async function exportCompleteUserData(params: {
  userId: string;
  unsaidId: string;
}): Promise<{ totalRecords: number; failedCollections: string[] }> {
  const uid = sanitizeId(params.userId);
  const collections: Record<string, Record<string, unknown>[]> = {};
  const failedCollections: string[] = [];

  await Promise.all(
    OWNER_EXPORT_SUBCOLLECTIONS.map(async (name) => {
      try {
        const q = query(
          collection(db, USER_ACCOUNTS_COL, uid, name),
          where('userId', '==', uid)
        );
        const snap = await getDocs(q);
        collections[name] = snap.docs.map((d) => d.data() as Record<string, unknown>);
      } catch {
        collections[name] = [];
        failedCollections.push(name);
      }
    })
  );

  let connectProfile: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'connectProfiles', params.unsaidId));
    if (snap.exists()) {
      connectProfile = snap.data() as Record<string, unknown>;
    }
  } catch {
    // Non-fatal if user hasn't created a Connect profile yet or isn't verified
  }

  const bundle = sanitizeExportBundleForDownload({
    unsaidId: params.unsaidId,
    collections,
    connectProfile,
  });

  const today = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `unsaid-data-export-${today}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    totalRecords: bundle.totalRecords,
    failedCollections,
  };
}

export interface FullSelfServiceWipeResult {
  totalDeleted: number;
  connectProfileDeleted: boolean;
  failedCollections: string[];
  byCollection: Record<string, number>;
  authAccountDeleted: false;
}

/**
 * Deletes every owner-deletable Firestore document belonging to the signed-in user
 * plus their public Connect discovery card (if permitted). Does NOT delete the
 * underlying Firebase Auth login record, which requires a backend Admin SDK workflow.
 */
export async function deleteOwnFirestoreData(params: {
  userId: string;
  unsaidId: string;
}): Promise<FullSelfServiceWipeResult> {
  const uid = sanitizeId(params.userId);
  const byCollection: Record<string, number> = {};
  const failedCollections: string[] = [];
  let totalDeleted = 0;

  // First remove any connectBlockIndex entries referenced by connectBlocks
  try {
    const blocksSnap = await getDocs(
      query(
        collection(db, USER_ACCOUNTS_COL, uid, 'connectBlocks'),
        where('userId', '==', uid)
      )
    );
    if (!blocksSnap.empty) {
      const idxBatch = writeBatch(db);
      blocksSnap.docs.forEach((d) => {
        const blockedId = String((d.data() as Record<string, unknown>).blockedUnsaidId || d.id);
        idxBatch.delete(doc(db, 'connectBlockIndex', `${params.unsaidId}__${blockedId}`));
      });
      await idxBatch.commit();
    }
  } catch {
    // Non-fatal; continue deleting subcollections
  }

  for (const subcol of OWNER_DELETABLE_SUBCOLLECTIONS) {
    try {
      const snap = await getDocs(
        query(collection(db, USER_ACCOUNTS_COL, uid, subcol), where('userId', '==', uid))
      );
      if (snap.empty) {
        byCollection[subcol] = 0;
        continue;
      }
      let deletedHere = 0;
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = writeBatch(db);
        const slice = snap.docs.slice(i, i + 400);
        slice.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        deletedHere += slice.length;
      }
      byCollection[subcol] = deletedHere;
      totalDeleted += deletedHere;
    } catch {
      byCollection[subcol] = 0;
      failedCollections.push(subcol);
    }
  }

  let connectProfileDeleted = false;
  try {
    const profRef = doc(db, 'connectProfiles', params.unsaidId);
    const profSnap = await getDoc(profRef);
    if (profSnap.exists()) {
      await deleteDoc(profRef);
      connectProfileDeleted = true;
      totalDeleted += 1;
    }
  } catch {
    failedCollections.push('connectProfiles');
  }

  try {
    localStorage.removeItem('tdg_free_garden_customisation_v1');
    localStorage.removeItem('tdg_local_stories_v1');
    localStorage.removeItem('tdg_local_messages_v1');
  } catch {
    // Ignore storage errors
  }

  return {
    totalDeleted,
    connectProfileDeleted,
    failedCollections,
    byCollection,
    authAccountDeleted: false,
  };
}

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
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
import type {
  AdminAuditLogRecord,
  AgeVerificationRecord,
  AgeVerificationStatus,
  AiChatMessage,
  AiConversation,
  AiListeningMode,
  AiMemoryItem,
  AiMemorySettings,
  ListenerApplication,
  ListenerApprovalStatus,
  ListenerRoleType,
  ListenerVerificationStatus,
  ListeningCommunicationMode,
  ListeningSession,
  PublicListenerCard,
  SafetyIncidentRecord,
  SafetyIncidentStatus,
  SessionMessage,
} from '../types/listening';
import {
  canMatchParticipants,
  classifyMessageSafety,
  generateAnonymousAlias,
  type SafetyCategory,
  type SafetyLevel,
} from '../utils/listeningSafetyEngine';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || `id_${Date.now()}`;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

// =========================================================================
// 1. AGE VERIFICATION, ANONYMOUS ALIAS & BLOCK LIST
// =========================================================================

export function subscribeToAgeVerification(
  userId: string,
  onUpdate: (record: AgeVerificationRecord | null) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const docRef = doc(db, 'userAccounts', uid, 'ageVerification', 'primary');
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      onUpdate({
        docId: String(d.docId || 'primary'),
        userId: String(d.userId || uid),
        status: (d.status as AgeVerificationStatus) || 'unverified',
        birthYear: Number(d.birthYear || 0),
        confirmedPolicies: Boolean(d.confirmedPolicies),
        blockedUids: Array.isArray(d.blockedUids) ? d.blockedUids.map(String) : [],
        anonymousAlias: String(d.anonymousAlias || generateAnonymousAlias(uid)),
        aliasChangeCount: Number(d.aliasChangeCount || 0),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.GET,
        `userAccounts/${uid}/ageVerification/primary`
      );
    }
  );
}

export async function saveAgeVerification(params: {
  userId: string;
  birthYear: number;
  confirmedPolicies: boolean;
  existing?: AgeVerificationRecord | null;
}): Promise<AgeVerificationStatus> {
  const uid = sanitizeId(params.userId);
  const currentYear = new Date().getFullYear();
  const safeBirthYear = Math.max(1900, Math.min(currentYear, Math.round(params.birthYear)));
  const status: AgeVerificationStatus =
    currentYear - safeBirthYear >= 18 ? 'adult_18_plus' : 'under_18_restricted';

  const path = `userAccounts/${uid}/ageVerification/primary`;
  const docRef = doc(db, path);
  try {
    if (params.existing) {
      await updateDoc(docRef, {
        status,
        birthYear: safeBirthYear,
        confirmedPolicies: Boolean(params.confirmedPolicies),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        docId: 'primary',
        userId: uid,
        status,
        birthYear: safeBirthYear,
        confirmedPolicies: Boolean(params.confirmedPolicies),
        blockedUids: [],
        anonymousAlias: generateAnonymousAlias(uid),
        aliasChangeCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return status;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rotateAnonymousAlias(
  userId: string,
  existing: AgeVerificationRecord
): Promise<string> {
  if (existing.aliasChangeCount >= 25) {
    throw new Error('You have reached the maximum anonymous alias refreshes for safety.');
  }
  const uid = sanitizeId(userId);
  const nextAlias = generateAnonymousAlias();
  const path = `userAccounts/${uid}/ageVerification/primary`;
  try {
    await updateDoc(doc(db, path), {
      anonymousAlias: nextAlias,
      aliasChangeCount: existing.aliasChangeCount + 1,
      updatedAt: serverTimestamp(),
    });
    return nextAlias;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function blockParticipantUid(
  userId: string,
  existing: AgeVerificationRecord,
  targetUid: string
): Promise<void> {
  const uid = sanitizeId(userId);
  const cleanTarget = sanitizeId(targetUid);
  const nextBlocked = Array.from(
    new Set([...(existing.blockedUids || []), cleanTarget])
  ).slice(0, 100);
  const path = `userAccounts/${uid}/ageVerification/primary`;
  try {
    await updateDoc(doc(db, path), {
      blockedUids: nextBlocked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// 2. UNSAID AI LISTENER CONVERSATIONS & OPTIONAL USER-CONTROLLED MEMORY
// =========================================================================

export function subscribeToAiConversations(
  userId: string,
  onUpdate: (conversations: AiConversation[]) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const colPath = `userAccounts/${uid}/aiConversations`;
  const q = query(
    collection(db, colPath),
    where('userId', '==', uid),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: AiConversation[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawMessages = Array.isArray(d.messages) ? d.messages : [];
        return {
          conversationId: String(d.conversationId || docSnap.id),
          userId: String(d.userId || uid),
          title: String(d.title || 'Quiet Conversation'),
          activeMode: (d.activeMode as AiListeningMode) || 'just_listen',
          summary: String(d.summary || ''),
          messages: rawMessages.map((m: Record<string, unknown>) => ({
            id: String(m.id || makeDocId('msg')),
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || ''),
            mode: (m.mode as AiListeningMode) || 'just_listen',
            createdAtIso: String(m.createdAtIso || new Date().toISOString()),
            safetyLevel: m.safetyLevel as SafetyLevel | undefined,
            safetyGuidance: m.safetyGuidance ? String(m.safetyGuidance) : undefined,
          })),
          messageCount: Number(d.messageCount || rawMessages.length),
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export async function createAiConversation(params: {
  userId: string;
  mode: AiListeningMode;
  title?: string;
}): Promise<string> {
  const uid = sanitizeId(params.userId);
  const conversationId = makeDocId('aiconv');
  const path = `userAccounts/${uid}/aiConversations/${conversationId}`;
  try {
    await setDoc(doc(db, path), {
      conversationId,
      userId: uid,
      title: (params.title || 'New Listening Space').slice(0, 120),
      activeMode: params.mode,
      summary: '',
      messages: [],
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return conversationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAiConversation(params: {
  userId: string;
  conversationId: string;
  title: string;
  activeMode: AiListeningMode;
  summary: string;
  messages: AiChatMessage[];
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const cid = sanitizeId(params.conversationId);
  const path = `userAccounts/${uid}/aiConversations/${cid}`;
  const boundedMessages = params.messages.slice(-100).map((m) => {
    const clean: Record<string, unknown> = {
      id: m.id,
      role: m.role,
      content: m.content.slice(0, 2600),
      mode: m.mode,
      createdAtIso: m.createdAtIso,
    };
    if (m.safetyLevel) clean.safetyLevel = m.safetyLevel;
    if (m.safetyGuidance) clean.safetyGuidance = m.safetyGuidance.slice(0, 320);
    return clean;
  });

  try {
    await updateDoc(doc(db, path), {
      title: params.title.trim().slice(0, 120) || 'Quiet Conversation',
      activeMode: params.activeMode,
      summary: params.summary.trim().slice(0, 1000),
      messages: boundedMessages,
      messageCount: boundedMessages.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAiConversation(
  userId: string,
  conversationId: string
): Promise<void> {
  const uid = sanitizeId(userId);
  const cid = sanitizeId(conversationId);
  const path = `userAccounts/${uid}/aiConversations/${cid}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllAiConversations(userId: string): Promise<void> {
  const uid = sanitizeId(userId);
  const colPath = `userAccounts/${uid}/aiConversations`;
  try {
    const snap = await getDocs(
      query(collection(db, colPath), where('userId', '==', uid))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, colPath);
  }
}

export function subscribeToAiMemorySettings(
  userId: string,
  onUpdate: (settings: AiMemorySettings | null) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const docRef = doc(db, 'userAccounts', uid, 'aiMemorySettings', 'default');
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      onUpdate({
        settingId: String(d.settingId || 'default'),
        userId: String(d.userId || uid),
        memoryEnabled: Boolean(d.memoryEnabled),
        consentNoteAccepted: Boolean(d.consentNoteAccepted),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.GET,
        `userAccounts/${uid}/aiMemorySettings/default`
      );
    }
  );
}

export async function saveAiMemorySettings(params: {
  userId: string;
  memoryEnabled: boolean;
  consentNoteAccepted: boolean;
  existing?: AiMemorySettings | null;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const path = `userAccounts/${uid}/aiMemorySettings/default`;
  const docRef = doc(db, path);
  try {
    if (params.existing) {
      await updateDoc(docRef, {
        memoryEnabled: Boolean(params.memoryEnabled),
        consentNoteAccepted: Boolean(params.consentNoteAccepted),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        settingId: 'default',
        userId: uid,
        memoryEnabled: Boolean(params.memoryEnabled),
        consentNoteAccepted: Boolean(params.consentNoteAccepted),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToAiMemories(
  userId: string,
  onUpdate: (memories: AiMemoryItem[]) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const colPath = `userAccounts/${uid}/aiMemories`;
  const q = query(
    collection(db, colPath),
    where('userId', '==', uid),
    orderBy('updatedAt', 'desc')
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(
        snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            memoryId: String(d.memoryId || docSnap.id),
            userId: String(d.userId || uid),
            theme: String(d.theme || 'Reflection'),
            summary: String(d.summary || ''),
            sourceConversationId: String(d.sourceConversationId || ''),
            createdAt: toDate(d.createdAt),
            updatedAt: toDate(d.updatedAt),
          };
        })
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export async function addAiMemoryItem(params: {
  userId: string;
  theme: string;
  summary: string;
  sourceConversationId?: string;
}): Promise<string> {
  const uid = sanitizeId(params.userId);
  const memoryId = makeDocId('aimem');
  const path = `userAccounts/${uid}/aiMemories/${memoryId}`;
  try {
    await setDoc(doc(db, path), {
      memoryId,
      userId: uid,
      theme: params.theme.trim().slice(0, 80) || 'Reflection',
      summary: params.summary.trim().slice(0, 400),
      sourceConversationId: (params.sourceConversationId || '').slice(0, 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return memoryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAiMemoryItem(params: {
  userId: string;
  memoryId: string;
  theme: string;
  summary: string;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const mid = sanitizeId(params.memoryId);
  const path = `userAccounts/${uid}/aiMemories/${mid}`;
  try {
    await updateDoc(doc(db, path), {
      theme: params.theme.trim().slice(0, 80) || 'Reflection',
      summary: params.summary.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAiMemoryItem(
  userId: string,
  memoryId: string
): Promise<void> {
  const uid = sanitizeId(userId);
  const mid = sanitizeId(memoryId);
  const path = `userAccounts/${uid}/aiMemories/${mid}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllAiMemories(userId: string): Promise<void> {
  const uid = sanitizeId(userId);
  const colPath = `userAccounts/${uid}/aiMemories`;
  try {
    const snap = await getDocs(
      query(collection(db, colPath), where('userId', '==', uid))
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, colPath);
  }
}

// =========================================================================
// 3. HUMAN LISTENER APPLICATION, TRAINING, APPROVAL & PUBLIC DISCOVERY
// =========================================================================

function mapListenerApplication(
  docId: string,
  d: Record<string, unknown>
): ListenerApplication {
  return {
    userId: String(d.userId || docId),
    anonymousAlias: String(d.anonymousAlias || generateAnonymousAlias(docId)),
    backgroundCategory: String(d.backgroundCategory || 'Community Member'),
    roleType:
      d.roleType === 'verified_counsellor'
        ? 'verified_counsellor'
        : 'peer_listener',
    motivation: String(d.motivation || ''),
    shortBio: String(d.shortBio || ''),
    languages: Array.isArray(d.languages) ? d.languages.map(String) : ['English'],
    topics: Array.isArray(d.topics) ? d.topics.map(String) : [],
    supportsText: d.supportsText !== false,
    supportsAudio: Boolean(d.supportsAudio),
    verificationStatus:
      (d.verificationStatus as ListenerVerificationStatus) || 'unsubmitted',
    verificationFullName: String(d.verificationFullName || ''),
    verificationIdType: String(d.verificationIdType || ''),
    verificationNote: String(d.verificationNote || ''),
    completedModuleIds: Array.isArray(d.completedModuleIds)
      ? d.completedModuleIds.map(String)
      : [],
    assessmentScore: Number(d.assessmentScore || 0),
    assessmentPassed: Boolean(d.assessmentPassed),
    codeOfConductAccepted: Boolean(d.codeOfConductAccepted),
    approvalStatus: (d.approvalStatus as ListenerApprovalStatus) || 'draft',
    isAvailable: Boolean(d.isAvailable),
    adminReviewNote: String(d.adminReviewNote || ''),
    completedSessionsCount: Number(d.completedSessionsCount || 0),
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

export function subscribeToOwnListenerApplication(
  userId: string,
  onUpdate: (application: ListenerApplication | null) => void
): Unsubscribe {
  const uid = sanitizeId(userId);
  const path = `listenerApplications/${uid}`;
  return onSnapshot(
    doc(db, path),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapListenerApplication(snap.id, snap.data()));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveListenerApplicationDraft(params: {
  userId: string;
  existing: ListenerApplication | null;
  anonymousAlias: string;
  backgroundCategory: string;
  roleType: ListenerRoleType;
  motivation: string;
  shortBio: string;
  languages: string[];
  topics: string[];
  supportsText: boolean;
  supportsAudio: boolean;
  verificationFullName: string;
  verificationIdType: string;
  verificationNote: string;
  completedModuleIds: string[];
  assessmentScore: number;
  assessmentPassed: boolean;
  codeOfConductAccepted: boolean;
  submitForReview?: boolean;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const path = `listenerApplications/${uid}`;
  const hasVerificationSubmission =
    params.verificationFullName.trim().length >= 2 &&
    params.verificationIdType.trim().length >= 2;

  const nextVerificationStatus: ListenerVerificationStatus =
    params.existing?.verificationStatus === 'verified'
      ? 'verified'
      : hasVerificationSubmission
        ? 'pending_review'
        : 'unsubmitted';

  const canSubmitForReview =
    params.submitForReview === true &&
    params.completedModuleIds.length >= 6 &&
    params.assessmentPassed &&
    params.codeOfConductAccepted &&
    hasVerificationSubmission &&
    params.languages.length >= 1 &&
    params.topics.length >= 1;

  const nextApprovalStatus: ListenerApprovalStatus =
    params.existing?.approvalStatus === 'approved'
      ? 'approved'
      : canSubmitForReview
        ? 'pending_review'
        : 'draft';

  try {
    if (!params.existing) {
      await setDoc(doc(db, path), {
        userId: uid,
        anonymousAlias: params.anonymousAlias.trim().slice(0, 40) || generateAnonymousAlias(uid),
        backgroundCategory: params.backgroundCategory.trim().slice(0, 80) || 'Community Volunteer',
        roleType: params.roleType,
        motivation: params.motivation.trim().slice(0, 1200),
        shortBio: params.shortBio.trim().slice(0, 320),
        languages: params.languages.slice(0, 12),
        topics: params.topics.slice(0, 12),
        supportsText: Boolean(params.supportsText),
        supportsAudio: Boolean(params.supportsAudio),
        verificationStatus: nextVerificationStatus,
        verificationFullName: params.verificationFullName.trim().slice(0, 120),
        verificationIdType: params.verificationIdType.trim().slice(0, 60),
        verificationNote: params.verificationNote.trim().slice(0, 400),
        completedModuleIds: params.completedModuleIds.slice(0, 10),
        assessmentScore: Math.max(0, Math.min(100, Math.round(params.assessmentScore))),
        assessmentPassed: Boolean(params.assessmentPassed),
        codeOfConductAccepted: Boolean(params.codeOfConductAccepted),
        approvalStatus: nextApprovalStatus,
        isAvailable: false,
        adminReviewNote: '',
        completedSessionsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (params.existing.approvalStatus === 'approved') {
      await updateDoc(doc(db, path), {
        shortBio: params.shortBio.trim().slice(0, 320),
        languages: params.languages.slice(0, 12),
        topics: params.topics.slice(0, 12),
        supportsText: Boolean(params.supportsText),
        supportsAudio: Boolean(params.supportsAudio),
        updatedAt: serverTimestamp(),
      });
      // Keep PII-free public card synced
      await setDoc(doc(db, 'publicListeners', uid), {
        listenerId: uid,
        anonymousAlias: params.existing.anonymousAlias,
        roleType: params.existing.roleType,
        shortBio: params.shortBio.trim().slice(0, 320),
        languages: params.languages.length > 0 ? params.languages.slice(0, 12) : ['English'],
        topics: params.topics.length > 0 ? params.topics.slice(0, 12) : ['Overthinking & Stress'],
        supportsText: Boolean(params.supportsText),
        supportsAudio: Boolean(params.supportsAudio),
        ageGroup: 'adult_18_plus',
        isAvailable: params.existing.isAvailable,
        completedSessionsCount: params.existing.completedSessionsCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        anonymousAlias: params.anonymousAlias.trim().slice(0, 40) || params.existing.anonymousAlias,
        backgroundCategory: params.backgroundCategory.trim().slice(0, 80),
        roleType: params.roleType,
        motivation: params.motivation.trim().slice(0, 1200),
        shortBio: params.shortBio.trim().slice(0, 320),
        languages: params.languages.slice(0, 12),
        topics: params.topics.slice(0, 12),
        supportsText: Boolean(params.supportsText),
        supportsAudio: Boolean(params.supportsAudio),
        verificationStatus: nextVerificationStatus,
        verificationFullName: params.verificationFullName.trim().slice(0, 120),
        verificationIdType: params.verificationIdType.trim().slice(0, 60),
        verificationNote: params.verificationNote.trim().slice(0, 400),
        completedModuleIds: params.completedModuleIds.slice(0, 10),
        assessmentScore: Math.max(0, Math.min(100, Math.round(params.assessmentScore))),
        assessmentPassed: Boolean(params.assessmentPassed),
        codeOfConductAccepted: Boolean(params.codeOfConductAccepted),
        approvalStatus: nextApprovalStatus,
        isAvailable: false,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setListenerAvailability(
  application: ListenerApplication,
  isAvailable: boolean
): Promise<void> {
  if (application.approvalStatus !== 'approved') {
    throw new Error('Only approved listeners can accept listening sessions.');
  }
  const uid = sanitizeId(application.userId);
  try {
    await updateDoc(doc(db, 'listenerApplications', uid), {
      isAvailable: Boolean(isAvailable),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'publicListeners', uid), {
      listenerId: uid,
      anonymousAlias: application.anonymousAlias,
      roleType: application.roleType,
      shortBio: application.shortBio.slice(0, 320),
      languages:
        application.languages.length > 0 ? application.languages.slice(0, 12) : ['English'],
      topics:
        application.topics.length > 0
          ? application.topics.slice(0, 12)
          : ['Overthinking & Stress'],
      supportsText: application.supportsText,
      supportsAudio: application.supportsAudio,
      ageGroup: 'adult_18_plus',
      isAvailable: Boolean(isAvailable),
      completedSessionsCount: application.completedSessionsCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicListeners/${uid}`);
  }
}

/**
 * Open anonymous peer availability — zero application or approval required.
 * Any verified adult user can toggle themselves available to listen anonymously
 * right away, with only their anonymous alias and listening preferences visible.
 */
export async function toggleOpenPeerListenerAvailability(params: {
  userId: string;
  anonymousAlias: string;
  isAvailable: boolean;
  shortBio?: string;
  languages?: string[];
  topics?: string[];
  supportsText?: boolean;
  supportsAudio?: boolean;
  completedSessionsCount?: number;
}): Promise<void> {
  const uid = sanitizeId(params.userId);
  const path = `publicListeners/${uid}`;
  const cleanBio = (params.shortBio || '').trim().slice(0, 320);
  if (cleanBio) {
    const safety = classifyMessageSafety(cleanBio, { enforceNoContactInfo: true });
    if (safety.blockDelivery) {
      throw new Error(
        safety.guidanceMessage ||
          'Please keep your listener note warm and free of personal contact details.'
      );
    }
  }
  try {
    await setDoc(doc(db, path), {
      listenerId: uid,
      anonymousAlias: params.anonymousAlias.trim().slice(0, 40) || generateAnonymousAlias(uid),
      roleType: 'peer_listener',
      shortBio:
        cleanBio || 'Here to listen calmly, anonymously, and without judgment.',
      languages:
        params.languages && params.languages.length > 0
          ? params.languages.slice(0, 12)
          : ['English'],
      topics:
        params.topics && params.topics.length > 0
          ? params.topics.slice(0, 12)
          : ['Overthinking & Stress'],
      supportsText: params.supportsText !== false,
      supportsAudio: params.supportsAudio !== false,
      ageGroup: 'adult_18_plus',
      isAvailable: Boolean(params.isAvailable),
      completedSessionsCount: Math.max(0, Math.round(params.completedSessionsCount || 0)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToAvailablePublicListeners(
  onUpdate: (listeners: PublicListenerCard[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'publicListeners'),
    where('ageGroup', '==', 'adult_18_plus'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: PublicListenerCard[] = snap.docs
        .map((dSnap) => {
          const d = dSnap.data();
          return {
            listenerId: String(d.listenerId || dSnap.id),
            anonymousAlias: String(d.anonymousAlias || 'KindListener'),
            roleType: (d.roleType === 'verified_counsellor'
              ? 'verified_counsellor'
              : 'peer_listener') as ListenerRoleType,
            shortBio: String(d.shortBio || ''),
            languages: Array.isArray(d.languages) ? d.languages.map(String) : ['English'],
            topics: Array.isArray(d.topics) ? d.topics.map(String) : [],
            supportsText: d.supportsText !== false,
            supportsAudio: Boolean(d.supportsAudio),
            ageGroup: 'adult_18_plus' as const,
            isAvailable: Boolean(d.isAvailable),
            completedSessionsCount: Number(d.completedSessionsCount || 0),
            updatedAt: toDate(d.updatedAt),
          };
        })
        .sort((a, b) => Number(b.isAvailable) - Number(a.isAvailable));
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'publicListeners');
    }
  );
}

// =========================================================================
// 4. ANONYMOUS HUMAN LISTENING SESSIONS & REAL-TIME MESSAGES
// =========================================================================

function mapListeningSession(
  docId: string,
  d: Record<string, unknown>
): ListeningSession {
  return {
    sessionId: String(d.sessionId || docId),
    seekerUid: String(d.seekerUid || ''),
    seekerAlias: String(d.seekerAlias || 'QuietSoul'),
    listenerUid: String(d.listenerUid || ''),
    listenerAlias: String(d.listenerAlias || 'WarmListener'),
    listenerRoleType:
      d.listenerRoleType === 'verified_counsellor'
        ? 'verified_counsellor'
        : 'peer_listener',
    ageGroup: 'adult_18_plus',
    language: String(d.language || 'English'),
    topic: String(d.topic || 'General Emotional Support'),
    openingNote: typeof d.openingNote === 'string' ? d.openingNote : undefined,
    warmthCount: typeof d.warmthCount === 'number' ? d.warmthCount : 0,
    communicationMode: d.communicationMode === 'audio' ? 'audio' : 'text',
    status: (d.status as ListeningSession['status']) || 'requested',
    seekerTypingAtMs: Number(d.seekerTypingAtMs || 0),
    listenerTypingAtMs: Number(d.listenerTypingAtMs || 0),
    feedbackRating:
      typeof d.feedbackRating === 'number' ? d.feedbackRating : undefined,
    feedbackNote:
      typeof d.feedbackNote === 'string' ? d.feedbackNote : undefined,
    endedByRole: d.endedByRole as ListeningSession['endedByRole'],
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

/**
 * Post an open anonymous listening request so ANY anonymous person on Unsaid
 * can send warmth or jump in to listen immediately — zero application barrier.
 */
export async function createOpenListeningRequest(params: {
  seekerUid: string;
  seekerAlias: string;
  seekerAgeStatus: AgeVerificationStatus;
  language: string;
  topic: string;
  openingNote: string;
  communicationMode: ListeningCommunicationMode;
}): Promise<string> {
  if (params.seekerAgeStatus !== 'adult_18_plus') {
    throw new Error('Adult 18+ verification is required before joining anonymous listening spaces.');
  }

  const cleanNote = params.openingNote.trim().slice(0, 300);
  if (cleanNote) {
    const safety = classifyMessageSafety(cleanNote, { enforceNoContactInfo: true });
    if (safety.blockDelivery) {
      throw new Error(
        safety.guidanceMessage ||
          'Please remove personal contact details or unsafe content from your opening note.'
      );
    }
  }

  const sessionId = makeDocId('sess');
  const path = `listeningSessions/${sessionId}`;
  const payload: Record<string, unknown> = {
    sessionId,
    seekerUid: sanitizeId(params.seekerUid),
    seekerAlias: params.seekerAlias.trim().slice(0, 40) || generateAnonymousAlias(),
    listenerUid: 'open_pool',
    listenerAlias: 'Waiting for Listener',
    listenerRoleType: 'peer_listener',
    ageGroup: 'adult_18_plus',
    language: params.language.slice(0, 40) || 'English',
    topic: params.topic.slice(0, 80) || 'General Emotional Support',
    warmthCount: 0,
    communicationMode: params.communicationMode,
    status: 'open',
    seekerTypingAtMs: 0,
    listenerTypingAtMs: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanNote) {
    payload.openingNote = cleanNote;
  }

  try {
    await setDoc(doc(db, path), payload);
    return sessionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Subscribe to open anonymous listening requests waiting for any peer listener.
 */
export function subscribeToOpenListeningRequests(
  onUpdate: (sessions: ListeningSession[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'listeningSessions'),
    where('status', '==', 'open'),
    where('listenerUid', '==', 'open_pool'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapListeningSession(d.id, d.data()))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'listeningSessions');
    }
  );
}

/**
 * Any anonymous person can join an open listening request in 1 tap — no application needed.
 */
export async function joinOpenListeningRequest(params: {
  sessionId: string;
  listenerUid: string;
  listenerAlias: string;
}): Promise<void> {
  const sid = sanitizeId(params.sessionId);
  const path = `listeningSessions/${sid}`;
  try {
    await updateDoc(doc(db, path), {
      listenerUid: sanitizeId(params.listenerUid),
      listenerAlias: params.listenerAlias.trim().slice(0, 40) || generateAnonymousAlias(),
      listenerRoleType: 'peer_listener',
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Send gentle anonymous warmth (+1) to an open request or active listening room.
 */
export async function sendWarmthToListeningSession(
  sessionId: string
): Promise<void> {
  const sid = sanitizeId(sessionId);
  const path = `listeningSessions/${sid}`;
  try {
    await updateDoc(doc(db, path), {
      warmthCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createListeningSessionRequest(params: {
  seekerUid: string;
  seekerAlias: string;
  seekerAgeStatus: AgeVerificationStatus;
  blockedUids: string[];
  listener: PublicListenerCard;
  language: string;
  topic: string;
  openingNote?: string;
  communicationMode: ListeningCommunicationMode;
}): Promise<string> {
  const matchCheck = canMatchParticipants({
    seekerUid: params.seekerUid,
    seekerAgeGroup: params.seekerAgeStatus,
    listenerUid: params.listener.listenerId,
    listenerAgeGroup: params.listener.ageGroup,
    listenerApproved: true,
    listenerAvailable: params.listener.isAvailable,
    blockedUids: params.blockedUids,
  });

  if (!matchCheck.allowed) {
    throw new Error(matchCheck.reason || 'Unable to match with this listener right now.');
  }

  const cleanNote = (params.openingNote || '').trim().slice(0, 300);
  if (cleanNote) {
    const safety = classifyMessageSafety(cleanNote, { enforceNoContactInfo: true });
    if (safety.blockDelivery) {
      throw new Error(
        safety.guidanceMessage ||
          'Please keep your note free of personal contact details.'
      );
    }
  }

  const sessionId = makeDocId('sess');
  const path = `listeningSessions/${sessionId}`;
  const payload: Record<string, unknown> = {
    sessionId,
    seekerUid: sanitizeId(params.seekerUid),
    seekerAlias: params.seekerAlias.trim().slice(0, 40) || generateAnonymousAlias(),
    listenerUid: sanitizeId(params.listener.listenerId),
    listenerAlias: params.listener.anonymousAlias.slice(0, 40),
    listenerRoleType: params.listener.roleType,
    ageGroup: 'adult_18_plus',
    language: params.language.slice(0, 40) || 'English',
    topic: params.topic.slice(0, 80) || 'General Emotional Support',
    warmthCount: 0,
    communicationMode: params.communicationMode,
    status: 'requested',
    seekerTypingAtMs: 0,
    listenerTypingAtMs: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanNote) {
    payload.openingNote = cleanNote;
  }

  try {
    await setDoc(doc(db, path), payload);
    return sessionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToSeekerSessions(
  seekerUid: string,
  onUpdate: (sessions: ListeningSession[]) => void
): Unsubscribe {
  const uid = sanitizeId(seekerUid);
  const q = query(
    collection(db, 'listeningSessions'),
    where('seekerUid', '==', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapListeningSession(d.id, d.data()))
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'listeningSessions');
    }
  );
}

export function subscribeToListenerSessions(
  listenerUid: string,
  onUpdate: (sessions: ListeningSession[]) => void
): Unsubscribe {
  const uid = sanitizeId(listenerUid);
  const q = query(
    collection(db, 'listeningSessions'),
    where('listenerUid', '==', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapListeningSession(d.id, d.data()))
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'listeningSessions');
    }
  );
}

export async function respondToSessionRequest(
  sessionId: string,
  accept: boolean
): Promise<void> {
  const sid = sanitizeId(sessionId);
  const path = `listeningSessions/${sid}`;
  try {
    await updateDoc(doc(db, path), {
      status: accept ? 'active' : 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function endListeningSession(
  sessionId: string,
  endedByRole: 'seeker' | 'listener' | 'safety',
  markBlocked = false
): Promise<void> {
  const sid = sanitizeId(sessionId);
  const path = `listeningSessions/${sid}`;
  try {
    await updateDoc(doc(db, path), {
      status: markBlocked ? 'blocked' : 'ended',
      endedByRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitSessionFeedback(params: {
  sessionId: string;
  rating: number;
  note: string;
}): Promise<void> {
  const sid = sanitizeId(params.sessionId);
  const path = `listeningSessions/${sid}`;
  try {
    await updateDoc(doc(db, path), {
      feedbackRating: Math.max(1, Math.min(5, Math.round(params.rating))),
      feedbackNote: params.note.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSessionTypingHeartbeat(
  sessionId: string,
  role: 'seeker' | 'listener'
): Promise<void> {
  const sid = sanitizeId(sessionId);
  try {
    await updateDoc(doc(db, 'listeningSessions', sid), {
      ...(role === 'seeker'
        ? { seekerTypingAtMs: Date.now() }
        : { listenerTypingAtMs: Date.now() }),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal typing indicator error
  }
}

export function subscribeToSessionMessages(
  sessionId: string,
  onUpdate: (messages: SessionMessage[]) => void
): Unsubscribe {
  const sid = sanitizeId(sessionId);
  const colPath = `listeningSessions/${sid}/messages`;
  const q = query(collection(db, colPath), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(
        snap.docs.map((dSnap) => {
          const d = dSnap.data();
          return {
            messageId: String(d.messageId || dSnap.id),
            sessionId: String(d.sessionId || sid),
            senderUid: String(d.senderUid || ''),
            senderRole: d.senderRole === 'listener' ? 'listener' : 'seeker',
            senderAlias: String(d.senderAlias || 'Participant'),
            messageType:
              d.messageType === 'voice'
                ? 'voice'
                : d.messageType === 'warmth'
                  ? 'warmth'
                  : 'text',
            content: String(d.content || ''),
            audioDataUrl:
              typeof d.audioDataUrl === 'string' ? d.audioDataUrl : undefined,
            audioDurationSeconds:
              typeof d.audioDurationSeconds === 'number'
                ? d.audioDurationSeconds
                : undefined,
            safetyLevel: (d.safetyLevel as SafetyLevel) || 'level_1_ordinary',
            createdAt: toDate(d.createdAt),
          };
        })
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export async function sendSessionMessage(params: {
  sessionId: string;
  senderUid: string;
  senderRole: 'seeker' | 'listener';
  senderAlias: string;
  messageType: 'text' | 'voice' | 'warmth';
  content: string;
  audioDataUrl?: string;
  audioDurationSeconds?: number;
}): Promise<{ safetyLevel: SafetyLevel; guidanceMessage: string }> {
  const cleanText = params.content.trim().slice(0, 2000);

  // Strict real-time safety + contact-info enforcement before writing to Firestore
  const safety = classifyMessageSafety(cleanText, {
    enforceNoContactInfo: true,
  });

  if (safety.blockDelivery) {
    throw new Error(
      safety.guidanceMessage ||
        'This message was blocked by Unsaid safety protections.'
    );
  }

  if (params.messageType === 'voice' && params.audioDataUrl) {
    if (params.audioDataUrl.length > 440000) {
      throw new Error(
        'Voice note is slightly too long. Please keep each voice message under 30 seconds.'
      );
    }
  }

  const sid = sanitizeId(params.sessionId);
  const messageId = makeDocId('smsg');
  const path = `listeningSessions/${sid}/messages/${messageId}`;
  const payload: Record<string, unknown> = {
    messageId,
    sessionId: sid,
    senderUid: sanitizeId(params.senderUid),
    senderRole: params.senderRole,
    senderAlias: params.senderAlias.slice(0, 40),
    messageType: params.messageType,
    content:
      cleanText ||
      (params.messageType === 'voice'
        ? 'Shared a voice message'
        : params.messageType === 'warmth'
          ? 'Sent a wave of quiet warmth'
          : ''),
    safetyLevel: safety.level,
    createdAt: serverTimestamp(),
  };

  if (params.messageType === 'voice' && params.audioDataUrl) {
    payload.audioDataUrl = params.audioDataUrl;
    payload.audioDurationSeconds = Math.max(
      1,
      Math.min(180, Math.round(params.audioDurationSeconds || 1))
    );
  }

  try {
    await setDoc(doc(db, path), payload);
    return {
      safetyLevel: safety.level,
      guidanceMessage: safety.guidanceMessage,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// =========================================================================
// 5. SAFETY INCIDENTS & ADMIN GOVERNANCE + IMMUTABLE AUDIT LOGS
// =========================================================================

export async function submitSafetyIncident(params: {
  reporterUid: string;
  reporterAlias: string;
  targetType: SafetyIncidentRecord['targetType'];
  targetId: string;
  category: SafetyCategory;
  severity: SafetyLevel;
  description: string;
}): Promise<string> {
  const incidentId = makeDocId('inc');
  const path = `safetyIncidents/${incidentId}`;
  try {
    await setDoc(doc(db, path), {
      incidentId,
      reporterUid: sanitizeId(params.reporterUid),
      reporterAlias: params.reporterAlias.slice(0, 60) || 'Anonymous',
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 80),
      category: params.category,
      severity: params.severity,
      description: params.description.trim().slice(0, 1000) || 'Safety concern reported',
      status: 'open',
      adminResolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return incidentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function writeAdminAuditLog(params: {
  adminUid: string;
  adminEmail: string;
  action: AdminAuditLogRecord['action'];
  targetId: string;
  summary: string;
}): Promise<void> {
  const logId = makeDocId('audit');
  const path = `adminAuditLogs/${logId}`;
  try {
    await setDoc(doc(db, path), {
      logId,
      adminUid: sanitizeId(params.adminUid),
      adminEmail: params.adminEmail.slice(0, 160),
      action: params.action,
      targetId: params.targetId.slice(0, 80),
      summary: params.summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface AdminListeningSnapshot {
  applications: ListenerApplication[];
  sessions: ListeningSession[];
  incidents: SafetyIncidentRecord[];
  auditLogs: AdminAuditLogRecord[];
}

export async function fetchAdminListeningSnapshot(): Promise<AdminListeningSnapshot> {
  const [appsSnap, sessionsSnap, incidentsSnap, logsSnap] = await Promise.all([
    getDocs(collection(db, 'listenerApplications')),
    getDocs(collection(db, 'listeningSessions')),
    getDocs(collection(db, 'safetyIncidents')),
    getDocs(collection(db, 'adminAuditLogs')),
  ]);

  const applications = appsSnap.docs
    .map((d) => mapListenerApplication(d.id, d.data()))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const sessions = sessionsSnap.docs
    .map((d) => mapListeningSession(d.id, d.data()))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const incidents: SafetyIncidentRecord[] = incidentsSnap.docs
    .map((dSnap) => {
      const d = dSnap.data();
      return {
        incidentId: String(d.incidentId || dSnap.id),
        reporterUid: String(d.reporterUid || ''),
        reporterAlias: String(d.reporterAlias || 'Anonymous'),
        targetType: (d.targetType as SafetyIncidentRecord['targetType']) || 'human_session',
        targetId: String(d.targetId || ''),
        category: (d.category as SafetyCategory) || 'safe',
        severity: (d.severity as SafetyLevel) || 'level_2_distress',
        description: String(d.description || ''),
        status: (d.status as SafetyIncidentStatus) || 'open',
        adminResolutionNote: String(d.adminResolutionNote || ''),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      };
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const auditLogs: AdminAuditLogRecord[] = logsSnap.docs
    .map((dSnap) => {
      const d = dSnap.data();
      return {
        logId: String(d.logId || dSnap.id),
        adminUid: String(d.adminUid || ''),
        adminEmail: String(d.adminEmail || ''),
        action: d.action as AdminAuditLogRecord['action'],
        targetId: String(d.targetId || ''),
        summary: String(d.summary || ''),
        createdAt: toDate(d.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return { applications, sessions, incidents, auditLogs };
}

export async function adminDecideListenerApplication(params: {
  adminUid: string;
  adminEmail: string;
  application: ListenerApplication;
  decision: 'approved' | 'rejected' | 'suspended';
  verificationStatus: ListenerVerificationStatus;
  roleType?: ListenerRoleType;
  adminReviewNote: string;
}): Promise<void> {
  const uid = sanitizeId(params.application.userId);
  const nextRoleType = params.roleType || params.application.roleType;
  const shouldPublish = params.decision === 'approved';

  await updateDoc(doc(db, 'listenerApplications', uid), {
    roleType: nextRoleType,
    verificationStatus: params.verificationStatus,
    approvalStatus: params.decision,
    isAvailable: shouldPublish ? params.application.isAvailable : false,
    adminReviewNote: params.adminReviewNote.trim().slice(0, 400),
    updatedAt: serverTimestamp(),
  });

  if (shouldPublish) {
    await setDoc(doc(db, 'publicListeners', uid), {
      listenerId: uid,
      anonymousAlias: params.application.anonymousAlias,
      roleType: nextRoleType,
      shortBio: params.application.shortBio.slice(0, 320),
      languages:
        params.application.languages.length > 0
          ? params.application.languages.slice(0, 12)
          : ['English'],
      topics:
        params.application.topics.length > 0
          ? params.application.topics.slice(0, 12)
          : ['Overthinking & Stress'],
      supportsText: params.application.supportsText,
      supportsAudio: params.application.supportsAudio,
      ageGroup: 'adult_18_plus',
      isAvailable: params.application.isAvailable,
      completedSessionsCount: params.application.completedSessionsCount,
      updatedAt: serverTimestamp(),
    });
  } else {
    try {
      await deleteDoc(doc(db, 'publicListeners', uid));
    } catch {
      // Ignore if not previously published
    }
  }

  const actionMap: Record<
    'approved' | 'rejected' | 'suspended',
    AdminAuditLogRecord['action']
  > = {
    approved: 'approve_listener',
    rejected: 'reject_listener',
    suspended: 'suspend_listener',
  };

  await writeAdminAuditLog({
    adminUid: params.adminUid,
    adminEmail: params.adminEmail,
    action: actionMap[params.decision],
    targetId: uid,
    summary: `Set listener ${params.application.anonymousAlias} to ${params.decision} (verification: ${params.verificationStatus}). ${params.adminReviewNote}`.trim(),
  });
}

export async function adminUpdateSafetyIncident(params: {
  adminUid: string;
  adminEmail: string;
  incidentId: string;
  status: SafetyIncidentStatus;
  severity: SafetyLevel;
  adminResolutionNote: string;
}): Promise<void> {
  const id = sanitizeId(params.incidentId);
  await updateDoc(doc(db, 'safetyIncidents', id), {
    status: params.status,
    severity: params.severity,
    adminResolutionNote: params.adminResolutionNote.trim().slice(0, 500),
    updatedAt: serverTimestamp(),
  });

  await writeAdminAuditLog({
    adminUid: params.adminUid,
    adminEmail: params.adminEmail,
    action: 'update_safety_incident',
    targetId: id,
    summary: `Updated safety incident ${id} to ${params.status} (${params.severity}).`,
  });
}

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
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
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { moderatePublicContent } from '../utils/contentModeration';
import { deriveUnsaidIdPreview } from '../utils/expressCategories';
import {
  CONNECT_INTERESTS,
  CONNECT_TOPICS,
  getCanonicalPairId,
  type ConnectBlock,
  type ConnectFriendship,
  type ConnectInterestId,
  type ConnectMessage,
  type ConnectProfile,
  type ConnectReportReason,
  type ConnectTopicId,
} from '../types/connect';

const CONNECT_PROFILES_COL = 'connectProfiles';
const CONNECT_FRIENDSHIPS_COL = 'connectFriendships';
const CONNECT_BLOCK_INDEX_COL = 'connectBlockIndex';
const CONNECT_REPORTS_COL = 'connectReports';
const USER_ACCOUNTS_COL = 'userAccounts';

const VALID_INTERESTS = new Set<string>(CONNECT_INTERESTS.map((i) => i.id));
const VALID_TOPICS = new Set<string>(CONNECT_TOPICS.map((t) => t.id));

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return new Date();
}

function generateId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

function requireVerifiedConnectUser(): { uid: string; unsaidId: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use Connect.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before connecting with others.');
  }
  return { uid: user.uid, unsaidId: deriveUnsaidIdPreview(user.uid) };
}

function mapConnectProfile(
  id: string,
  raw: Record<string, unknown>
): ConnectProfile {
  const rawInterests = Array.isArray(raw.interests) ? raw.interests : [];
  const rawTopics = Array.isArray(raw.topics) ? raw.topics : [];
  return {
    unsaidId: typeof raw.unsaidId === 'string' ? raw.unsaidId : id,
    displayName: typeof raw.displayName === 'string' ? raw.displayName : 'Quiet Member',
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    introPrompt: typeof raw.introPrompt === 'string' ? raw.introPrompt : '',
    interests: rawInterests
      .filter((i): i is ConnectInterestId => typeof i === 'string' && VALID_INTERESTS.has(i))
      .slice(0, 8),
    topics: rawTopics
      .filter((t): t is ConnectTopicId => typeof t === 'string' && VALID_TOPICS.has(t))
      .slice(0, 6),
    discoverable: raw.discoverable === true,
    friendRequestPolicy: raw.friendRequestPolicy === 'nobody' ? 'nobody' : 'everyone',
    moderationStatus:
      raw.moderationStatus === 'flagged' || raw.moderationStatus === 'removed'
        ? raw.moderationStatus
        : 'approved',
    expressPostCount:
      typeof raw.expressPostCount === 'number' ? raw.expressPostCount : 0,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
}

function mapConnectFriendship(
  id: string,
  raw: Record<string, unknown>
): ConnectFriendship {
  const memberA = typeof raw.memberA === 'string' ? raw.memberA : '';
  const memberB = typeof raw.memberB === 'string' ? raw.memberB : '';
  const status =
    raw.status === 'accepted' || raw.status === 'rejected'
      ? raw.status
      : 'pending';
  return {
    pairId: typeof raw.pairId === 'string' ? raw.pairId : id,
    memberA,
    memberB,
    participantIds: [memberA, memberB],
    requesterUnsaidId:
      typeof raw.requesterUnsaidId === 'string' ? raw.requesterUnsaidId : '',
    recipientUnsaidId:
      typeof raw.recipientUnsaidId === 'string' ? raw.recipientUnsaidId : '',
    memberAAccepted: raw.memberAAccepted === true,
    memberBAccepted: raw.memberBAccepted === true,
    status,
    introNote: typeof raw.introNote === 'string' ? raw.introNote : '',
    lastMessagePreview:
      typeof raw.lastMessagePreview === 'string' ? raw.lastMessagePreview : '',
    lastMessageAtMs:
      typeof raw.lastMessageAtMs === 'number' ? raw.lastMessageAtMs : 0,
    lastMessageSenderUnsaidId:
      typeof raw.lastMessageSenderUnsaidId === 'string'
        ? raw.lastMessageSenderUnsaidId
        : '',
    memberALastReadAtMs:
      typeof raw.memberALastReadAtMs === 'number' ? raw.memberALastReadAtMs : 0,
    memberBLastReadAtMs:
      typeof raw.memberBLastReadAtMs === 'number' ? raw.memberBLastReadAtMs : 0,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
}

function mapConnectMessage(
  id: string,
  pairId: string,
  raw: Record<string, unknown>
): ConnectMessage {
  return {
    messageId: typeof raw.messageId === 'string' ? raw.messageId : id,
    pairId: typeof raw.pairId === 'string' ? raw.pairId : pairId,
    senderUnsaidId:
      typeof raw.senderUnsaidId === 'string' ? raw.senderUnsaidId : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    createdAt: toDate(raw.createdAt),
  };
}

export async function fetchMyConnectProfile(): Promise<ConnectProfile | null> {
  const { unsaidId } = requireVerifiedConnectUser();
  const ref = doc(db, CONNECT_PROFILES_COL, unsaidId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return mapConnectProfile(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${CONNECT_PROFILES_COL}/${unsaidId}`);
    return null;
  }
}

export async function fetchDiscoverableConnectProfiles(
  myUnsaidId: string
): Promise<ConnectProfile[]> {
  const col = collection(db, CONNECT_PROFILES_COL);
  try {
    const q = query(
      col,
      where('discoverable', '==', true),
      where('moderationStatus', '==', 'approved'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapConnectProfile(d.id, d.data() as Record<string, unknown>))
      .filter((p) => p.unsaidId !== myUnsaidId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, CONNECT_PROFILES_COL);
    throw err;
  }
}

export async function fetchConnectProfileByUnsaidId(
  unsaidId: string
): Promise<ConnectProfile | null> {
  const ref = doc(db, CONNECT_PROFILES_COL, unsaidId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return mapConnectProfile(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function saveConnectProfile(params: {
  displayName: string;
  bio: string;
  introPrompt: string;
  interests: ConnectInterestId[];
  topics: ConnectTopicId[];
  discoverable: boolean;
  friendRequestPolicy?: 'everyone' | 'nobody';
  expressPostCount: number;
}): Promise<ConnectProfile> {
  const { uid, unsaidId } = requireVerifiedConnectUser();
  const displayName = params.displayName.trim().slice(0, 32);
  const bio = params.bio.trim().slice(0, 280);
  const introPrompt = params.introPrompt.trim().slice(0, 220);
  const interests = params.interests.filter((i) => VALID_INTERESTS.has(i)).slice(0, 8);
  const topics = params.topics.filter((t) => VALID_TOPICS.has(t)).slice(0, 6);
  const expressPostCount = Math.max(0, Math.min(100000, Math.floor(params.expressPostCount)));
  const policy: 'everyone' | 'nobody' =
    params.friendRequestPolicy === 'nobody' ? 'nobody' : 'everyone';

  if (!displayName) {
    throw new Error('Please choose a short anonymous display name.');
  }

  const combinedText = [bio, introPrompt].filter(Boolean).join('\n\n') || displayName;
  const mod = await moderatePublicContent({
    text: combinedText,
    contentType: 'connect_profile',
    displayName,
  });
  if (!mod.allowed) {
    throw new Error(
      mod.reason ||
        'Your Connect profile could not be saved because it may include personal details, dating solicitation, or restricted language.'
    );
  }

  const identityRef = doc(db, USER_ACCOUNTS_COL, uid, 'connectIdentity', 'primary');
  const claimRef = doc(db, 'unsaidIdClaims', unsaidId);
  const profileRef = doc(db, CONNECT_PROFILES_COL, unsaidId);

  const [identitySnap, profileSnap] = await Promise.all([
    getDoc(identityRef).catch(() => null),
    getDoc(profileRef).catch(() => null),
  ]);

  const effectivePolicy: 'everyone' | 'nobody' =
    params.friendRequestPolicy !== undefined
      ? policy
      : profileSnap?.exists() &&
        (profileSnap.data() as Record<string, unknown>).friendRequestPolicy === 'nobody'
      ? 'nobody'
      : 'everyone';

  const batch = writeBatch(db);
  if (!identitySnap || !identitySnap.exists()) {
    batch.set(claimRef, {
      unsaidId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(identityRef, {
      unsaidId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (profileSnap && profileSnap.exists()) {
    batch.update(profileRef, {
      displayName,
      bio,
      introPrompt,
      interests,
      topics,
      discoverable: params.discoverable,
      friendRequestPolicy: effectivePolicy,
      expressPostCount,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(profileRef, {
      unsaidId,
      displayName,
      bio,
      introPrompt,
      interests,
      topics,
      discoverable: params.discoverable,
      friendRequestPolicy: effectivePolicy,
      moderationStatus: 'approved',
      expressPostCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${CONNECT_PROFILES_COL}/${unsaidId}`);
    throw err;
  }

  const now = new Date();
  return {
    unsaidId,
    displayName,
    bio,
    introPrompt,
    interests,
    topics,
    discoverable: params.discoverable,
    friendRequestPolicy: effectivePolicy,
    moderationStatus: 'approved',
    expressPostCount,
    createdAt: profileSnap?.exists()
      ? toDate((profileSnap.data() as Record<string, unknown>).createdAt)
      : now,
    updatedAt: now,
  };
}

export function subscribeToConnectFriendships(
  myUnsaidId: string,
  onUpdate: (items: ConnectFriendship[]) => void,
  onError?: (err: Error) => void
): () => void {
  const col = collection(db, CONNECT_FRIENDSHIPS_COL);
  const q = query(
    col,
    where('participantIds', 'array-contains', myUnsaidId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapConnectFriendship(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          const aTime = a.lastMessageAtMs || a.updatedAt.getTime();
          const bTime = b.lastMessageAtMs || b.updatedAt.getTime();
          return bTime - aTime;
        });
      onUpdate(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, CONNECT_FRIENDSHIPS_COL);
      onError?.(err);
    }
  );
}

export async function sendFriendRequest(params: {
  recipientUnsaidId: string;
  introNote?: string;
}): Promise<void> {
  const { unsaidId: myUnsaidId } = requireVerifiedConnectUser();
  const recipientUnsaidId = params.recipientUnsaidId.trim().toUpperCase();
  if (recipientUnsaidId === myUnsaidId) {
    throw new Error('You cannot send a friend request to yourself.');
  }

  const introNote = (params.introNote || '').trim().slice(0, 240);
  if (introNote) {
    const mod = await moderatePublicContent({
      text: introNote,
      contentType: 'connect_message',
    });
    if (!mod.allowed) {
      throw new Error(
        mod.reason ||
          'Your intro note could not be sent because it may include personal details, dating solicitation, or restricted language.'
      );
    }
  }

  const { pairId, memberA, memberB } = getCanonicalPairId(
    myUnsaidId,
    recipientUnsaidId
  );
  const ref = doc(db, CONNECT_FRIENDSHIPS_COL, pairId);

  try {
    await setDoc(ref, {
      pairId,
      memberA,
      memberB,
      participantIds: [memberA, memberB],
      requesterUnsaidId: myUnsaidId,
      recipientUnsaidId,
      memberAAccepted: myUnsaidId === memberA,
      memberBAccepted: myUnsaidId === memberB,
      status: 'pending',
      introNote,
      lastMessagePreview: '',
      lastMessageAtMs: 0,
      lastMessageSenderUnsaidId: '',
      memberALastReadAtMs: 0,
      memberBLastReadAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      throw new Error(
        'This request could not be sent. This member may have paused friend requests, a request may already exist, you may need to create your Connect profile first, or communication is blocked.'
      );
    }
    handleFirestoreError(err, OperationType.CREATE, `${CONNECT_FRIENDSHIPS_COL}/${pairId}`);
    throw err;
  }
}

export async function acceptFriendRequest(pairId: string): Promise<void> {
  requireVerifiedConnectUser();
  const ref = doc(db, CONNECT_FRIENDSHIPS_COL, pairId);
  try {
    await updateDoc(ref, {
      status: 'accepted',
      memberAAccepted: true,
      memberBAccepted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${CONNECT_FRIENDSHIPS_COL}/${pairId}`);
    throw err;
  }
}

export async function rejectFriendRequest(pairId: string): Promise<void> {
  requireVerifiedConnectUser();
  const ref = doc(db, CONNECT_FRIENDSHIPS_COL, pairId);
  try {
    await updateDoc(ref, {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${CONNECT_FRIENDSHIPS_COL}/${pairId}`);
    throw err;
  }
}

export async function cancelOrRemoveFriendship(pairId: string): Promise<void> {
  requireVerifiedConnectUser();
  const ref = doc(db, CONNECT_FRIENDSHIPS_COL, pairId);
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${CONNECT_FRIENDSHIPS_COL}/${pairId}`);
    throw err;
  }
}

export function subscribeToConnectMessages(
  pairId: string,
  onUpdate: (messages: ConnectMessage[]) => void,
  onError?: (err: Error) => void
): () => void {
  const col = collection(db, CONNECT_FRIENDSHIPS_COL, pairId, 'messages');
  const q = query(col, orderBy('createdAt', 'asc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(
        snap.docs.map((d) =>
          mapConnectMessage(d.id, pairId, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => {
      handleFirestoreError(
        err,
        OperationType.LIST,
        `${CONNECT_FRIENDSHIPS_COL}/${pairId}/messages`
      );
      onError?.(err);
    }
  );
}

export async function sendConnectMessage(params: {
  friendship: ConnectFriendship;
  content: string;
}): Promise<{ crisisDetected: boolean }> {
  const { unsaidId: myUnsaidId } = requireVerifiedConnectUser();
  if (params.friendship.status !== 'accepted') {
    throw new Error('Private messaging is only available between mutually accepted friends.');
  }
  const cleanContent = params.content.trim().slice(0, 1200);
  if (!cleanContent) {
    throw new Error('Please write a message before sending.');
  }

  const mod = await moderatePublicContent({
    text: cleanContent,
    contentType: 'connect_message',
  });
  if (!mod.allowed) {
    const err = new Error(
      mod.reason ||
        'Your message could not be sent because it may contain personal info, dating solicitation, or hurtful wording.'
    ) as Error & { crisisDetected?: boolean };
    err.crisisDetected = mod.crisisDetected === true;
    throw err;
  }

  const messageId = generateId('cmsg');
  const nowMs = Date.now();
  const preview = cleanContent.replace(/\s+/g, ' ').slice(0, 116);
  const friendshipRef = doc(db, CONNECT_FRIENDSHIPS_COL, params.friendship.pairId);
  const messageRef = doc(
    db,
    CONNECT_FRIENDSHIPS_COL,
    params.friendship.pairId,
    'messages',
    messageId
  );

  const isMemberA = params.friendship.memberA === myUnsaidId;
  const batch = writeBatch(db);
  batch.set(messageRef, {
    messageId,
    pairId: params.friendship.pairId,
    senderUnsaidId: myUnsaidId,
    content: cleanContent,
    createdAt: serverTimestamp(),
  });
  batch.update(friendshipRef, {
    lastMessagePreview: preview,
    lastMessageAtMs: nowMs,
    lastMessageSenderUnsaidId: myUnsaidId,
    memberALastReadAtMs: isMemberA ? nowMs : params.friendship.memberALastReadAtMs,
    memberBLastReadAtMs: isMemberA ? params.friendship.memberBLastReadAtMs : nowMs,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      throw new Error(
        'Message could not be delivered. Messaging is restricted to mutually accepted, unblocked friends.'
      );
    }
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `${CONNECT_FRIENDSHIPS_COL}/${params.friendship.pairId}/messages/${messageId}`
    );
    throw err;
  }

  return { crisisDetected: mod.crisisDetected === true };
}

export async function deleteOwnConnectMessage(params: {
  pairId: string;
  messageId: string;
}): Promise<void> {
  requireVerifiedConnectUser();
  const ref = doc(
    db,
    CONNECT_FRIENDSHIPS_COL,
    params.pairId,
    'messages',
    params.messageId
  );
  try {
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `${CONNECT_FRIENDSHIPS_COL}/${params.pairId}/messages/${params.messageId}`
    );
    throw err;
  }
}

export async function markConnectConversationRead(
  friendship: ConnectFriendship
): Promise<void> {
  const { unsaidId: myUnsaidId } = requireVerifiedConnectUser();
  if (friendship.status !== 'accepted') return;
  const nowMs = Date.now();
  const ref = doc(db, CONNECT_FRIENDSHIPS_COL, friendship.pairId);
  const isMemberA = friendship.memberA === myUnsaidId;
  try {
    await updateDoc(ref, {
      ...(isMemberA
        ? { memberALastReadAtMs: nowMs }
        : { memberBLastReadAtMs: nowMs }),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking read-cursor sync
  }
}

export function subscribeToConnectBlocks(
  userId: string,
  onUpdate: (blocks: ConnectBlock[]) => void,
  onError?: (err: Error) => void
): () => void {
  const col = collection(db, USER_ACCOUNTS_COL, userId, 'connectBlocks');
  const q = query(col, where('userId', '==', userId), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(
        snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            blockedUnsaidId:
              typeof raw.blockedUnsaidId === 'string' ? raw.blockedUnsaidId : d.id,
            userId: typeof raw.userId === 'string' ? raw.userId : userId,
            reason: typeof raw.reason === 'string' ? raw.reason : '',
            createdAt: toDate(raw.createdAt),
          };
        })
      );
    },
    (err) => {
      handleFirestoreError(
        err,
        OperationType.LIST,
        `${USER_ACCOUNTS_COL}/${userId}/connectBlocks`
      );
      onError?.(err);
    }
  );
}

export async function blockConnectUser(
  blockedUnsaidId: string,
  reason = ''
): Promise<void> {
  const { uid, unsaidId: myUnsaidId } = requireVerifiedConnectUser();
  if (blockedUnsaidId === myUnsaidId) {
    throw new Error('You cannot block yourself.');
  }
  const identityRef = doc(db, USER_ACCOUNTS_COL, uid, 'connectIdentity', 'primary');
  const identitySnap = await getDoc(identityRef).catch(() => null);

  const blockRef = doc(db, USER_ACCOUNTS_COL, uid, 'connectBlocks', blockedUnsaidId);
  const indexRef = doc(
    db,
    CONNECT_BLOCK_INDEX_COL,
    `${myUnsaidId}__${blockedUnsaidId}`
  );

  const batch = writeBatch(db);
  if (!identitySnap || !identitySnap.exists()) {
    const claimRef = doc(db, 'unsaidIdClaims', myUnsaidId);
    batch.set(claimRef, {
      unsaidId: myUnsaidId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(identityRef, {
      unsaidId: myUnsaidId,
      userId: uid,
      createdAt: serverTimestamp(),
    });
  }
  batch.set(blockRef, {
    blockedUnsaidId,
    userId: uid,
    reason: reason.trim().slice(0, 120),
    createdAt: serverTimestamp(),
  });
  batch.set(indexRef, {
    blockerUnsaidId: myUnsaidId,
    blockedUnsaidId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `${USER_ACCOUNTS_COL}/${uid}/connectBlocks/${blockedUnsaidId}`
    );
    throw err;
  }
}

export async function unblockConnectUser(blockedUnsaidId: string): Promise<void> {
  const { uid, unsaidId: myUnsaidId } = requireVerifiedConnectUser();
  const blockRef = doc(db, USER_ACCOUNTS_COL, uid, 'connectBlocks', blockedUnsaidId);
  const indexRef = doc(
    db,
    CONNECT_BLOCK_INDEX_COL,
    `${myUnsaidId}__${blockedUnsaidId}`
  );

  const batch = writeBatch(db);
  batch.delete(blockRef);
  batch.delete(indexRef);

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `${USER_ACCOUNTS_COL}/${uid}/connectBlocks/${blockedUnsaidId}`
    );
    throw err;
  }
}

export async function reportConnectContent(params: {
  targetType: 'profile' | 'request' | 'message';
  targetId: string;
  pairId?: string;
  targetUnsaidId: string;
  reason: ConnectReportReason;
  details?: string;
}): Promise<void> {
  const { uid } = requireVerifiedConnectUser();
  const reportId = generateId('crpt');
  const ref = doc(db, CONNECT_REPORTS_COL, reportId);
  try {
    await setDoc(ref, {
      reportId,
      reporterUid: uid,
      targetType: params.targetType,
      targetId: params.targetId,
      pairId: params.pairId || '',
      targetUnsaidId: params.targetUnsaidId,
      reason: params.reason,
      details: (params.details || '').trim().slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${CONNECT_REPORTS_COL}/${reportId}`);
    throw err;
  }
}

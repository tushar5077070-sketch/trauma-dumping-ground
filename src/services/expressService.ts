import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { moderatePublicContent } from '../utils/contentModeration';
import { deriveUnsaidIdPreview } from '../utils/expressCategories';
import type {
  ExpressBlock,
  ExpressPost,
  ExpressPostCategory,
  ExpressPostReceipt,
  ExpressReply,
  ExpressReplyReceipt,
  ExpressReportReason,
  ExpressSupportPreference,
} from '../types/express';

export const EXPRESS_PAGE_SIZE = 10;
const EXPRESS_POSTS_COL = 'expressPosts';
const EXPRESS_REPORTS_COL = 'expressReports';
const USER_ACCOUNTS_COL = 'userAccounts';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

function generateId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

function requireVerifiedCurrentUser(): { uid: string; unsaidId: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to post, reply, report, or block in Express.');
  }
  if (!user.emailVerified) {
    throw new Error(
      'Please verify your email address before sharing or interacting in Express.'
    );
  }
  return { uid: user.uid, unsaidId: deriveUnsaidIdPreview(user.uid) };
}

function mapExpressPost(id: string, raw: Record<string, unknown>): ExpressPost {
  const category = (raw.category as ExpressPostCategory) || 'just_sharing';
  const supportPreference =
    (raw.supportPreference as ExpressSupportPreference) || 'listen_only';
  return {
    postId: typeof raw.postId === 'string' ? raw.postId : id,
    authorUnsaidId:
      typeof raw.authorUnsaidId === 'string' ? raw.authorUnsaidId : 'UNS-ANON-0000',
    authorDisplayName:
      typeof raw.authorDisplayName === 'string' ? raw.authorDisplayName : '',
    category,
    supportPreference,
    content: typeof raw.content === 'string' ? raw.content : '',
    contentWarning:
      typeof raw.contentWarning === 'string' ? raw.contentWarning : '',
    replyCount: typeof raw.replyCount === 'number' ? raw.replyCount : 0,
    moderationStatus:
      raw.moderationStatus === 'flagged' || raw.moderationStatus === 'removed'
        ? raw.moderationStatus
        : 'approved',
    isEdited: raw.isEdited === true,
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
}

function mapExpressReply(
  id: string,
  postId: string,
  raw: Record<string, unknown>
): ExpressReply {
  return {
    replyId: typeof raw.replyId === 'string' ? raw.replyId : id,
    postId: typeof raw.postId === 'string' ? raw.postId : postId,
    authorUnsaidId:
      typeof raw.authorUnsaidId === 'string' ? raw.authorUnsaidId : 'UNS-ANON-0000',
    authorDisplayName:
      typeof raw.authorDisplayName === 'string' ? raw.authorDisplayName : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    moderationStatus:
      raw.moderationStatus === 'flagged' || raw.moderationStatus === 'removed'
        ? raw.moderationStatus
        : 'approved',
    createdAt: toDate(raw.createdAt),
    updatedAt: toDate(raw.updatedAt),
  };
}

function sanitizeDisplayName(name?: string): string {
  return (name || '').trim().slice(0, 32);
}

function sanitizeWarning(warning?: string): string {
  return (warning || '').trim().slice(0, 120);
}

function buildPreview(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.slice(0, 156) || 'Shared in Express';
}

export interface ExpressPostsPageResult {
  posts: ExpressPost[];
  lastCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  usedClientCategoryFallback: boolean;
}

/**
 * Fetches a newest-first paginated slice of approved v3 Express posts.
 * Always filters by moderationStatus == 'approved' to satisfy Firestore list rules.
 * Gracefully handles missing composite indexes for category-filtered pagination
 * by falling back to a bounded approved-only newest-first scan.
 */
export async function fetchExpressPostsPage(options: {
  category?: ExpressPostCategory | 'all';
  cursor?: QueryDocumentSnapshot | null;
  pageSize?: number;
}): Promise<ExpressPostsPageResult> {
  const pageSize = Math.min(Math.max(options.pageSize ?? EXPRESS_PAGE_SIZE, 1), 30);
  const category = options.category ?? 'all';
  const postsCol = collection(db, EXPRESS_POSTS_COL);

  const runQuery = async (includeCategoryFilter: boolean) => {
    const constraints = [
      where('moderationStatus', '==', 'approved'),
      ...(includeCategoryFilter && category !== 'all'
        ? [where('category', '==', category)]
        : []),
      orderBy('createdAt', 'desc'),
      orderBy(documentId(), 'desc'),
      ...(options.cursor ? [startAfter(options.cursor)] : []),
      limit(includeCategoryFilter ? pageSize + 1 : 50),
    ];
    return getDocs(query(postsCol, ...constraints));
  };

  try {
    const snap = await runQuery(category !== 'all');
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;
    return {
      posts: slice.map((d) => mapExpressPost(d.id, d.data() as Record<string, unknown>)),
      lastCursor: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore,
      usedClientCategoryFallback: false,
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (category !== 'all' && code === 'failed-precondition') {
      try {
        const snap = await runQuery(false);
        const filtered = snap.docs
          .map((d) => mapExpressPost(d.id, d.data() as Record<string, unknown>))
          .filter((p) => p.category === category);
        return {
          posts: filtered,
          lastCursor: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
          hasMore: false,
          usedClientCategoryFallback: true,
        };
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, EXPRESS_POSTS_COL);
        throw fallbackErr;
      }
    }
    if (code === 'failed-precondition') {
      // Fallback without secondary documentId() tie-breaker if index is still building
      try {
        const simpleConstraints = [
          where('moderationStatus', '==', 'approved'),
          orderBy('createdAt', 'desc'),
          ...(options.cursor ? [startAfter(options.cursor)] : []),
          limit(pageSize + 1),
        ];
        const snap = await getDocs(query(postsCol, ...simpleConstraints));
        const docs = snap.docs;
        const hasMore = docs.length > pageSize;
        const slice = hasMore ? docs.slice(0, pageSize) : docs;
        const mapped = slice.map((d) =>
          mapExpressPost(d.id, d.data() as Record<string, unknown>)
        );
        return {
          posts:
            category === 'all'
              ? mapped
              : mapped.filter((p) => p.category === category),
          lastCursor: slice.length > 0 ? slice[slice.length - 1] : null,
          hasMore,
          usedClientCategoryFallback: category !== 'all',
        };
      } catch (simpleErr) {
        handleFirestoreError(simpleErr, OperationType.LIST, EXPRESS_POSTS_COL);
        throw simpleErr;
      }
    }
    handleFirestoreError(err, OperationType.LIST, EXPRESS_POSTS_COL);
    throw err;
  }
}

export function subscribeToOwnExpressPostReceipts(
  userId: string,
  onUpdate: (receipts: ExpressPostReceipt[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colRef = collection(db, USER_ACCOUNTS_COL, userId, 'expressPostReceipts');
  const q = query(colRef, where('userId', '==', userId), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items: ExpressPostReceipt[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          postId: typeof raw.postId === 'string' ? raw.postId : d.id,
          userId: typeof raw.userId === 'string' ? raw.userId : userId,
          category: (raw.category as ExpressPostCategory) || 'just_sharing',
          preview: typeof raw.preview === 'string' ? raw.preview : '',
          createdAt: toDate(raw.createdAt),
        };
      });
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `${USER_ACCOUNTS_COL}/${userId}/expressPostReceipts`);
      onError?.(err);
    }
  );
}

export function subscribeToOwnExpressReplyReceipts(
  userId: string,
  onUpdate: (receipts: ExpressReplyReceipt[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colRef = collection(db, USER_ACCOUNTS_COL, userId, 'expressReplyReceipts');
  const q = query(colRef, where('userId', '==', userId), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items: ExpressReplyReceipt[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          replyId: typeof raw.replyId === 'string' ? raw.replyId : d.id,
          postId: typeof raw.postId === 'string' ? raw.postId : '',
          userId: typeof raw.userId === 'string' ? raw.userId : userId,
          preview: typeof raw.preview === 'string' ? raw.preview : '',
          createdAt: toDate(raw.createdAt),
        };
      });
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `${USER_ACCOUNTS_COL}/${userId}/expressReplyReceipts`);
      onError?.(err);
    }
  );
}

export function subscribeToExpressBlocks(
  userId: string,
  onUpdate: (blocks: ExpressBlock[]) => void,
  onError?: (error: Error) => void
): () => void {
  const colRef = collection(db, USER_ACCOUNTS_COL, userId, 'expressBlocks');
  const q = query(colRef, where('userId', '==', userId), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: ExpressBlock[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          blockedAuthorId:
            typeof raw.blockedAuthorId === 'string' ? raw.blockedAuthorId : d.id,
          userId: typeof raw.userId === 'string' ? raw.userId : userId,
          reason: typeof raw.reason === 'string' ? raw.reason : '',
          createdAt: toDate(raw.createdAt),
        };
      });
      onUpdate(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `${USER_ACCOUNTS_COL}/${userId}/expressBlocks`);
      onError?.(err);
    }
  );
}

export async function createExpressPost(params: {
  content: string;
  category: ExpressPostCategory;
  supportPreference: ExpressSupportPreference;
  contentWarning?: string;
  authorDisplayName?: string;
}): Promise<{ post: ExpressPost; crisisDetected: boolean }> {
  const { uid, unsaidId } = requireVerifiedCurrentUser();
  const cleanContent = params.content.trim();
  if (cleanContent.length < 5) {
    throw new Error('Please write at least 5 characters before publishing.');
  }
  if (cleanContent.length > 2000) {
    throw new Error('Posts can be up to 2,000 characters long.');
  }
  const cleanWarning = sanitizeWarning(params.contentWarning);
  const cleanAlias = sanitizeDisplayName(params.authorDisplayName);

  const moderation = await moderatePublicContent({
    text: cleanContent,
    contentType: 'story',
    contentWarning: cleanWarning,
    displayName: cleanAlias,
  });

  if (!moderation.allowed) {
    const err = new Error(
      moderation.reason ||
        'Your post could not be published because it triggered a safety guideline check.'
    ) as Error & { crisisDetected?: boolean };
    err.crisisDetected = moderation.crisisDetected === true;
    throw err;
  }

  const postId = generateId('exp');
  const postRef = doc(db, EXPRESS_POSTS_COL, postId);
  const receiptRef = doc(db, USER_ACCOUNTS_COL, uid, 'expressPostReceipts', postId);

  const batch = writeBatch(db);
  batch.set(postRef, {
    postId,
    authorUnsaidId: unsaidId,
    authorDisplayName: cleanAlias,
    category: params.category,
    supportPreference: params.supportPreference,
    content: cleanContent,
    contentWarning: cleanWarning,
    replyCount: 0,
    moderationStatus: 'approved',
    isEdited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(receiptRef, {
    postId,
    userId: uid,
    category: params.category,
    preview: buildPreview(cleanContent),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${EXPRESS_POSTS_COL}/${postId}`);
    throw err;
  }

  const now = new Date();
  return {
    post: {
      postId,
      authorUnsaidId: unsaidId,
      authorDisplayName: cleanAlias,
      category: params.category,
      supportPreference: params.supportPreference,
      content: cleanContent,
      contentWarning: cleanWarning,
      replyCount: 0,
      moderationStatus: 'approved',
      isEdited: false,
      createdAt: now,
      updatedAt: now,
    },
    crisisDetected: moderation.crisisDetected === true,
  };
}

export async function updateExpressPost(params: {
  postId: string;
  content: string;
  category: ExpressPostCategory;
  supportPreference: ExpressSupportPreference;
  contentWarning?: string;
  authorDisplayName?: string;
}): Promise<{ updated: Partial<ExpressPost>; crisisDetected: boolean }> {
  requireVerifiedCurrentUser();
  const cleanContent = params.content.trim();
  if (cleanContent.length < 5) {
    throw new Error('Please write at least 5 characters before saving.');
  }
  if (cleanContent.length > 2000) {
    throw new Error('Posts can be up to 2,000 characters long.');
  }
  const cleanWarning = sanitizeWarning(params.contentWarning);
  const cleanAlias = sanitizeDisplayName(params.authorDisplayName);

  const moderation = await moderatePublicContent({
    text: cleanContent,
    contentType: 'story',
    contentWarning: cleanWarning,
    displayName: cleanAlias,
  });

  if (!moderation.allowed) {
    const err = new Error(
      moderation.reason ||
        'Your edited post could not be saved because it triggered a safety guideline check.'
    ) as Error & { crisisDetected?: boolean };
    err.crisisDetected = moderation.crisisDetected === true;
    throw err;
  }

  const postRef = doc(db, EXPRESS_POSTS_COL, params.postId);
  try {
    await setDoc(
      postRef,
      {
        content: cleanContent,
        category: params.category,
        supportPreference: params.supportPreference,
        contentWarning: cleanWarning,
        authorDisplayName: cleanAlias,
        isEdited: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${EXPRESS_POSTS_COL}/${params.postId}`);
    throw err;
  }

  return {
    updated: {
      content: cleanContent,
      category: params.category,
      supportPreference: params.supportPreference,
      contentWarning: cleanWarning,
      authorDisplayName: cleanAlias,
      isEdited: true,
      updatedAt: new Date(),
    },
    crisisDetected: moderation.crisisDetected === true,
  };
}

/**
 * Deletes an Express post owned by the current user (or admin).
 * Deletes nested replies FIRST while the author receipt still exists,
 * then deletes the post document, and finally removes the ownership receipt.
 */
export async function deleteExpressPost(postId: string): Promise<void> {
  const { uid } = requireVerifiedCurrentUser();

  try {
    const repliesSnap = await getDocs(
      query(collection(db, EXPRESS_POSTS_COL, postId, 'replies'), limit(150))
    );
    if (!repliesSnap.empty) {
      const replyBatch = writeBatch(db);
      repliesSnap.docs.forEach((d) => replyBatch.delete(d.ref));
      await replyBatch.commit();
    }
  } catch {
    // Best-effort cleanup; proceed to delete parent post if permitted
  }

  const postRef = doc(db, EXPRESS_POSTS_COL, postId);
  try {
    await deleteDoc(postRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${EXPRESS_POSTS_COL}/${postId}`);
    throw err;
  }

  try {
    await deleteDoc(doc(db, USER_ACCOUNTS_COL, uid, 'expressPostReceipts', postId));
  } catch {
    // Receipt cleanup is best-effort after parent deletion succeeds
  }
}

export function subscribeToExpressReplies(
  postId: string,
  onUpdate: (replies: ExpressReply[]) => void,
  onError?: (error: Error) => void
): () => void {
  const repliesCol = collection(db, EXPRESS_POSTS_COL, postId, 'replies');
  const q = query(
    repliesCol,
    where('moderationStatus', '==', 'approved'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  let fallbackUnsub: (() => void) | null = null;
  let cancelled = false;
  const primaryUnsub = onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapExpressReply(d.id, postId, d.data() as Record<string, unknown>)
      );
      onUpdate(list);
    },
    (err) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'failed-precondition' && !cancelled) {
        const fallbackQ = query(
          repliesCol,
          where('moderationStatus', '==', 'approved'),
          limit(100)
        );
        fallbackUnsub = onSnapshot(
          fallbackQ,
          (snap) => {
            const list = snap.docs
              .map((d) =>
                mapExpressReply(d.id, postId, d.data() as Record<string, unknown>)
              )
              .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
            onUpdate(list);
          },
          (fallbackErr) => {
            handleFirestoreError(
              fallbackErr,
              OperationType.LIST,
              `${EXPRESS_POSTS_COL}/${postId}/replies`
            );
            onError?.(fallbackErr);
          }
        );
        return;
      }
      handleFirestoreError(
        err,
        OperationType.LIST,
        `${EXPRESS_POSTS_COL}/${postId}/replies`
      );
      onError?.(err);
    }
  );
  return () => {
    cancelled = true;
    primaryUnsub();
    if (fallbackUnsub) {
      fallbackUnsub();
    }
  };
}

export async function createExpressReply(params: {
  postId: string;
  postExcerpt: string;
  content: string;
  authorDisplayName?: string;
}): Promise<{ reply: ExpressReply; crisisDetected: boolean }> {
  const { uid, unsaidId } = requireVerifiedCurrentUser();
  const cleanContent = params.content.trim();
  if (cleanContent.length < 2) {
    throw new Error('Please write a gentle reply before sending.');
  }
  if (cleanContent.length > 800) {
    throw new Error('Replies can be up to 800 characters long.');
  }
  const cleanAlias = sanitizeDisplayName(params.authorDisplayName);

  const moderation = await moderatePublicContent({
    text: cleanContent,
    contentType: 'supportive_message',
    storyContext: params.postExcerpt.slice(0, 260),
    displayName: cleanAlias,
  });

  if (!moderation.allowed) {
    const err = new Error(
      moderation.reason ||
        'Your reply could not be sent because it triggered a safety guideline check.'
    ) as Error & { crisisDetected?: boolean };
    err.crisisDetected = moderation.crisisDetected === true;
    throw err;
  }

  const replyId = generateId('rep');
  const postRef = doc(db, EXPRESS_POSTS_COL, params.postId);
  const replyRef = doc(db, EXPRESS_POSTS_COL, params.postId, 'replies', replyId);
  const receiptRef = doc(db, USER_ACCOUNTS_COL, uid, 'expressReplyReceipts', replyId);

  const batch = writeBatch(db);
  batch.set(replyRef, {
    replyId,
    postId: params.postId,
    authorUnsaidId: unsaidId,
    authorDisplayName: cleanAlias,
    content: cleanContent,
    moderationStatus: 'approved',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(postRef, {
    replyCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  batch.set(receiptRef, {
    replyId,
    postId: params.postId,
    userId: uid,
    preview: buildPreview(cleanContent),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `${EXPRESS_POSTS_COL}/${params.postId}/replies/${replyId}`
    );
    throw err;
  }

  const now = new Date();
  return {
    reply: {
      replyId,
      postId: params.postId,
      authorUnsaidId: unsaidId,
      authorDisplayName: cleanAlias,
      content: cleanContent,
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    },
    crisisDetected: moderation.crisisDetected === true,
  };
}

export async function deleteExpressReply(params: {
  postId: string;
  replyId: string;
  isOwnReply: boolean;
}): Promise<void> {
  const { uid } = requireVerifiedCurrentUser();
  const postRef = doc(db, EXPRESS_POSTS_COL, params.postId);
  const replyRef = doc(db, EXPRESS_POSTS_COL, params.postId, 'replies', params.replyId);

  let shouldDecrement = false;
  try {
    const postSnap = await getDoc(postRef);
    const currentCount = postSnap.exists()
      ? Number((postSnap.data() as Record<string, unknown>).replyCount ?? 0)
      : 0;
    shouldDecrement = currentCount > 0;
  } catch {
    shouldDecrement = false;
  }

  const batch = writeBatch(db);
  batch.delete(replyRef);
  if (shouldDecrement) {
    batch.update(postRef, {
      replyCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  }
  if (params.isOwnReply) {
    batch.delete(doc(db, USER_ACCOUNTS_COL, uid, 'expressReplyReceipts', params.replyId));
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `${EXPRESS_POSTS_COL}/${params.postId}/replies/${params.replyId}`
    );
    throw err;
  }
}

export async function reportExpressContent(params: {
  targetType: 'post' | 'reply';
  targetId: string;
  postId: string;
  targetUnsaidId: string;
  reason: ExpressReportReason;
  details?: string;
}): Promise<void> {
  const { uid } = requireVerifiedCurrentUser();
  const reportId = generateId('erpt');
  const reportRef = doc(db, EXPRESS_REPORTS_COL, reportId);
  try {
    await setDoc(reportRef, {
      reportId,
      reporterUid: uid,
      targetType: params.targetType,
      targetId: params.targetId,
      postId: params.postId,
      targetUnsaidId: params.targetUnsaidId.slice(0, 13),
      reason: params.reason,
      details: (params.details || '').trim().slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${EXPRESS_REPORTS_COL}/${reportId}`);
    throw err;
  }
}

export async function blockExpressAuthor(
  blockedAuthorId: string,
  reason = ''
): Promise<void> {
  const { uid, unsaidId } = requireVerifiedCurrentUser();
  if (blockedAuthorId === unsaidId) {
    throw new Error('You cannot block your own Unsaid ID.');
  }
  const blockRef = doc(db, USER_ACCOUNTS_COL, uid, 'expressBlocks', blockedAuthorId);
  try {
    await setDoc(blockRef, {
      blockedAuthorId,
      userId: uid,
      reason: reason.trim().slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `${USER_ACCOUNTS_COL}/${uid}/expressBlocks/${blockedAuthorId}`
    );
    throw err;
  }
}

export async function unblockExpressAuthor(blockedAuthorId: string): Promise<void> {
  const { uid } = requireVerifiedCurrentUser();
  const blockRef = doc(db, USER_ACCOUNTS_COL, uid, 'expressBlocks', blockedAuthorId);
  try {
    await deleteDoc(blockRef);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `${USER_ACCOUNTS_COL}/${uid}/expressBlocks/${blockedAuthorId}`
    );
    throw err;
  }
}

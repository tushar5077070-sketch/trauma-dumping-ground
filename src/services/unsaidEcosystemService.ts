import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CheckInMood,
  DailyCheckIn,
  EmotionalIntentionId,
  GrowthItem,
  GrowthItemKind,
  UserEmotionalPreferences,
} from '../types/garden';
import { getTodayIsoDate } from './secretGardenService';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || `id_${Date.now()}`;
}

function toDate(val: unknown): Date {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  if (typeof val === 'string' || typeof val === 'number') {
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

const VALID_INTENTIONS: EmotionalIntentionId[] = [
  'listen',
  'express',
  'understand',
  'confidence',
  'connect',
  'growth',
];

// =========================================================================
// 1. EMOTIONAL PREFERENCES & ONBOARDING PERSONALISATION
// =========================================================================

export function subscribeToEmotionalPreferences(
  userId: string,
  onUpdate: (prefs: UserEmotionalPreferences | null, loaded: boolean) => void,
  onError?: (err: Error) => void
): () => void {
  const uid = sanitizeId(userId);
  const path = `userAccounts/${uid}/emotionalPreferences/default`;
  return onSnapshot(
    doc(db, 'userAccounts', uid, 'emotionalPreferences', 'default'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null, true);
        return;
      }
      const d = snap.data();
      const rawIntentions = Array.isArray(d.intentions) ? d.intentions : [];
      const intentions = rawIntentions.filter((item): item is EmotionalIntentionId =>
        VALID_INTENTIONS.includes(item as EmotionalIntentionId)
      );
      const rawHidden = Array.isArray(d.hiddenStoryIds) ? d.hiddenStoryIds : [];
      const hiddenStoryIds = rawHidden
        .map((id) => String(id))
        .filter((id) => id.length > 0)
        .slice(0, 100);

      onUpdate(
        {
          prefId: String(d.prefId || 'default'),
          userId: String(d.userId || uid),
          intentions,
          anonymousAlias: String(d.anonymousAlias || ''),
          onboardingCompleted: Boolean(d.onboardingCompleted),
          hiddenStoryIds,
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        },
        true
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        onUpdate(null, true);
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

export async function saveEmotionalPreferences(
  userId: string,
  input: {
    intentions?: EmotionalIntentionId[];
    anonymousAlias?: string;
    onboardingCompleted?: boolean;
    hiddenStoryIds?: string[];
  }
): Promise<void> {
  const uid = sanitizeId(userId);
  const path = `userAccounts/${uid}/emotionalPreferences/default`;
  const docRef = doc(db, 'userAccounts', uid, 'emotionalPreferences', 'default');

  try {
    const snap = await getDoc(docRef);
    const existing = snap.exists() ? snap.data() : null;

    const nextIntentions = (
      input.intentions ??
      (Array.isArray(existing?.intentions) ? existing.intentions : [])
    )
      .filter((item): item is EmotionalIntentionId =>
        VALID_INTENTIONS.includes(item as EmotionalIntentionId)
      )
      .slice(0, 6);

    const nextAlias = (
      input.anonymousAlias !== undefined
        ? input.anonymousAlias
        : String(existing?.anonymousAlias || '')
    )
      .trim()
      .slice(0, 32);

    const nextOnboardingCompleted =
      input.onboardingCompleted !== undefined
        ? Boolean(input.onboardingCompleted)
        : Boolean(existing?.onboardingCompleted);

    const nextHidden = (
      input.hiddenStoryIds ??
      (Array.isArray(existing?.hiddenStoryIds) ? existing.hiddenStoryIds : [])
    )
      .map((id) => sanitizeId(String(id)))
      .slice(0, 100);

    if (!snap.exists()) {
      await setDoc(docRef, {
        prefId: 'default',
        userId: uid,
        intentions: nextIntentions,
        anonymousAlias: nextAlias,
        onboardingCompleted: nextOnboardingCompleted,
        hiddenStoryIds: nextHidden,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        intentions: nextIntentions,
        anonymousAlias: nextAlias,
        onboardingCompleted: nextOnboardingCompleted,
        hiddenStoryIds: nextHidden,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// 2. OPTIONAL DAILY EMOTIONAL CHECK-INS
// =========================================================================

export function subscribeToDailyCheckIns(
  userId: string,
  onUpdate: (items: DailyCheckIn[]) => void,
  onError?: (err: Error) => void
): () => void {
  const uid = sanitizeId(userId);
  const path = `userAccounts/${uid}/dailyCheckIns`;
  const q = query(
    collection(db, path),
    where('userId', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: DailyCheckIn[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          checkInId: String(d.checkInId || docSnap.id),
          userId: String(d.userId || uid),
          dateKey: String(d.dateKey || ''),
          mood: (d.mood as CheckInMood) || 'Calm',
          note: String(d.note || ''),
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        });
      });
      list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

export async function saveTodayCheckIn(
  userId: string,
  mood: CheckInMood,
  note: string
): Promise<string> {
  const uid = sanitizeId(userId);
  const dateKey = getTodayIsoDate();
  const checkInId = `checkin_${dateKey.replace(/-/g, '_')}`;
  const path = `userAccounts/${uid}/dailyCheckIns/${checkInId}`;
  const docRef = doc(db, 'userAccounts', uid, 'dailyCheckIns', checkInId);
  const cleanNote = note.trim().slice(0, 400);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        checkInId,
        userId: uid,
        dateKey,
        mood,
        note: cleanNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        mood,
        note: cleanNote,
        updatedAt: serverTimestamp(),
      });
    }
    return checkInId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// 3. PERSONAL GROWTH GOALS, GENTLE HABITS & MILESTONES
// =========================================================================

export function subscribeToGrowthItems(
  userId: string,
  onUpdate: (items: GrowthItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  const uid = sanitizeId(userId);
  const path = `userAccounts/${uid}/growthItems`;
  const q = query(
    collection(db, path),
    where('userId', '==', uid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: GrowthItem[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          itemId: String(d.itemId || docSnap.id),
          userId: String(d.userId || uid),
          kind: (d.kind as GrowthItemKind) || 'goal',
          title: String(d.title || ''),
          reflection: String(d.reflection || ''),
          completedCount: Number(d.completedCount ?? 0),
          isCompleted: Boolean(d.isCompleted),
          lastPracticedDate: String(d.lastPracticedDate || ''),
          createdAt: toDate(d.createdAt),
          updatedAt: toDate(d.updatedAt),
        });
      });
      list.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

export async function createGrowthItem(
  userId: string,
  input: {
    kind: GrowthItemKind;
    title: string;
    reflection?: string;
  }
): Promise<string> {
  const uid = sanitizeId(userId);
  const itemId = `grow_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `userAccounts/${uid}/growthItems/${itemId}`;
  const cleanTitle = input.title.trim().slice(0, 140);
  if (!cleanTitle) {
    throw new Error('Please write a short title for your growth intention.');
  }

  try {
    await setDoc(doc(db, 'userAccounts', uid, 'growthItems', itemId), {
      itemId,
      userId: uid,
      kind: input.kind,
      title: cleanTitle,
      reflection: (input.reflection || '').trim().slice(0, 600),
      completedCount: input.kind === 'milestone' ? 1 : 0,
      isCompleted: input.kind === 'milestone',
      lastPracticedDate: input.kind === 'milestone' ? getTodayIsoDate() : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function logGrowthPractice(
  userId: string,
  item: GrowthItem
): Promise<void> {
  const uid = sanitizeId(userId);
  const cleanId = sanitizeId(item.itemId);
  const path = `userAccounts/${uid}/growthItems/${cleanId}`;
  const today = getTodayIsoDate();

  try {
    if (item.kind === 'habit') {
      await updateDoc(doc(db, 'userAccounts', uid, 'growthItems', cleanId), {
        completedCount: Math.min(10000, item.completedCount + 1),
        lastPracticedDate: today,
        updatedAt: serverTimestamp(),
      });
    } else {
      const nextDone = !item.isCompleted;
      await updateDoc(doc(db, 'userAccounts', uid, 'growthItems', cleanId), {
        isCompleted: nextDone,
        completedCount: nextDone ? Math.max(1, item.completedCount + 1) : item.completedCount,
        lastPracticedDate: nextDone ? today : item.lastPracticedDate,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGrowthItem(
  userId: string,
  itemId: string
): Promise<void> {
  const uid = sanitizeId(userId);
  const cleanId = sanitizeId(itemId);
  const path = `userAccounts/${uid}/growthItems/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'userAccounts', uid, 'growthItems', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

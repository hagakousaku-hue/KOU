import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  NOTIFICATION_LIMITS,
  type NotificationFormInput,
  type NotificationItem,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';

const NOTIFICATIONS_COLLECTION = 'notifications';

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeNotificationLink(raw: string): string {
  const clean = clampString(raw, NOTIFICATION_LIMITS.linkUrlMax);
  if (!clean) return '';
  if (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('/')
  ) {
    return clean;
  }
  return '';
}

export function sanitizeNotificationPayload(input: NotificationFormInput) {
  return {
    title: clampString(input.title, NOTIFICATION_LIMITS.titleMax) || 'お知らせ',
    body: clampString(input.body, NOTIFICATION_LIMITS.bodyMax),
    linkUrl: sanitizeNotificationLink(input.linkUrl),
    isActive: Boolean(input.isActive),
  };
}

function mapDocToNotification(id: string, data: DocumentData): NotificationItem {
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined;
  const updatedAtMs =
    data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined;
  return {
    id,
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    linkUrl: sanitizeNotificationLink(String(data.linkUrl ?? '')),
    isActive: Boolean(data.isActive),
    authorId: String(data.authorId ?? ''),
    createdAtMs,
    updatedAtMs,
  };
}

function sortNotificationsDesc(items: NotificationItem[]): NotificationItem[] {
  return [...items].sort((a, b) => {
    const aTime = a.createdAtMs ?? a.updatedAtMs ?? 0;
    const bTime = b.createdAtMs ?? b.updatedAtMs ?? 0;
    return bTime - aTime;
  });
}

export async function fetchActiveNotifications(): Promise<NotificationItem[]> {
  try {
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('isActive', '==', true),
      limit(30),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocToNotification(d.id, d.data()));
    return sortNotificationsDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, NOTIFICATIONS_COLLECTION);
  }
}

export async function fetchAllNotificationsAdmin(): Promise<NotificationItem[]> {
  try {
    const q = query(collection(db, NOTIFICATIONS_COLLECTION), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocToNotification(d.id, d.data()));
    return sortNotificationsDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, NOTIFICATIONS_COLLECTION);
  }
}

export async function createNotification(
  input: NotificationFormInput,
  authorId: string,
): Promise<NotificationItem> {
  const sanitized = sanitizeNotificationPayload(input);
  const id = `notice-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      ...sanitized,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, NOTIFICATIONS_COLLECTION, id));
    if (snap.exists()) {
      return mapDocToNotification(snap.id, snap.data());
    }
    return {
      id,
      ...sanitized,
      authorId,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNotification(
  id: string,
  input: NotificationFormInput,
): Promise<void> {
  const sanitized = sanitizeNotificationPayload(input);
  const path = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleNotificationActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  const path = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNotification(id: string): Promise<void> {
  const path = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, NOTIFICATIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

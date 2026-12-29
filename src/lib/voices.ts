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
  VOICE_LIMITS,
  type VoiceFormInput,
  type VoiceItem,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';

const VOICES_COLLECTION = 'voices';

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeHttpUrl(raw: string, max: number): string {
  const clean = clampString(raw, max);
  if (!clean) return '';
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return '';
}

function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: string[] = [];
  for (const tag of raw) {
    if (typeof tag !== 'string') continue;
    const trimmed = clampString(tag, VOICE_LIMITS.tagMaxLength);
    if (!trimmed) continue;
    if (!cleaned.includes(trimmed)) {
      cleaned.push(trimmed);
    }
    if (cleaned.length >= VOICE_LIMITS.tagsMaxCount) break;
  }
  return cleaned;
}

export function sanitizeVoicePayload(input: VoiceFormInput) {
  return {
    name: clampString(input.name, VOICE_LIMITS.nameMax),
    role: clampString(input.role, VOICE_LIMITS.roleMax),
    subText: clampString(input.subText, VOICE_LIMITS.subTextMax),
    comment: clampString(input.comment, VOICE_LIMITS.commentMax),
    avatarImage: clampString(input.avatarImage, VOICE_LIMITS.avatarImageMax),
    socialUrl: sanitizeHttpUrl(input.socialUrl, VOICE_LIMITS.socialUrlMax),
    tags: sanitizeTags(input.tags),
    isActive: Boolean(input.isActive),
  };
}

function mapDocToVoice(id: string, data: DocumentData): VoiceItem {
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined;
  const updatedAtMs =
    data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined;
  return {
    id,
    name: String(data.name ?? ''),
    role: String(data.role ?? ''),
    subText: String(data.subText ?? ''),
    comment: String(data.comment ?? ''),
    avatarImage: String(data.avatarImage ?? ''),
    socialUrl: sanitizeHttpUrl(String(data.socialUrl ?? ''), VOICE_LIMITS.socialUrlMax),
    tags: sanitizeTags(data.tags),
    isActive: Boolean(data.isActive),
    authorId: String(data.authorId ?? ''),
    createdAtMs,
    updatedAtMs,
  };
}

function sortVoicesDesc(items: VoiceItem[]): VoiceItem[] {
  return [...items].sort((a, b) => {
    const aTime = a.createdAtMs ?? a.updatedAtMs ?? 0;
    const bTime = b.createdAtMs ?? b.updatedAtMs ?? 0;
    return bTime - aTime;
  });
}

export async function fetchActiveVoices(): Promise<VoiceItem[]> {
  try {
    const q = query(
      collection(db, VOICES_COLLECTION),
      where('isActive', '==', true),
      limit(40),
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocToVoice(d.id, d.data()));
    return sortVoicesDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, VOICES_COLLECTION);
  }
}

export async function fetchAllVoicesAdmin(): Promise<VoiceItem[]> {
  try {
    const q = query(collection(db, VOICES_COLLECTION), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocToVoice(d.id, d.data()));
    return sortVoicesDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, VOICES_COLLECTION);
  }
}

export async function createVoice(
  input: VoiceFormInput,
  authorId: string,
): Promise<VoiceItem> {
  const sanitized = sanitizeVoicePayload(input);
  const id = `voice-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `${VOICES_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, VOICES_COLLECTION, id), {
      ...sanitized,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, VOICES_COLLECTION, id));
    if (snap.exists()) {
      return mapDocToVoice(snap.id, snap.data());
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

export async function updateVoice(
  id: string,
  input: VoiceFormInput,
): Promise<void> {
  const sanitized = sanitizeVoicePayload(input);
  const path = `${VOICES_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, VOICES_COLLECTION, id), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleVoiceActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  const path = `${VOICES_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, VOICES_COLLECTION, id), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVoice(id: string): Promise<void> {
  const path = `${VOICES_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, VOICES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

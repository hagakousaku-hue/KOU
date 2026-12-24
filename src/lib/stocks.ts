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
  type DocumentData,
} from 'firebase/firestore';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_STOCK_LIMITS,
  type ArticleCategory,
  type ArticleStock,
  type ArticleStockFormInput,
  type ArticleStockStatus,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';

const ARTICLE_STOCKS_COLLECTION = 'article_stocks';
const VALID_STATUSES: ArticleStockStatus[] = ['idea', 'writing', 'ready'];

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeCategory(raw: unknown): ArticleCategory {
  if (
    typeof raw === 'string' &&
    (ARTICLE_CATEGORIES as string[]).includes(raw)
  ) {
    return raw as ArticleCategory;
  }
  return 'ガジェット';
}

function sanitizeStatus(raw: unknown): ArticleStockStatus {
  if (
    typeof raw === 'string' &&
    (VALID_STATUSES as string[]).includes(raw)
  ) {
    return raw as ArticleStockStatus;
  }
  return 'idea';
}

function sanitizeReferenceUrl(raw: string): string {
  const clean = clampString(raw, ARTICLE_STOCK_LIMITS.referenceUrlMax);
  if (!clean) return '';
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return '';
}

function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().slice(0, ARTICLE_STOCK_LIMITS.tagMaxLength);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    cleaned.push(tag);
    if (cleaned.length >= ARTICLE_STOCK_LIMITS.tagsMaxCount) break;
  }
  return cleaned;
}

export function sanitizeArticleStockPayload(input: ArticleStockFormInput) {
  return {
    title: clampString(input.title, ARTICLE_STOCK_LIMITS.titleMax) || '無題のストック',
    category: sanitizeCategory(input.category),
    content: input.content.trim().slice(0, ARTICLE_STOCK_LIMITS.contentMax),
    referenceUrl: sanitizeReferenceUrl(input.referenceUrl),
    tags: sanitizeTags(input.tags),
    status: sanitizeStatus(input.status),
  };
}

function mapDocToArticleStock(id: string, data: DocumentData): ArticleStock {
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined;
  const updatedAtMs =
    data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined;
  return {
    id,
    title: String(data.title ?? ''),
    category: sanitizeCategory(data.category),
    content: String(data.content ?? ''),
    referenceUrl: sanitizeReferenceUrl(String(data.referenceUrl ?? '')),
    tags: sanitizeTags(data.tags),
    status: sanitizeStatus(data.status),
    authorId: String(data.authorId ?? ''),
    createdAtMs,
    updatedAtMs,
  };
}

function sortStocksDesc(items: ArticleStock[]): ArticleStock[] {
  return [...items].sort((a, b) => {
    const aTime = a.updatedAtMs ?? a.createdAtMs ?? 0;
    const bTime = b.updatedAtMs ?? b.createdAtMs ?? 0;
    return bTime - aTime;
  });
}

export async function fetchAllArticleStocksAdmin(): Promise<ArticleStock[]> {
  try {
    const q = query(collection(db, ARTICLE_STOCKS_COLLECTION), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocToArticleStock(d.id, d.data()));
    return sortStocksDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ARTICLE_STOCKS_COLLECTION);
  }
}

export async function createArticleStock(
  input: ArticleStockFormInput,
  authorId: string,
): Promise<ArticleStock> {
  const sanitized = sanitizeArticleStockPayload(input);
  const id = `stock-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `${ARTICLE_STOCKS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, ARTICLE_STOCKS_COLLECTION, id), {
      ...sanitized,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, ARTICLE_STOCKS_COLLECTION, id));
    if (snap.exists()) {
      return mapDocToArticleStock(snap.id, snap.data());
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

export async function updateArticleStock(
  id: string,
  input: ArticleStockFormInput,
): Promise<void> {
  const sanitized = sanitizeArticleStockPayload(input);
  const path = `${ARTICLE_STOCKS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, ARTICLE_STOCKS_COLLECTION, id), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateArticleStockStatus(
  id: string,
  status: ArticleStockStatus,
): Promise<void> {
  const cleanStatus = sanitizeStatus(status);
  const path = `${ARTICLE_STOCKS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, ARTICLE_STOCKS_COLLECTION, id), {
      status: cleanStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteArticleStock(id: string): Promise<void> {
  const path = `${ARTICLE_STOCKS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, ARTICLE_STOCKS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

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
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ARTICLE_CATEGORIES,
  DIGITAL_BOOK_LIMITS,
  type ArticleCategory,
  type ArticleStatus,
  type DigitalBook,
  type DigitalBookFormInput,
  type DigitalBookPage,
  type DigitalBookReadingDirection,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { RenderedPdfPage } from './pdfRenderer';

const BOOKS_COLLECTION = 'digital_books';
const PAGES_SUBCOLLECTION = 'pages';

const pageMemoryCache = new Map<string, DigitalBookPage>();
const inflightPageFetches = new Map<string, Promise<DigitalBookPage | null>>();

export function makeBookPageId(pageNumber: number): string {
  return `p-${String(pageNumber).padStart(3, '0')}`;
}

function getCacheKey(bookId: string, pageNumber: number): string {
  return `${bookId}:${pageNumber}`;
}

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
  return 'その他';
}

function sanitizeStatus(raw: unknown): ArticleStatus {
  return raw === 'published' ? 'published' : 'draft';
}

function sanitizeDirection(raw: unknown): DigitalBookReadingDirection {
  return raw === 'rtl' ? 'rtl' : 'ltr';
}

function sanitizePublishedAt(raw: string): string {
  const clean = clampString(raw, DIGITAL_BOOK_LIMITS.publishedAtMax);
  if (clean) return clean;
  return new Date().toISOString().slice(0, 10);
}

export function sanitizeDigitalBookMeta(input: DigitalBookFormInput) {
  return {
    title: clampString(input.title, DIGITAL_BOOK_LIMITS.titleMax) || '無題のデジタル本',
    description: clampString(input.description, DIGITAL_BOOK_LIMITS.descriptionMax),
    category: sanitizeCategory(input.category),
    coverImage: clampString(input.coverImage, DIGITAL_BOOK_LIMITS.coverImageMax),
    coverIsAuto: Boolean(input.coverIsAuto),
    readingDirection: sanitizeDirection(input.readingDirection),
    status: sanitizeStatus(input.status),
    publishedAt: sanitizePublishedAt(input.publishedAt),
  };
}

function mapDocToBook(id: string, data: DocumentData): DigitalBook {
  const createdAtMs =
    data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined;
  const updatedAtMs =
    data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined;
  return {
    id,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    category: sanitizeCategory(data.category),
    coverImage: String(data.coverImage ?? ''),
    coverIsAuto: Boolean(data.coverIsAuto),
    pageCount: Math.max(
      1,
      Math.min(DIGITAL_BOOK_LIMITS.pageCountMax, Number(data.pageCount ?? 1)),
    ),
    readingDirection: sanitizeDirection(data.readingDirection),
    status: sanitizeStatus(data.status),
    publishedAt: String(data.publishedAt ?? ''),
    authorId: String(data.authorId ?? ''),
    createdAtMs,
    updatedAtMs,
  };
}

function sortBooksDesc(items: DigitalBook[]): DigitalBook[] {
  return [...items].sort((a, b) => {
    const pubDiff = b.publishedAt.localeCompare(a.publishedAt);
    if (pubDiff !== 0) return pubDiff;
    const bTime = b.updatedAtMs ?? b.createdAtMs ?? 0;
    const aTime = a.updatedAtMs ?? a.createdAtMs ?? 0;
    return bTime - aTime;
  });
}

export async function fetchPublishedDigitalBooks(): Promise<DigitalBook[]> {
  try {
    const q = query(
      collection(db, BOOKS_COLLECTION),
      where('status', '==', 'published'),
      limit(40),
    );
    const snap = await getDocs(q);
    return sortBooksDesc(snap.docs.map((d) => mapDocToBook(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKS_COLLECTION);
  }
}

export async function fetchAllDigitalBooksAdmin(): Promise<DigitalBook[]> {
  try {
    const q = query(collection(db, BOOKS_COLLECTION), limit(60));
    const snap = await getDocs(q);
    return sortBooksDesc(snap.docs.map((d) => mapDocToBook(d.id, d.data())));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BOOKS_COLLECTION);
  }
}

async function savePagesToSubcollection(
  bookId: string,
  pages: RenderedPdfPage[],
  authorId: string,
  onProgress?: (saved: number, total: number) => void,
  existingPageCount = 0,
): Promise<void> {
  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    const pageId = makeBookPageId(page.pageNumber);
    const pageRef = doc(db, BOOKS_COLLECTION, bookId, PAGES_SUBCOLLECTION, pageId);
    const path = `${BOOKS_COLLECTION}/${bookId}/${PAGES_SUBCOLLECTION}/${pageId}`;
    const shouldTryUpdate = page.pageNumber <= existingPageCount;
    try {
      if (shouldTryUpdate) {
        try {
          await updateDoc(pageRef, {
            pageNumber: page.pageNumber,
            dataUrl: page.dataUrl,
            width: page.width,
            height: page.height,
          });
        } catch (updateErr) {
          const code =
            updateErr && typeof updateErr === 'object' && 'code' in updateErr
              ? String(updateErr.code)
              : '';
          if (code === 'not-found') {
            await setDoc(pageRef, {
              pageNumber: page.pageNumber,
              dataUrl: page.dataUrl,
              width: page.width,
              height: page.height,
              authorId,
              createdAt: serverTimestamp(),
            });
          } else {
            throw updateErr;
          }
        }
      } else {
        await setDoc(pageRef, {
          pageNumber: page.pageNumber,
          dataUrl: page.dataUrl,
          width: page.width,
          height: page.height,
          authorId,
          createdAt: serverTimestamp(),
        });
      }
      pageMemoryCache.set(getCacheKey(bookId, page.pageNumber), {
        id: pageId,
        pageNumber: page.pageNumber,
        dataUrl: page.dataUrl,
        width: page.width,
        height: page.height,
      });
      onProgress?.(i + 1, pages.length);
    } catch (error) {
      handleFirestoreError(
        error,
        shouldTryUpdate ? OperationType.UPDATE : OperationType.CREATE,
        path,
      );
    }
  }
}

export async function createDigitalBookWithPages(
  input: DigitalBookFormInput,
  pages: RenderedPdfPage[],
  authorId: string,
  onProgress?: (saved: number, total: number) => void,
): Promise<DigitalBook> {
  if (pages.length < 1 || pages.length > DIGITAL_BOOK_LIMITS.pageCountMax) {
    throw new Error(
      `ページ数は1〜${DIGITAL_BOOK_LIMITS.pageCountMax}ページの範囲で指定してください。`,
    );
  }

  const sanitized = sanitizeDigitalBookMeta(input);
  const targetStatus = sanitized.status;
  const bookId = `book-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const bookPath = `${BOOKS_COLLECTION}/${bookId}`;

  // Create book initially as draft so public readers never open an incomplete upload
  try {
    await setDoc(doc(db, BOOKS_COLLECTION, bookId), {
      ...sanitized,
      status: 'draft',
      pageCount: pages.length,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, bookPath);
  }

  await savePagesToSubcollection(bookId, pages, authorId, onProgress);

  if (targetStatus === 'published') {
    try {
      await updateDoc(doc(db, BOOKS_COLLECTION, bookId), {
        status: 'published',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, bookPath);
    }
  }

  return {
    id: bookId,
    ...sanitized,
    pageCount: pages.length,
    authorId,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function updateDigitalBookMeta(
  bookId: string,
  input: DigitalBookFormInput,
): Promise<void> {
  const sanitized = sanitizeDigitalBookMeta(input);
  const bookPath = `${BOOKS_COLLECTION}/${bookId}`;
  try {
    await updateDoc(doc(db, BOOKS_COLLECTION, bookId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, bookPath);
  }
}

export async function replaceDigitalBookPages(
  bookId: string,
  input: DigitalBookFormInput,
  pages: RenderedPdfPage[],
  previousPageCount: number,
  authorId: string,
  onProgress?: (saved: number, total: number) => void,
): Promise<void> {
  const bookPath = `${BOOKS_COLLECTION}/${bookId}`;
  const sanitized = sanitizeDigitalBookMeta(input);

  // Overwrite pages 1..newCount (updateDoc for existing pages to keep createdAt/authorId immutable)
  await savePagesToSubcollection(
    bookId,
    pages,
    authorId,
    onProgress,
    previousPageCount,
  );

  // Delete leftover trailing pages if the new PDF is shorter
  if (previousPageCount > pages.length) {
    for (let num = pages.length + 1; num <= previousPageCount; num += 1) {
      const pageId = makeBookPageId(num);
      pageMemoryCache.delete(getCacheKey(bookId, num));
      try {
        await deleteDoc(
          doc(db, BOOKS_COLLECTION, bookId, PAGES_SUBCOLLECTION, pageId),
        );
      } catch {
        // Ignore missing trailing docs
      }
    }
  }

  try {
    await updateDoc(doc(db, BOOKS_COLLECTION, bookId), {
      ...sanitized,
      pageCount: pages.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, bookPath);
  }
}

export async function toggleDigitalBookStatus(
  bookId: string,
  status: ArticleStatus,
): Promise<void> {
  const bookPath = `${BOOKS_COLLECTION}/${bookId}`;
  try {
    await updateDoc(doc(db, BOOKS_COLLECTION, bookId), {
      status: sanitizeStatus(status),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, bookPath);
  }
}

export async function deleteDigitalBook(bookId: string): Promise<void> {
  const pagesPath = `${BOOKS_COLLECTION}/${bookId}/${PAGES_SUBCOLLECTION}`;
  try {
    const pagesSnap = await getDocs(
      query(
        collection(db, BOOKS_COLLECTION, bookId, PAGES_SUBCOLLECTION),
        limit(DIGITAL_BOOK_LIMITS.pageCountMax + 10),
      ),
    );
    await Promise.all(
      pagesSnap.docs.map(async (pageDoc) => {
        await deleteDoc(
          doc(db, BOOKS_COLLECTION, bookId, PAGES_SUBCOLLECTION, pageDoc.id),
        );
        const num = Number(pageDoc.data().pageNumber ?? 0);
        if (num > 0) pageMemoryCache.delete(getCacheKey(bookId, num));
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, pagesPath);
  }

  const bookPath = `${BOOKS_COLLECTION}/${bookId}`;
  try {
    await deleteDoc(doc(db, BOOKS_COLLECTION, bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, bookPath);
  }
}

async function fetchPageFromRest(
  bookId: string,
  pageNumber: number,
): Promise<DigitalBookPage | null> {
  const pageId = makeBookPageId(pageNumber);
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId,
  )}/databases/${encodeURIComponent(
    databaseId,
  )}/documents/${BOOKS_COLLECTION}/${encodeURIComponent(
    bookId,
  )}/${PAGES_SUBCOLLECTION}/${encodeURIComponent(pageId)}`;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        fields?: {
          dataUrl?: { stringValue?: string };
          width?: { integerValue?: string };
          height?: { integerValue?: string };
          pageNumber?: { integerValue?: string };
        };
      };
      const dataUrl = json.fields?.dataUrl?.stringValue?.trim() ?? '';
      if (!dataUrl) return null;
      return {
        id: pageId,
        pageNumber: Number(json.fields?.pageNumber?.integerValue ?? pageNumber),
        dataUrl,
        width: Number(json.fields?.width?.integerValue ?? 1200),
        height: Number(json.fields?.height?.integerValue ?? 1600),
      };
    } finally {
      window.clearTimeout(timeoutId);
    }
  } catch {
    return null;
  }
}

async function fetchPageFromSdk(
  bookId: string,
  pageNumber: number,
): Promise<DigitalBookPage | null> {
  const pageId = makeBookPageId(pageNumber);
  const sdkPromise = getDoc(
    doc(db, BOOKS_COLLECTION, bookId, PAGES_SUBCOLLECTION, pageId),
  ).then((snap) => {
    if (!snap.exists()) return null;
    const data = snap.data();
    const dataUrl = String(data.dataUrl ?? '').trim();
    if (!dataUrl) return null;
    return {
      id: snap.id,
      pageNumber: Number(data.pageNumber ?? pageNumber),
      dataUrl,
      width: Number(data.width ?? 1200),
      height: Number(data.height ?? 1600),
    };
  });

  const timeoutPromise = new Promise<null>((_, reject) => {
    window.setTimeout(() => reject(new Error('page-sdk-timeout')), 3500);
  });

  return Promise.race([sdkPromise, timeoutPromise]);
}

export async function fetchDigitalBookPage(
  bookId: string,
  pageNumber: number,
): Promise<DigitalBookPage | null> {
  if (pageNumber < 1 || pageNumber > DIGITAL_BOOK_LIMITS.pageCountMax) {
    return null;
  }

  const key = getCacheKey(bookId, pageNumber);
  const cached = pageMemoryCache.get(key);
  if (cached) return cached;

  const existing = inflightPageFetches.get(key);
  if (existing) return existing;

  const task = (async () => {
    try {
      const sdkAttempt = fetchPageFromSdk(bookId, pageNumber).catch(() => null);
      const restAttempt = fetchPageFromRest(bookId, pageNumber).catch(() => null);

      const firstValid = await new Promise<DigitalBookPage | null>((resolve) => {
        let settled = false;
        let pending = 2;

        const onResult = (val: DigitalBookPage | null) => {
          if (settled) return;
          if (val) {
            settled = true;
            resolve(val);
            return;
          }
          pending -= 1;
          if (pending <= 0) {
            settled = true;
            resolve(null);
          }
        };

        void sdkAttempt.then(onResult);
        void restAttempt.then(onResult);
      });

      if (firstValid) {
        pageMemoryCache.set(key, firstValid);
      }
      return firstValid;
    } finally {
      inflightPageFetches.delete(key);
    }
  })();

  inflightPageFetches.set(key, task);
  return task;
}

export function getCachedDigitalBookPage(
  bookId: string,
  pageNumber: number,
): DigitalBookPage | null {
  return pageMemoryCache.get(getCacheKey(bookId, pageNumber)) ?? null;
}

export function clearDigitalBookCache(bookId?: string): void {
  if (!bookId) {
    pageMemoryCache.clear();
    return;
  }
  const prefix = `${bookId}:`;
  for (const key of pageMemoryCache.keys()) {
    if (key.startsWith(prefix)) {
      pageMemoryCache.delete(key);
    }
  }
}

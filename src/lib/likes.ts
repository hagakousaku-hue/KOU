import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

const ARTICLE_STATS_COLLECTION = 'article_stats';
const LIKED_ARTICLES_STORAGE_KEY = 'kou_liked_articles_v1';

export function loadLikedArticleIds(): string[] {
  try {
    const raw = localStorage.getItem(LIKED_ARTICLES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveLikedArticleIds(ids: string[]): void {
  try {
    localStorage.setItem(LIKED_ARTICLES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage unavailable
  }
}

export async function fetchAllArticleLikes(): Promise<Record<string, number>> {
  try {
    const q = query(
      collection(db, ARTICLE_STATS_COLLECTION),
      where('likeCount', '>=', 0),
      limit(100),
    );
    const snapshot = await getDocs(q);
    const counts: Record<string, number> = {};
    for (const d of snapshot.docs) {
      const raw = Number(d.data()?.likeCount ?? 0);
      if (Number.isFinite(raw) && raw >= 0) {
        counts[d.id] = Math.floor(raw);
      }
    }
    return counts;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ARTICLE_STATS_COLLECTION);
  }
}

export async function toggleArticleLikeInFirestore(
  articleId: string,
  shouldLike: boolean,
): Promise<number> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(articleId)) {
    throw new Error('Invalid article identifier');
  }

  const path = `${ARTICLE_STATS_COLLECTION}/${articleId}`;
  const docRef = doc(db, ARTICLE_STATS_COLLECTION, articleId);

  try {
    const nextCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists()) {
        if (!shouldLike) {
          return 0;
        }
        tx.set(docRef, {
          likeCount: 1,
          updatedAt: serverTimestamp(),
        });
        return 1;
      }

      const current = Math.max(
        0,
        Math.floor(Number(snap.data()?.likeCount ?? 0)),
      );

      if (shouldLike) {
        const next = current + 1;
        tx.update(docRef, {
          likeCount: next,
          updatedAt: serverTimestamp(),
        });
        return next;
      }

      if (current >= 1) {
        const next = current - 1;
        tx.update(docRef, {
          likeCount: next,
          updatedAt: serverTimestamp(),
        });
        return next;
      }

      return 0;
    });

    return nextCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

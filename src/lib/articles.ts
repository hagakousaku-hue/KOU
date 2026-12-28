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
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { STARTER_ARTICLES } from '../data/starterArticles';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_LIMITS,
  type Article,
  type ArticleCategory,
  type ArticleCategoryValue,
  type ArticleCitation,
  type ArticleFormInput,
  type ArticleSpec,
  type ArticleStatus,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';

const ARTICLES_COLLECTION = 'articles';

export function calculateReadingMinutes(content: string): number {
  const plain = content.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  const cleanLength = plain.replace(/\s+/g, '').length;
  const minutes = Math.round(cleanLength / 450);
  return Math.max(1, Math.min(120, minutes));
}

export function sanitizeSlug(raw: string, fallbackPrefix = 'article'): string {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (normalized.length >= 2) {
    return normalized;
  }
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeTags(tags: string[]): string[] {
  return tags
    .map((t) => clampString(t, ARTICLE_LIMITS.tagMaxLength))
    .filter((t) => t.length > 0)
    .slice(0, ARTICLE_LIMITS.tagsMaxCount);
}

function sanitizeSpecs(specs: ArticleSpec[]): ArticleSpec[] {
  return specs
    .map((s) => ({
      label: clampString(s.label, ARTICLE_LIMITS.specLabelMax),
      value: clampString(s.value, ARTICLE_LIMITS.specValueMax),
    }))
    .filter((s) => s.label.length > 0 && s.value.length > 0)
    .slice(0, ARTICLE_LIMITS.specsMaxCount);
}

function sanitizeCitationUrl(raw: string): string {
  const clean = clampString(raw, ARTICLE_LIMITS.citationUrlMax);
  if (!clean) return '';
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return '';
}

function sanitizeCitations(citations?: ArticleCitation[]): ArticleCitation[] {
  if (!Array.isArray(citations)) return [];
  const cleaned: ArticleCitation[] = [];
  for (const item of citations) {
    if (!item) continue;
    const url = sanitizeCitationUrl(String(item.url ?? ''));
    const quote = clampString(
      String(item.quote ?? ''),
      ARTICLE_LIMITS.citationQuoteMax,
    );
    const rawSource = clampString(
      String(item.source ?? ''),
      ARTICLE_LIMITS.citationSourceMax,
    );
    const source =
      rawSource ||
      (url ? url.slice(0, ARTICLE_LIMITS.citationSourceMax) : quote ? '引用' : '');
    if (!source) continue;
    cleaned.push({ source, url, quote });
    if (cleaned.length >= ARTICLE_LIMITS.citationsMaxCount) break;
  }
  return cleaned;
}

function sanitizeCategory(cat: string, isMonthly = false): ArticleCategoryValue {
  if (isMonthly && cat.trim() === '') {
    return '';
  }
  if (cat === 'デスク環境') {
    return 'その他';
  }
  if ((ARTICLE_CATEGORIES as string[]).includes(cat)) {
    return cat as ArticleCategory;
  }
  return 'ガジェット';
}

function sanitizeStatus(status: string): ArticleStatus {
  return status === 'published' ? 'published' : 'draft';
}

export function sanitizeArticlePayload(input: ArticleFormInput) {
  const title = clampString(input.title, ARTICLE_LIMITS.titleMax) || '無題の記事';
  const slug = sanitizeSlug(input.slug || title, 'post');
  const content = clampString(input.content, ARTICLE_LIMITS.contentMax) || '本文を入力してください。';
  const excerpt =
    clampString(input.excerpt, ARTICLE_LIMITS.excerptMax) ||
    clampString(
      content
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/[#>*`\-\n]+/g, ' '),
      180,
    ) ||
    title;
  const isMonthly = Boolean(input.isMonthly);

  return {
    title,
    subtitle: isMonthly ? clampString(String(input.subtitle ?? ''), ARTICLE_LIMITS.subtitleMax) : '',
    slug,
    excerpt,
    content,
    category: sanitizeCategory(input.category, isMonthly),
    coverImage: clampString(input.coverImage, ARTICLE_LIMITS.coverImageMax),
    coverCaption: clampString(input.coverCaption, ARTICLE_LIMITS.coverCaptionMax),
    status: sanitizeStatus(input.status),
    isFeatured: Boolean(input.isFeatured),
    isMonthly,
    readingMinutes: calculateReadingMinutes(content),
    tags: sanitizeTags(input.tags),
    specs: sanitizeSpecs(input.specs),
    citations: sanitizeCitations(input.citations),
    authorName: clampString(input.authorName, ARTICLE_LIMITS.authorNameMax) || 'Editor',
    publishedAt:
      clampString(input.publishedAt, ARTICLE_LIMITS.publishedAtMax) ||
      new Date().toISOString().slice(0, 10),
  };
}

function mapDocToArticle(id: string, data: DocumentData): Article {
  const createdAt = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined;
  const updatedAt = data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined;
  return {
    id,
    title: String(data.title ?? ''),
    subtitle: String(data.subtitle ?? ''),
    slug: String(data.slug ?? id),
    excerpt: String(data.excerpt ?? ''),
    content: String(data.content ?? ''),
    category: sanitizeCategory(String(data.category ?? 'ガジェット'), Boolean(data.isMonthly)),
    coverImage: String(data.coverImage ?? ''),
    coverCaption: String(data.coverCaption ?? ''),
    status: sanitizeStatus(String(data.status ?? 'draft')),
    isFeatured: Boolean(data.isFeatured),
    isMonthly: Boolean(data.isMonthly),
    readingMinutes: Number(data.readingMinutes ?? 3),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    specs: Array.isArray(data.specs)
      ? data.specs.map((item) => ({
          label: String(item?.label ?? ''),
          value: String(item?.value ?? ''),
        }))
      : [],
    citations: Array.isArray(data.citations)
      ? data.citations
          .map((item) => ({
            source: String(item?.source ?? ''),
            url: sanitizeCitationUrl(String(item?.url ?? '')),
            quote: String(item?.quote ?? ''),
          }))
          .filter((c) => c.source.trim().length > 0)
      : [],
    authorId: String(data.authorId ?? ''),
    authorName: String(data.authorName ?? 'Editor'),
    publishedAt: String(data.publishedAt ?? ''),
    createdAtMs: createdAt,
    updatedAtMs: updatedAt,
  };
}

export function sortArticlesDesc(articles: Article[]): Article[] {
  return [...articles].sort((a, b) => {
    const dateCompare = b.publishedAt.localeCompare(a.publishedAt);
    if (dateCompare !== 0) return dateCompare;
    return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
  });
}

export async function fetchPublishedArticles(): Promise<Article[]> {
  try {
    const q = query(
      collection(db, ARTICLES_COLLECTION),
      where('status', '==', 'published'),
      limit(50),
    );
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) => mapDocToArticle(d.id, d.data()));
    return sortArticlesDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ARTICLES_COLLECTION);
  }
}

export async function fetchAllArticlesAdmin(): Promise<Article[]> {
  try {
    const q = query(collection(db, ARTICLES_COLLECTION), limit(100));
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((d) => mapDocToArticle(d.id, d.data()));
    return sortArticlesDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ARTICLES_COLLECTION);
  }
}

export async function createArticle(
  input: ArticleFormInput,
  authorId: string,
): Promise<Article> {
  const sanitized = sanitizeArticlePayload(input);
  const articleId = `${sanitized.slug.slice(0, 64)}-${Date.now().toString(36)}`;
  const path = `${ARTICLES_COLLECTION}/${articleId}`;
  try {
    await setDoc(doc(db, ARTICLES_COLLECTION, articleId), {
      ...sanitized,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const createdSnap = await getDoc(doc(db, ARTICLES_COLLECTION, articleId));
    if (createdSnap.exists()) {
      return mapDocToArticle(createdSnap.id, createdSnap.data());
    }
    return {
      id: articleId,
      ...sanitized,
      authorId,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateArticle(
  articleId: string,
  input: ArticleFormInput,
): Promise<Article> {
  const sanitized = sanitizeArticlePayload(input);
  const path = `${ARTICLES_COLLECTION}/${articleId}`;
  try {
    await updateDoc(doc(db, ARTICLES_COLLECTION, articleId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    const updatedSnap = await getDoc(doc(db, ARTICLES_COLLECTION, articleId));
    if (updatedSnap.exists()) {
      return mapDocToArticle(updatedSnap.id, updatedSnap.data());
    }
    return {
      id: articleId,
      ...sanitized,
      authorId: '',
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleArticleStatus(
  articleId: string,
  nextStatus: ArticleStatus,
  publishedAt: string,
): Promise<void> {
  const path = `${ARTICLES_COLLECTION}/${articleId}`;
  try {
    await updateDoc(doc(db, ARTICLES_COLLECTION, articleId), {
      status: nextStatus,
      publishedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleArticleFeatured(
  articleId: string,
  isFeatured: boolean,
): Promise<void> {
  const path = `${ARTICLES_COLLECTION}/${articleId}`;
  try {
    await updateDoc(doc(db, ARTICLES_COLLECTION, articleId), {
      isFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleArticleMonthly(
  articleId: string,
  isMonthly: boolean,
  currentCategory: ArticleCategoryValue = 'その他',
): Promise<void> {
  const path = `${ARTICLES_COLLECTION}/${articleId}`;
  try {
    const payload: Record<string, unknown> = {
      isMonthly,
      updatedAt: serverTimestamp(),
    };
    if (!isMonthly && !currentCategory) {
      payload.category = 'その他';
    }
    await updateDoc(doc(db, ARTICLES_COLLECTION, articleId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function duplicateArticle(
  source: Article,
  authorId: string,
): Promise<Article> {
  return createArticle(
    {
      title: `${source.title} (コピー)`.slice(0, ARTICLE_LIMITS.titleMax),
      subtitle: '',
      slug: `${source.slug}-copy`,
      excerpt: source.excerpt,
      content: source.content,
      category: source.category,
      coverImage: source.coverImage,
      coverCaption: source.coverCaption,
      status: 'draft',
      isFeatured: false,
      isMonthly: false,
      tags: source.tags,
      specs: source.specs,
      citations: source.citations ?? [],
      authorName: source.authorName,
      publishedAt: new Date().toISOString().slice(0, 10),
    },
    authorId,
  );
}

export async function deleteArticle(articleId: string): Promise<void> {
  const path = `${ARTICLES_COLLECTION}/${articleId}`;
  try {
    await deleteDoc(doc(db, ARTICLES_COLLECTION, articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterArticles(
  authorId: string,
  authorName: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const starter of STARTER_ARTICLES) {
      const ref = doc(db, ARTICLES_COLLECTION, starter.id);
      const sanitized = sanitizeArticlePayload({
        title: starter.title,
        slug: starter.slug,
        excerpt: starter.excerpt,
        content: starter.content,
        category: starter.category,
        coverImage: starter.coverImage,
        coverCaption: starter.coverCaption,
        status: starter.status,
        isFeatured: starter.isFeatured,
        isMonthly: Boolean(starter.isMonthly),
        tags: starter.tags,
        specs: starter.specs,
        citations: starter.citations ?? [],
        authorName: authorName || starter.authorName,
        publishedAt: starter.publishedAt,
      });
      batch.set(ref, {
        ...sanitized,
        authorId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ARTICLES_COLLECTION);
  }
}

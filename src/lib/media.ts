import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, handleFirestoreError, OperationType } from './firebase';

const MEDIA_COLLECTION = 'media';
export const MEDIA_URL_PREFIX = 'media://';
const MAX_DATA_URL_LENGTH = 660000;

export type SupportedMediaMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif';

export interface MediaAssetItem {
  id: string;
  refUrl: string;
  dataUrl: string;
  alt: string;
  mimeType: SupportedMediaMime;
  width: number;
  height: number;
  createdAtMs?: number;
}

const mediaMemoryCache = new Map<string, string>();
const inflightFetches = new Map<string, Promise<string>>();

const BUNDLED_SRC_IMAGES = import.meta.glob<string>('../assets/images/*', {
  eager: true,
  import: 'default',
});

const BUNDLED_IMAGE_MAP = new Map<string, string>();
for (const [relPath, assetUrl] of Object.entries(BUNDLED_SRC_IMAGES)) {
  const filename = relPath.split('/').pop() ?? '';
  if (filename) {
    BUNDLED_IMAGE_MAP.set(filename, assetUrl);
    BUNDLED_IMAGE_MAP.set(filename.toLowerCase(), assetUrl);
  }
}

function extractGoogleDriveFileId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('drive.google.com')) return null;
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch?.[1]) return fileMatch[1];
    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) return idParam;
  } catch {
    return null;
  }
  return null;
}

export function resolveStaticAssetUrl(raw: string): string {
  const trimmed = raw.trim().replace(/^\.\//, '/');
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('src/assets/images/')
  ) {
    const cleanPath = trimmed.split('?')[0].split('#')[0];
    const filename = cleanPath.split('/').pop() ?? '';
    const bundledUrl =
      BUNDLED_IMAGE_MAP.get(filename) ??
      BUNDLED_IMAGE_MAP.get(filename.toLowerCase());
    if (bundledUrl) {
      return bundledUrl;
    }
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (trimmed.startsWith('assets/')) {
    return `/${trimmed}`;
  }
  const driveFileId = extractGoogleDriveFileId(trimmed);
  if (driveFileId) {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveFileId)}&sz=w1600`;
  }
  return trimmed;
}

export function extractMediaId(src?: string): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed.startsWith(MEDIA_URL_PREFIX)) return null;
  const id = trimmed.slice(MEDIA_URL_PREFIX.length).trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return null;
  return id;
}

export function isSafeMediaOrWebUrl(src?: string): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith(MEDIA_URL_PREFIX) ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('src/assets/') ||
    trimmed.startsWith('assets/') ||
    trimmed.startsWith('data:image/')
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('画像の読み込みに失敗しました。'));
      }
    };
    reader.onerror = () => reject(new Error('画像の読み込みに失敗しました。'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('画像の解析に失敗しました。'));
    img.src = src;
  });
}

async function compressImageFile(file: File): Promise<{
  dataUrl: string;
  mimeType: SupportedMediaMime;
  width: number;
  height: number;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('画像ファイル（JPEG / PNG / WebP / GIF）を選択してください。');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const naturalWidth = Math.max(1, img.naturalWidth || 1);
  const naturalHeight = Math.max(1, img.naturalHeight || 1);

  if (
    file.type === 'image/gif' &&
    rawDataUrl.length <= MAX_DATA_URL_LENGTH &&
    /^data:image\/gif;base64,[A-Za-z0-9+/=]+$/.test(rawDataUrl) &&
    naturalWidth <= 4096 &&
    naturalHeight <= 4096
  ) {
    return {
      dataUrl: rawDataUrl,
      mimeType: 'image/gif',
      width: naturalWidth,
      height: naturalHeight,
    };
  }

  const targetMime: SupportedMediaMime =
    file.type === 'image/png' ? 'image/webp' : 'image/jpeg';

  const attempts: Array<{ maxDim: number; quality: number; mime: SupportedMediaMime }> = [
    { maxDim: 1400, quality: 0.86, mime: targetMime },
    { maxDim: 1200, quality: 0.78, mime: targetMime },
    { maxDim: 1000, quality: 0.72, mime: 'image/jpeg' },
    { maxDim: 800, quality: 0.64, mime: 'image/jpeg' },
  ];

  for (const attempt of attempts) {
    const scale = Math.min(1, attempt.maxDim / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('画像の圧縮コンテキストを作成できませんでした。');
    }

    if (attempt.mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const candidate = canvas.toDataURL(attempt.mime, attempt.quality);
    if (
      candidate.length <= MAX_DATA_URL_LENGTH &&
      /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(candidate)
    ) {
      return {
        dataUrl: candidate,
        mimeType: attempt.mime,
        width,
        height,
      };
    }
  }

  throw new Error(
    '画像サイズが大きすぎるため圧縮できませんでした。より小さい画像をお試しください。',
  );
}

export async function uploadArticleMedia(
  file: File,
  alt: string,
  authorId: string,
): Promise<MediaAssetItem> {
  const compressed = await compressImageFile(file);
  const cleanAlt =
    alt.trim().slice(0, 200) ||
    file.name.replace(/\.[^.]+$/, '').slice(0, 120) ||
    '記事内の画像';

  const mediaId = `img-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const path = `${MEDIA_COLLECTION}/${mediaId}`;

  try {
    await setDoc(doc(db, MEDIA_COLLECTION, mediaId), {
      dataUrl: compressed.dataUrl,
      alt: cleanAlt,
      mimeType: compressed.mimeType,
      width: compressed.width,
      height: compressed.height,
      authorId,
      createdAt: serverTimestamp(),
    });
    mediaMemoryCache.set(mediaId, compressed.dataUrl);
    return {
      id: mediaId,
      refUrl: `${MEDIA_URL_PREFIX}${mediaId}`,
      dataUrl: compressed.dataUrl,
      alt: cleanAlt,
      mimeType: compressed.mimeType,
      width: compressed.width,
      height: compressed.height,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRecentMediaAdmin(): Promise<MediaAssetItem[]> {
  try {
    const q = query(collection(db, MEDIA_COLLECTION), limit(24));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      const dataUrl = String(data.dataUrl ?? '');
      if (dataUrl) {
        mediaMemoryCache.set(d.id, dataUrl);
      }
      const createdAtMs =
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined;
      return {
        id: d.id,
        refUrl: `${MEDIA_URL_PREFIX}${d.id}`,
        dataUrl,
        alt: String(data.alt ?? ''),
        mimeType: (data.mimeType as SupportedMediaMime) || 'image/jpeg',
        width: Number(data.width ?? 1200),
        height: Number(data.height ?? 800),
        createdAtMs,
      };
    });
    return items.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, MEDIA_COLLECTION);
  }
}

async function fetchMediaDataUrlFromRest(mediaId: string): Promise<string> {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId,
  )}/databases/${encodeURIComponent(databaseId)}/documents/${MEDIA_COLLECTION}/${encodeURIComponent(
    mediaId,
  )}`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          if (attempt === 0 && res.status >= 500) {
            await new Promise((r) => setTimeout(r, 300));
            continue;
          }
          return '';
        }
        const json = (await res.json()) as {
          fields?: { dataUrl?: { stringValue?: unknown } };
        };
        const raw = json?.fields?.dataUrl?.stringValue;
        return typeof raw === 'string' ? raw.trim() : '';
      } finally {
        window.clearTimeout(timeoutId);
      }
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      return '';
    }
  }
  return '';
}

async function fetchMediaDataUrlFromSdk(mediaId: string): Promise<string> {
  const sdkPromise = getDoc(doc(db, MEDIA_COLLECTION, mediaId)).then((snap) => {
    if (!snap.exists()) return '';
    return String(snap.data().dataUrl ?? '').trim();
  });
  const timeoutPromise = new Promise<string>((_, reject) => {
    window.setTimeout(() => reject(new Error('media-sdk-timeout')), 2500);
  });
  return Promise.race([sdkPromise, timeoutPromise]);
}

export async function resolveMediaSrc(src: string): Promise<string> {
  const cleanSrc = src.trim();
  const mediaId = extractMediaId(cleanSrc);
  if (!mediaId) {
    return isSafeMediaOrWebUrl(cleanSrc) ? resolveStaticAssetUrl(cleanSrc) : '';
  }

  const cached = mediaMemoryCache.get(mediaId);
  if (cached) return cached;

  const existingPromise = inflightFetches.get(mediaId);
  if (existingPromise) return existingPromise;

  const fetchPromise = (async () => {
    try {
      const sdkAttempt = fetchMediaDataUrlFromSdk(mediaId)
        .then((val) => val || null)
        .catch(() => null);
      const restAttempt = fetchMediaDataUrlFromRest(mediaId)
        .then((val) => val || null)
        .catch(() => null);

      const firstValid = await new Promise<string>((resolve) => {
        let settled = false;
        let pending = 2;

        const onResult = (val: string | null) => {
          if (settled) return;
          if (val) {
            settled = true;
            resolve(val);
            return;
          }
          pending -= 1;
          if (pending <= 0) {
            settled = true;
            resolve('');
          }
        };

        void sdkAttempt.then(onResult);
        void restAttempt.then(onResult);
      });

      if (firstValid) {
        mediaMemoryCache.set(mediaId, firstValid);
      }
      return firstValid;
    } finally {
      inflightFetches.delete(mediaId);
    }
  })();

  inflightFetches.set(mediaId, fetchPromise);
  return fetchPromise;
}

export function useResolvedMediaSrc(src?: string): {
  resolvedSrc: string;
  isLoading: boolean;
  hasError: boolean;
} {
  const cleanSrc = src?.trim() ?? '';
  const mediaId = extractMediaId(cleanSrc);
  const directSrc =
    !mediaId && cleanSrc && isSafeMediaOrWebUrl(cleanSrc)
      ? resolveStaticAssetUrl(cleanSrc)
      : '';
  const cachedMediaSrc = mediaId ? mediaMemoryCache.get(mediaId) ?? '' : '';

  const [asyncResolved, setAsyncResolved] = useState<{
    forSrc: string;
    url: string;
    loading: boolean;
    error: boolean;
  }>({
    forSrc: cleanSrc,
    url: cachedMediaSrc,
    loading: Boolean(mediaId && !cachedMediaSrc),
    error: false,
  });

  useEffect(() => {
    let active = true;

    if (!cleanSrc || !mediaId) {
      return;
    }

    const cached = mediaMemoryCache.get(mediaId);
    if (cached) {
      setAsyncResolved({ forSrc: cleanSrc, url: cached, loading: false, error: false });
      return;
    }

    setAsyncResolved({ forSrc: cleanSrc, url: '', loading: true, error: false });
    resolveMediaSrc(cleanSrc)
      .then((result) => {
        if (!active) return;
        setAsyncResolved({
          forSrc: cleanSrc,
          url: result,
          loading: false,
          error: !result,
        });
      })
      .catch(() => {
        if (!active) return;
        setAsyncResolved({
          forSrc: cleanSrc,
          url: '',
          loading: false,
          error: true,
        });
      });

    return () => {
      active = false;
    };
  }, [cleanSrc, mediaId]);

  if (!cleanSrc) {
    return { resolvedSrc: '', isLoading: false, hasError: false };
  }

  if (!mediaId) {
    return {
      resolvedSrc: directSrc,
      isLoading: false,
      hasError: !directSrc,
    };
  }

  if (cachedMediaSrc) {
    return { resolvedSrc: cachedMediaSrc, isLoading: false, hasError: false };
  }

  const isCurrentState = asyncResolved.forSrc === cleanSrc;
  return {
    resolvedSrc: isCurrentState ? asyncResolved.url : '',
    isLoading: isCurrentState ? asyncResolved.loading : true,
    hasError: isCurrentState ? asyncResolved.error : false,
  };
}

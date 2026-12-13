import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  DEFAULT_SITE_SETTINGS,
  SITE_SETTINGS_LIMITS,
  type SiteSettings,
} from '../types/blog';
import { db, handleFirestoreError, OperationType } from './firebase';

const SETTINGS_DOC_PATH = 'settings/blog';

function clamp(val: string, max: number, fallback: string): string {
  const clean = val.trim().slice(0, max);
  return clean || fallback;
}

function sanitizeSafeUrl(val: string, fallback: string): string {
  const clean = val.trim().slice(0, SITE_SETTINGS_LIMITS.socialUrlMax);
  if (!clean) return '';
  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }
  return fallback;
}

export function sanitizeSiteSettings(input: SiteSettings): SiteSettings {
  return {
    siteName: clamp(
      input.siteName,
      SITE_SETTINGS_LIMITS.siteNameMax,
      DEFAULT_SITE_SETTINGS.siteName,
    ),
    siteSubtitle: clamp(
      input.siteSubtitle,
      SITE_SETTINGS_LIMITS.siteSubtitleMax,
      DEFAULT_SITE_SETTINGS.siteSubtitle,
    ),
    authorName: clamp(
      input.authorName,
      SITE_SETTINGS_LIMITS.authorNameMax,
      DEFAULT_SITE_SETTINGS.authorName,
    ),
    authorRole: clamp(
      input.authorRole,
      SITE_SETTINGS_LIMITS.authorRoleMax,
      DEFAULT_SITE_SETTINGS.authorRole,
    ),
    authorBio: clamp(
      input.authorBio,
      SITE_SETTINGS_LIMITS.authorBioMax,
      DEFAULT_SITE_SETTINGS.authorBio,
    ),
    profileCoverImage: input.profileCoverImage
      .trim()
      .slice(0, SITE_SETTINGS_LIMITS.profileCoverImageMax),
    socialX: sanitizeSafeUrl(input.socialX, ''),
    socialInstagram: sanitizeSafeUrl(input.socialInstagram, ''),
    socialTiktok: sanitizeSafeUrl(input.socialTiktok, ''),
    socialYoutube: sanitizeSafeUrl(input.socialYoutube, ''),
  };
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'blog'));
    if (!snap.exists()) {
      return DEFAULT_SITE_SETTINGS;
    }
    const data = snap.data();
    return sanitizeSiteSettings({
      siteName: String(data.siteName ?? DEFAULT_SITE_SETTINGS.siteName),
      siteSubtitle: String(
        data.siteSubtitle ?? DEFAULT_SITE_SETTINGS.siteSubtitle,
      ),
      authorName: String(data.authorName ?? DEFAULT_SITE_SETTINGS.authorName),
      authorRole: String(data.authorRole ?? DEFAULT_SITE_SETTINGS.authorRole),
      authorBio: String(data.authorBio ?? DEFAULT_SITE_SETTINGS.authorBio),
      profileCoverImage: String(
        data.profileCoverImage ?? DEFAULT_SITE_SETTINGS.profileCoverImage,
      ),
      socialX:
        typeof data.socialX === 'string'
          ? data.socialX
          : DEFAULT_SITE_SETTINGS.socialX,
      socialInstagram:
        typeof data.socialInstagram === 'string'
          ? data.socialInstagram
          : DEFAULT_SITE_SETTINGS.socialInstagram,
      socialTiktok:
        typeof data.socialTiktok === 'string'
          ? data.socialTiktok
          : DEFAULT_SITE_SETTINGS.socialTiktok,
      socialYoutube:
        typeof data.socialYoutube === 'string'
          ? data.socialYoutube
          : DEFAULT_SITE_SETTINGS.socialYoutube,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, SETTINGS_DOC_PATH);
  }
}

export async function saveSiteSettings(
  input: SiteSettings,
): Promise<SiteSettings> {
  const sanitized = sanitizeSiteSettings(input);
  try {
    await setDoc(doc(db, 'settings', 'blog'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SETTINGS_DOC_PATH);
  }
}

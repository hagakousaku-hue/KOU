import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  DEFAULT_SITE_SETTINGS,
  SITE_SETTINGS_LIMITS,
  type FaqBackgroundTone,
  type FaqItem,
  type SiteSettings,
  type YouTubeVideoItem,
} from '../types/blog';
import { setCachedHeaderLogoRef } from './brandLogo';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildYouTubeWatchUrl, extractYouTubeVideoId } from './youtube';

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

function sanitizeAnnouncementUrl(val: string): string {
  const clean = val.trim().slice(0, SITE_SETTINGS_LIMITS.announcementUrlMax);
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

function sanitizeContactFormValue(val: string): string {
  const clean = val.trim().slice(0, SITE_SETTINGS_LIMITS.contactFormUrlMax);
  if (!clean) return '';

  // Direct formrun ID (e.g. "@kou-g8t43j6TvS3W4Hqb7JtP")
  if (/^@[a-zA-Z0-9_-]+$/.test(clean)) {
    return clean;
  }

  // Extract formrun ID if the user pasted the HTML embed snippet
  const snippetMatch = clean.match(/data-formrun-form=["'](@[a-zA-Z0-9_-]+)["']/);
  if (snippetMatch?.[1]) {
    return snippetMatch[1];
  }

  if (clean.startsWith('https://') || clean.startsWith('http://')) {
    return clean;
  }

  return '';
}

function sanitizeYouTubeVideos(raw: unknown): YouTubeVideoItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: YouTubeVideoItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as { title?: unknown; url?: unknown };
    const rawUrl = typeof record.url === 'string' ? record.url.trim() : '';
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) continue;
    const title =
      typeof record.title === 'string'
        ? record.title.trim().slice(0, SITE_SETTINGS_LIMITS.youtubeVideoTitleMax)
        : '';
    cleaned.push({
      title,
      url: buildYouTubeWatchUrl(videoId).slice(
        0,
        SITE_SETTINGS_LIMITS.youtubeVideoUrlMax,
      ),
    });
    if (cleaned.length >= SITE_SETTINGS_LIMITS.youtubeVideosMaxCount) break;
  }
  return cleaned;
}

function sanitizeSliderInterval(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) {
    return DEFAULT_SITE_SETTINGS.youtubeSliderIntervalSec;
  }
  const rounded = Math.round(num);
  if (rounded <= 0) return 0;
  return Math.min(
    SITE_SETTINGS_LIMITS.youtubeSliderIntervalMaxSec,
    Math.max(1, rounded),
  );
}

function sanitizeFaqItems(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: FaqItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as {
      question?: unknown;
      answer?: unknown;
      hasContactLink?: unknown;
    };
    const question =
      typeof record.question === 'string'
        ? record.question.trim().slice(0, SITE_SETTINGS_LIMITS.faqQuestionMax)
        : '';
    const answer =
      typeof record.answer === 'string'
        ? record.answer.trim().slice(0, SITE_SETTINGS_LIMITS.faqAnswerMax)
        : '';
    if (!question || !answer) continue;
    cleaned.push({
      question,
      answer,
      hasContactLink: Boolean(record.hasContactLink),
    });
    if (cleaned.length >= SITE_SETTINGS_LIMITS.faqItemsMaxCount) break;
  }
  return cleaned;
}

function sanitizeFaqTone(raw: unknown): FaqBackgroundTone {
  return raw === 'light' ? 'light' : 'dark';
}

function sanitizeFaqOverlay(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) {
    return DEFAULT_SITE_SETTINGS.faqBackgroundOverlay;
  }
  const snapped = Math.round(num / 10) * 10;
  return Math.min(
    SITE_SETTINGS_LIMITS.faqBackgroundOverlayMax,
    Math.max(SITE_SETTINGS_LIMITS.faqBackgroundOverlayMin, snapped),
  );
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
    profileAvatarImage: (input.profileAvatarImage ?? '')
      .trim()
      .slice(0, SITE_SETTINGS_LIMITS.profileAvatarImageMax),
    headerLogoImage: (input.headerLogoImage ?? '')
      .trim()
      .slice(0, SITE_SETTINGS_LIMITS.headerLogoImageMax),
    socialX: sanitizeSafeUrl(input.socialX, ''),
    socialInstagram: sanitizeSafeUrl(input.socialInstagram, ''),
    socialTiktok: sanitizeSafeUrl(input.socialTiktok, ''),
    socialYoutube: sanitizeSafeUrl(input.socialYoutube, ''),
    announcementText: input.announcementText
      .trim()
      .slice(0, SITE_SETTINGS_LIMITS.announcementTextMax),
    announcementUrl: sanitizeAnnouncementUrl(input.announcementUrl),
    contactSiteUrl: sanitizeSafeUrl(
      input.contactSiteUrl,
      DEFAULT_SITE_SETTINGS.contactSiteUrl,
    ).slice(0, SITE_SETTINGS_LIMITS.contactSiteUrlMax),
    contactFormUrl: sanitizeContactFormValue(input.contactFormUrl),
    youtubeVideos: sanitizeYouTubeVideos(input.youtubeVideos),
    youtubeSliderIntervalSec: sanitizeSliderInterval(
      input.youtubeSliderIntervalSec,
    ),
    faqItems: sanitizeFaqItems(input.faqItems),
    faqBackgroundImage: (input.faqBackgroundImage ?? '')
      .trim()
      .slice(0, SITE_SETTINGS_LIMITS.faqBackgroundImageMax),
    faqBackgroundTone: sanitizeFaqTone(input.faqBackgroundTone),
    faqBackgroundOverlay: sanitizeFaqOverlay(input.faqBackgroundOverlay),
    faqBackgroundParallax: Boolean(input.faqBackgroundParallax),
    sitePaused: Boolean(input.sitePaused),
  };
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'blog'));
    if (!snap.exists()) {
      setCachedHeaderLogoRef(DEFAULT_SITE_SETTINGS.headerLogoImage);
      return DEFAULT_SITE_SETTINGS;
    }
    const data = snap.data();
    const sanitized = sanitizeSiteSettings({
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
      profileAvatarImage:
        typeof data.profileAvatarImage === 'string'
          ? data.profileAvatarImage
          : DEFAULT_SITE_SETTINGS.profileAvatarImage,
      headerLogoImage:
        typeof data.headerLogoImage === 'string'
          ? data.headerLogoImage
          : DEFAULT_SITE_SETTINGS.headerLogoImage,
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
      announcementText:
        typeof data.announcementText === 'string'
          ? data.announcementText
          : DEFAULT_SITE_SETTINGS.announcementText,
      announcementUrl:
        typeof data.announcementUrl === 'string'
          ? data.announcementUrl
          : DEFAULT_SITE_SETTINGS.announcementUrl,
      contactSiteUrl:
        typeof data.contactSiteUrl === 'string'
          ? data.contactSiteUrl
          : DEFAULT_SITE_SETTINGS.contactSiteUrl,
      contactFormUrl:
        typeof data.contactFormUrl === 'string' && data.contactFormUrl.trim()
          ? data.contactFormUrl
          : DEFAULT_SITE_SETTINGS.contactFormUrl,
      youtubeVideos: Array.isArray(data.youtubeVideos)
        ? sanitizeYouTubeVideos(data.youtubeVideos)
        : DEFAULT_SITE_SETTINGS.youtubeVideos,
      youtubeSliderIntervalSec:
        typeof data.youtubeSliderIntervalSec === 'number'
          ? sanitizeSliderInterval(data.youtubeSliderIntervalSec)
          : DEFAULT_SITE_SETTINGS.youtubeSliderIntervalSec,
      faqItems: Array.isArray(data.faqItems)
        ? sanitizeFaqItems(data.faqItems)
        : DEFAULT_SITE_SETTINGS.faqItems,
      faqBackgroundImage:
        typeof data.faqBackgroundImage === 'string'
          ? data.faqBackgroundImage
          : DEFAULT_SITE_SETTINGS.faqBackgroundImage,
      faqBackgroundTone:
        data.faqBackgroundTone === 'light' || data.faqBackgroundTone === 'dark'
          ? data.faqBackgroundTone
          : DEFAULT_SITE_SETTINGS.faqBackgroundTone,
      faqBackgroundOverlay:
        typeof data.faqBackgroundOverlay === 'number'
          ? sanitizeFaqOverlay(data.faqBackgroundOverlay)
          : DEFAULT_SITE_SETTINGS.faqBackgroundOverlay,
      faqBackgroundParallax:
        typeof data.faqBackgroundParallax === 'boolean'
          ? data.faqBackgroundParallax
          : DEFAULT_SITE_SETTINGS.faqBackgroundParallax,
      sitePaused:
        typeof data.sitePaused === 'boolean'
          ? data.sitePaused
          : DEFAULT_SITE_SETTINGS.sitePaused,
    });
    setCachedHeaderLogoRef(sanitized.headerLogoImage);
    return sanitized;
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
    setCachedHeaderLogoRef(sanitized.headerLogoImage);
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SETTINGS_DOC_PATH);
  }
}

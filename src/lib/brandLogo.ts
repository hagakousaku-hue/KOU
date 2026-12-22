export const DEFAULT_SITE_LOGO_SRC =
  '/assets/aistudio/______________5___1__f4990815.png';

export const HEADER_LOGO_REF_KEY = 'kou_header_logo_ref_v1';
const HEADER_LOGO_RESOLVED_REF_KEY = 'kou_header_logo_resolved_ref_v1';
const HEADER_LOGO_RESOLVED_URL_KEY = 'kou_header_logo_resolved_url_v1';
const HEADER_LOGO_CHANGE_EVENT = 'kou:header-logo-change';
const MAX_CACHED_RESOLVED_LENGTH = 250_000;

function emitHeaderLogoChange(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(HEADER_LOGO_CHANGE_EVENT));
  } catch {
    // CustomEvent unavailable
  }
}

export function getCachedHeaderLogoRef(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(HEADER_LOGO_REF_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function getCachedHeaderLogoResolved(expectedRef?: string): string {
  if (typeof window === 'undefined') return '';
  const targetRef = (expectedRef ?? getCachedHeaderLogoRef()).trim();
  if (!targetRef) return '';
  try {
    const savedRef = (localStorage.getItem(HEADER_LOGO_RESOLVED_REF_KEY) ?? '').trim();
    if (savedRef !== targetRef) return '';
    return (localStorage.getItem(HEADER_LOGO_RESOLVED_URL_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function setCachedHeaderLogoRef(rawRef: string): void {
  if (typeof window === 'undefined') return;
  const cleanRef = rawRef.trim();
  try {
    const prevRef = (localStorage.getItem(HEADER_LOGO_REF_KEY) ?? '').trim();
    if (prevRef === cleanRef) return;

    if (!cleanRef) {
      localStorage.removeItem(HEADER_LOGO_REF_KEY);
      localStorage.removeItem(HEADER_LOGO_RESOLVED_REF_KEY);
      localStorage.removeItem(HEADER_LOGO_RESOLVED_URL_KEY);
    } else {
      localStorage.setItem(HEADER_LOGO_REF_KEY, cleanRef);
      const savedResolvedRef = (
        localStorage.getItem(HEADER_LOGO_RESOLVED_REF_KEY) ?? ''
      ).trim();
      if (savedResolvedRef !== cleanRef) {
        localStorage.removeItem(HEADER_LOGO_RESOLVED_REF_KEY);
        localStorage.removeItem(HEADER_LOGO_RESOLVED_URL_KEY);
      }
    }
    emitHeaderLogoChange();
  } catch {
    // Storage unavailable
  }
}

export function setCachedHeaderLogoResolved(
  rawRef: string,
  resolvedUrl: string,
): void {
  if (typeof window === 'undefined') return;
  const cleanRef = rawRef.trim();
  const cleanUrl = resolvedUrl.trim();
  if (!cleanRef || !cleanUrl) return;
  if (cleanUrl.length > MAX_CACHED_RESOLVED_LENGTH) return;
  try {
    const prevRef = (localStorage.getItem(HEADER_LOGO_RESOLVED_REF_KEY) ?? '').trim();
    const prevUrl = (localStorage.getItem(HEADER_LOGO_RESOLVED_URL_KEY) ?? '').trim();
    if (prevRef === cleanRef && prevUrl === cleanUrl) return;
    localStorage.setItem(HEADER_LOGO_RESOLVED_REF_KEY, cleanRef);
    localStorage.setItem(HEADER_LOGO_RESOLVED_URL_KEY, cleanUrl);
    emitHeaderLogoChange();
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function subscribeHeaderLogoChange(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === HEADER_LOGO_REF_KEY ||
      event.key === HEADER_LOGO_RESOLVED_REF_KEY ||
      event.key === HEADER_LOGO_RESOLVED_URL_KEY
    ) {
      listener();
    }
  };
  window.addEventListener(HEADER_LOGO_CHANGE_EVENT, listener);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(HEADER_LOGO_CHANGE_EVENT, listener);
    window.removeEventListener('storage', handleStorage);
  };
}

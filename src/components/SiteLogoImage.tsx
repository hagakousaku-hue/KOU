import { useEffect, useState } from 'react';
import {
  DEFAULT_SITE_LOGO_SRC,
  getCachedHeaderLogoResolved,
  setCachedHeaderLogoResolved,
} from '../lib/brandLogo';
import { extractMediaId, useResolvedMediaSrc } from '../lib/media';

export { DEFAULT_SITE_LOGO_SRC };

interface SiteLogoImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function SiteLogoImage({ src, alt, className = '' }: SiteLogoImageProps) {
  const cleanSrc = src?.trim() ?? '';
  const { resolvedSrc, isLoading, hasError } = useResolvedMediaSrc(cleanSrc);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [cleanSrc, resolvedSrc]);

  useEffect(() => {
    if (cleanSrc && resolvedSrc && extractMediaId(cleanSrc)) {
      setCachedHeaderLogoResolved(cleanSrc, resolvedSrc);
    }
  }, [cleanSrc, resolvedSrc]);

  const cachedResolved = cleanSrc ? getCachedHeaderLogoResolved(cleanSrc) : '';
  const candidateSrc = resolvedSrc || cachedResolved;
  const useDefault =
    !cleanSrc ||
    (!candidateSrc && hasError) ||
    (Boolean(candidateSrc) && failedSrc === candidateSrc);

  if (!useDefault && isLoading && !candidateSrc) {
    return (
      <span
        aria-label={alt}
        className={`inline-block w-24 rounded bg-stone-200/70 dark:bg-stone-800 animate-pulse ${className}`}
      />
    );
  }

  const finalSrc = useDefault ? DEFAULT_SITE_LOGO_SRC : candidateSrc;

  return (
    <img
      key={finalSrc}
      src={finalSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (!useDefault && candidateSrc) {
          setFailedSrc(candidateSrc);
        }
      }}
      className={className}
    />
  );
}

import { useEffect, useState } from 'react';
import { useResolvedMediaSrc } from '../lib/media';

interface ProfileAvatarProps {
  src?: string;
  authorName?: string;
  sizeClass?: string;
  textSizeClass?: string;
  className?: string;
}

const WIDE_LOGO_PRESET = '/assets/aistudio/______________5___1__f4990815.png';

export function ProfileAvatar({
  src,
  authorName = 'KOU',
  sizeClass = 'w-14 h-14',
  textSizeClass = 'text-xl',
  className = '',
}: ProfileAvatarProps) {
  const cleanSrc = src?.trim() ?? '';
  const { resolvedSrc, isLoading, hasError } = useResolvedMediaSrc(cleanSrc);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [cleanSrc, resolvedSrc]);

  const initialLetter = authorName.trim().charAt(0).toUpperCase() || 'K';
  const showImage =
    Boolean(cleanSrc) &&
    Boolean(resolvedSrc) &&
    !hasError &&
    failedSrc !== resolvedSrc;
  const isWideLogo = cleanSrc === WIDE_LOGO_PRESET;

  if (!showImage) {
    return (
      <div
        className={`${sizeClass} rounded-full border-2 border-white dark:border-[#181816] bg-[#161614] dark:bg-stone-100 text-white dark:text-[#161614] flex items-center justify-center ${textSizeClass} font-semibold shadow-xs select-none shrink-0 ${
          isLoading && cleanSrc ? 'animate-pulse' : ''
        } ${className}`}
        aria-label={`${authorName} プロフィールアイコン`}
      >
        {initialLetter}
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full border-2 border-white dark:border-[#181816] bg-white overflow-hidden shadow-xs shrink-0 flex items-center justify-center ${className}`}
    >
      <img
        key={resolvedSrc}
        src={resolvedSrc}
        alt={`${authorName} プロフィールロゴ`}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(resolvedSrc)}
        className={`w-full h-full ${
          isWideLogo ? 'object-contain p-1.5' : 'object-cover'
        }`}
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Laptop, Cpu, Sparkles, Monitor, Calendar } from 'lucide-react';
import { useResolvedMediaSrc } from '../lib/media';
import type { ArticleCategoryValue } from '../types/blog';

interface CoverImageProps {
  src: string;
  alt: string;
  category: ArticleCategoryValue;
  className?: string;
  fit?: 'contain' | 'cover';
  priority?: boolean;
}

export function CoverImage({
  src,
  alt,
  category,
  className = '',
  fit = 'contain',
  priority = false,
}: CoverImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const { resolvedSrc, isLoading, hasError: mediaError } = useResolvedMediaSrc(src);

  useEffect(() => {
    setFailedSrc(null);
  }, [src, resolvedSrc]);

  const hasError = Boolean(resolvedSrc && failedSrc === resolvedSrc);
  const showFallback = !src || (!isLoading && (!resolvedSrc || hasError || mediaError));

  const CategoryIcon =
    category === ''
      ? Calendar
      : category === 'Apple製品'
        ? Laptop
        : category === 'AI活用'
          ? Sparkles
          : category === 'その他'
            ? Monitor
            : Cpu;

  if (showFallback) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-3 p-6 bg-gradient-to-br from-stone-100 via-stone-200/70 to-stone-100 dark:from-stone-900 dark:via-stone-800/70 dark:to-stone-900 text-stone-500 dark:text-stone-400 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <CategoryIcon className="w-8 h-8 stroke-[1.5] text-stone-400 dark:text-stone-500" />
        <span className="text-xs font-medium tracking-wide text-center line-clamp-2 max-w-[22ch]">
          {alt || category}
        </span>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        aria-label={alt || '画像を読み込んでいます'}
        className={`w-full h-full bg-stone-100 dark:bg-stone-900/90 ${className}`}
      />
    );
  }

  return (
    <img
      key={resolvedSrc}
      src={resolvedSrc}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(resolvedSrc)}
      className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${className}`}
    />
  );
}

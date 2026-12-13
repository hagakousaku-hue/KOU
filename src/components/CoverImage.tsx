import { useState } from 'react';
import { Laptop, Cpu, Sparkles, Monitor } from 'lucide-react';
import type { ArticleCategory } from '../types/blog';

interface CoverImageProps {
  src: string;
  alt: string;
  category: ArticleCategory;
  className?: string;
}

export function CoverImage({ src, alt, category, className = '' }: CoverImageProps) {
  const [hasError, setHasError] = useState(false);

  const showFallback = !src || hasError;

  const CategoryIcon =
    category === 'Apple製品'
      ? Laptop
      : category === 'AI活用'
        ? Sparkles
        : category === 'デスク環境'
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

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

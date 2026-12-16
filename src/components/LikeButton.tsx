import { Heart } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface LikeButtonProps {
  count: number;
  isLiked: boolean;
  isBusy?: boolean;
  variant?: 'inline' | 'compact' | 'toolbar' | 'featured';
  onToggle: () => void;
}

export function LikeButton({
  count,
  isLiked,
  isBusy = false,
  variant = 'toolbar',
  onToggle,
}: LikeButtonProps) {
  const prefersReducedMotion = useReducedMotion();

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        disabled={isBusy}
        aria-pressed={isLiked}
        aria-label={isLiked ? `いいねを解除（現在${count}件）` : `この記事にいいねする（現在${count}件）`}
        className={`inline-flex items-center gap-1 text-[11px] font-mono-tabular transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
          isLiked
            ? 'text-[#BE123C] dark:text-[#FB7185] font-medium'
            : 'text-stone-400 dark:text-stone-500 hover:text-[#BE123C] dark:hover:text-[#FB7185]'
        }`}
      >
        <motion.span
          key={isLiked ? 'liked' : 'unliked'}
          initial={prefersReducedMotion ? false : { scale: isLiked ? 0.78 : 1 }}
          animate={
            prefersReducedMotion
              ? undefined
              : isLiked
                ? { scale: [0.78, 1.28, 0.96, 1] }
                : { scale: 1 }
          }
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center"
        >
          <Heart className={`w-3 h-3 ${isLiked ? 'fill-current' : ''}`} />
        </motion.span>
        <span>{count}</span>
      </button>
    );
  }

  if (variant === 'compact') {
    return (
      <motion.button
        type="button"
        onClick={onToggle}
        disabled={isBusy}
        aria-pressed={isLiked}
        aria-label={isLiked ? `いいね済み（${count}件）— クリックで解除` : `この記事にいいねする（現在${count}件）`}
        whileHover={prefersReducedMotion ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        transition={{ duration: 0.14 }}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
          isLiked
            ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C] dark:border-[#881337] dark:bg-[#4C0519]/40 dark:text-[#FDA4AF]'
            : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-stone-300 dark:hover:border-stone-600'
        }`}
      >
        <motion.span
          key={isLiked ? 'liked' : 'unliked'}
          initial={prefersReducedMotion ? false : { scale: isLiked ? 0.72 : 1 }}
          animate={
            prefersReducedMotion
              ? undefined
              : isLiked
                ? { scale: [0.72, 1.32, 0.95, 1] }
                : { scale: 1 }
          }
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center"
        >
          <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
        </motion.span>
        <span>{isLiked ? 'いいね済み' : 'いいね'}</span>
        <span className="font-mono-tabular text-stone-500 dark:text-stone-400">
          {count}
        </span>
      </motion.button>
    );
  }

  if (variant === 'featured') {
    return (
      <motion.button
        type="button"
        onClick={onToggle}
        disabled={isBusy}
        aria-pressed={isLiked}
        aria-label={isLiked ? `いいね済み（${count}件）— クリックで解除` : `この記事にいいねする（現在${count}件）`}
        whileHover={prefersReducedMotion ? undefined : { y: -1 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        transition={{ duration: 0.14 }}
        className={`inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
          isLiked
            ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C] dark:border-[#881337] dark:bg-[#4C0519]/40 dark:text-[#FDA4AF]'
            : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-[#FECDD3] hover:text-[#BE123C] dark:hover:border-[#881337] dark:hover:text-[#FDA4AF]'
        }`}
      >
        <motion.span
          key={isLiked ? 'liked' : 'unliked'}
          initial={prefersReducedMotion ? false : { scale: isLiked ? 0.72 : 1 }}
          animate={
            prefersReducedMotion
              ? undefined
              : isLiked
                ? { scale: [0.72, 1.34, 0.94, 1] }
                : { scale: 1 }
          }
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex items-center"
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </motion.span>
        <span>{isLiked ? 'いいね済み' : 'いいね'}</span>
        <span
          aria-hidden="true"
          className="text-stone-300 dark:text-stone-600 font-normal"
        >
          ·
        </span>
        <span className="font-mono-tabular">{count}</span>
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      disabled={isBusy}
      aria-pressed={isLiked}
      aria-label={isLiked ? `いいね済み（${count}件）— クリックで解除` : `この記事にいいねする（現在${count}件）`}
      whileHover={prefersReducedMotion ? undefined : { y: -1 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14 }}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
        isLiked
          ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C] dark:border-[#881337] dark:bg-[#4C0519]/40 dark:text-[#FDA4AF]'
          : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-stone-300 dark:hover:border-stone-700'
      }`}
    >
      <motion.span
        key={isLiked ? 'liked' : 'unliked'}
        initial={prefersReducedMotion ? false : { scale: isLiked ? 0.72 : 1 }}
        animate={
          prefersReducedMotion
            ? undefined
            : isLiked
              ? { scale: [0.72, 1.32, 0.95, 1] }
              : { scale: 1 }
        }
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="inline-flex items-center"
      >
        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
      </motion.span>
      <span>{isLiked ? 'いいね済み' : 'いいね'}</span>
      <span className="font-mono-tabular text-stone-500 dark:text-stone-400">
        {count}
      </span>
    </motion.button>
  );
}

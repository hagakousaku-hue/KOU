import { motion, useReducedMotion } from 'motion/react';

export type BrandLogoLoaderVariant = 'fullscreen' | 'section' | 'media';

interface BrandLogoLoaderProps {
  variant?: BrandLogoLoaderVariant;
  label?: string;
  className?: string;
}

const BRAND_LOGO_SRC = '/assets/aistudio/______________5___1__f4990815.png';

export function BrandLogoLoader({
  variant = 'section',
  label = '読み込み中',
  className = '',
}: BrandLogoLoaderProps) {
  const prefersReducedMotion = useReducedMotion();

  const containerClass =
    variant === 'fullscreen'
      ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-white dark:bg-[#111110]'
      : variant === 'media'
        ? 'relative w-full h-full flex flex-col items-center justify-center bg-white dark:bg-[#161614] overflow-hidden'
        : 'relative w-full min-h-[340px] sm:min-h-[420px] flex flex-col items-center justify-center bg-white dark:bg-[#111110] overflow-hidden';

  const logoSizeClass =
    variant === 'fullscreen'
      ? 'w-56 sm:w-72 md:w-80'
      : variant === 'media'
        ? 'w-24 sm:w-32 max-w-[62%]'
        : 'w-44 sm:w-56';

  const topBarHeightClass =
    variant === 'fullscreen' ? 'h-[3px]' : 'h-[2px]';

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label}
      initial={false}
      exit={{
        opacity: 0,
        transition: { duration: prefersReducedMotion ? 0.05 : 0.28, ease: 'easeOut' },
      }}
      className={`${containerClass} ${className}`}
    >
      {/* Top cobalt-navy hairline sweep */}
      <div
        aria-hidden="true"
        className={`absolute top-0 left-0 right-0 ${topBarHeightClass} bg-stone-100 dark:bg-stone-900 overflow-hidden`}
      >
        {prefersReducedMotion ? (
          <div className="w-full h-full bg-[#0B1C63] dark:bg-[#93C5FD]" />
        ) : (
          <motion.div
            initial={{ scaleX: 0, opacity: 0.9 }}
            animate={{
              scaleX: [0, 1, 1, 0],
              opacity: [0.85, 1, 1, 0.7],
            }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              times: [0, 0.45, 0.72, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ transformOrigin: 'left center' }}
            className="w-full h-full bg-gradient-to-r from-[#0B1C63] via-[#1E40AF] to-[#0B1C63] dark:from-[#60A5FA] dark:via-[#93C5FD] dark:to-[#60A5FA]"
          />
        )}
      </div>

      {/* Centered rhythmic KOU Gadget logo reveal */}
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.975 }}
        animate={
          prefersReducedMotion
            ? { opacity: 1, scale: 1 }
            : {
                opacity: [0.08, 1, 1, 0.08, 1],
                scale: [0.975, 1, 1, 0.985, 1],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0.01 }
            : {
                duration: 2.2,
                repeat: Infinity,
                times: [0, 0.24, 0.48, 0.68, 1],
                ease: [0.22, 1, 0.36, 1],
              }
        }
        className="flex items-center justify-center px-6"
      >
        <img
          src={BRAND_LOGO_SRC}
          alt="KOU Gadget"
          referrerPolicy="no-referrer"
          className={`${logoSizeClass} h-auto object-contain select-none dark:brightness-125`}
        />
      </motion.div>

      <span className="sr-only">{label}</span>
    </motion.div>
  );
}

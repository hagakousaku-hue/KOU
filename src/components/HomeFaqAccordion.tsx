import { useId, useRef, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useResolvedMediaSrc } from '../lib/media';
import {
  DEFAULT_FAQ_ITEMS,
  DEFAULT_SITE_SETTINGS,
  type FaqBackgroundTone,
  type FaqItem,
} from '../types/blog';

export const FAQ_DARK_SCRIM_CLASS: Record<number, string> = {
  0: 'bg-[#111110]/0',
  10: 'bg-[#111110]/10',
  20: 'bg-[#111110]/20',
  30: 'bg-[#111110]/30',
  40: 'bg-[#111110]/40',
  50: 'bg-[#111110]/50',
  60: 'bg-[#111110]/60',
  70: 'bg-[#111110]/70',
  80: 'bg-[#111110]/80',
  90: 'bg-[#111110]/90',
};

export const FAQ_LIGHT_SCRIM_CLASS: Record<number, string> = {
  0: 'bg-white/0',
  10: 'bg-white/10',
  20: 'bg-white/20',
  30: 'bg-white/30',
  40: 'bg-white/40',
  50: 'bg-white/50',
  60: 'bg-white/60',
  70: 'bg-white/70',
  80: 'bg-white/80',
  90: 'bg-white/90',
};

export function resolveFaqScrimClass(
  tone: FaqBackgroundTone,
  overlay: number,
): string {
  const snapped = Math.min(90, Math.max(0, Math.round(overlay / 10) * 10));
  return tone === 'light'
    ? FAQ_LIGHT_SCRIM_CLASS[snapped] ?? 'bg-white/50'
    : FAQ_DARK_SCRIM_CLASS[snapped] ?? 'bg-[#111110]/50';
}

interface HomeFaqAccordionProps {
  items?: FaqItem[];
  backgroundImage?: string;
  backgroundTone?: FaqBackgroundTone;
  backgroundOverlay?: number;
  backgroundParallax?: boolean;
  onOpenContact?: () => void;
}

export function HomeFaqAccordion({
  items,
  backgroundImage = DEFAULT_SITE_SETTINGS.faqBackgroundImage,
  backgroundTone = DEFAULT_SITE_SETTINGS.faqBackgroundTone,
  backgroundOverlay = DEFAULT_SITE_SETTINGS.faqBackgroundOverlay,
  backgroundParallax = DEFAULT_SITE_SETTINGS.faqBackgroundParallax,
  onOpenContact,
}: HomeFaqAccordionProps) {
  const baseId = useId();
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [bgFailedSrc, setBgFailedSrc] = useState<string | null>(null);

  const { resolvedSrc: resolvedBgSrc, hasError: mediaError } =
    useResolvedMediaSrc(backgroundImage.trim());

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const parallaxActive = Boolean(backgroundParallax && !prefersReducedMotion);
  const backgroundY = useTransform(
    scrollYProgress,
    [0, 1],
    parallaxActive ? [-72, 72] : [0, 0],
  );

  const faqList = items ?? DEFAULT_FAQ_ITEMS;
  if (faqList.length === 0) return null;

  const hasBackground = Boolean(
    backgroundImage.trim() &&
      resolvedBgSrc &&
      !mediaError &&
      bgFailedSrc !== resolvedBgSrc,
  );
  const isDarkHeading = hasBackground && backgroundTone === 'dark';
  const scrimClass = resolveFaqScrimClass(backgroundTone, backgroundOverlay);

  const toggleItem = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section
      ref={sectionRef}
      id="faq"
      aria-label="よくある質問"
      className={`relative w-full overflow-hidden border-t border-stone-200/70 dark:border-stone-800/70 ${
        hasBackground
          ? 'py-20 sm:py-24'
          : 'py-16 sm:py-20 bg-white dark:bg-[#141413]'
      }`}
    >
      {hasBackground && (
        <>
          <motion.div
            aria-hidden="true"
            style={{ y: backgroundY }}
            className="absolute -inset-y-24 inset-x-0 pointer-events-none select-none will-change-transform"
          >
            <img
              src={resolvedBgSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBgFailedSrc(resolvedBgSrc)}
              className="w-full h-full object-cover object-center scale-105"
            />
          </motion.div>
          <div
            aria-hidden="true"
            className={`absolute inset-0 pointer-events-none ${scrimClass}`}
          />
        </>
      )}

      <div className="relative z-10 max-w-[1140px] mx-auto px-4 sm:px-6">
        <div className="text-center mb-10">
          <h2
            className={`text-xl sm:text-2xl font-bold tracking-tight ${
              hasBackground
                ? isDarkHeading
                  ? 'text-white'
                  : 'text-[#222222]'
                : 'text-[#222222] dark:text-[#F2F0EB]'
            }`}
          >
            Q&amp;A
          </h2>
          <p
            className={`text-xs mt-1 ${
              hasBackground
                ? isDarkHeading
                  ? 'text-white/80'
                  : 'text-stone-700'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            よくある質問
          </p>
          <div
            aria-hidden="true"
            className={`w-8 h-px mx-auto mt-3.5 ${
              hasBackground
                ? isDarkHeading
                  ? 'bg-white/60'
                  : 'bg-stone-600'
                : 'bg-stone-400 dark:bg-stone-500'
            }`}
          />
        </div>

        <div
          className={`max-w-2xl mx-auto overflow-hidden ${
            hasBackground
              ? 'rounded-xl border border-white/30 dark:border-stone-700/70 bg-white/92 dark:bg-[#161614]/90 backdrop-blur-md shadow-sm divide-y divide-stone-200/80 dark:divide-stone-800/80'
              : 'border-y border-stone-200/80 dark:border-stone-800/80 divide-y divide-stone-200/80 dark:divide-stone-800/80'
          }`}
        >
          {faqList.map((item, idx) => {
            const isOpen = openIndex === idx;
            const buttonId = `${baseId}-btn-${idx}`;
            const panelId = `${baseId}-panel-${idx}`;

            return (
              <div key={`${idx}-${item.question}`}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(idx)}
                    className={`w-full min-h-[56px] py-4 px-4 sm:px-6 flex items-center justify-between gap-4 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E40AF] transition-colors ${
                      hasBackground
                        ? 'hover:bg-white/60 dark:hover:bg-stone-800/50'
                        : 'hover:bg-stone-50/80 dark:hover:bg-stone-900/50'
                    }`}
                  >
                    <span className="flex items-start gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className="text-sm font-bold text-[#1E40AF] dark:text-[#93C5FD] shrink-0 pt-px"
                      >
                        Q
                      </span>
                      <span className="text-sm sm:text-[15px] font-semibold leading-snug text-[#222222] dark:text-[#F2F0EB] group-hover:text-[#1E40AF] dark:group-hover:text-[#93C5FD] transition-colors">
                        {item.question}
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-4 h-4 text-stone-400 dark:text-stone-500 shrink-0 ${
                        prefersReducedMotion
                          ? ''
                          : 'transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
                      } ${isOpen ? 'rotate-180 text-[#1E40AF] dark:text-[#93C5FD]' : ''}`}
                    />
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  aria-hidden={!isOpen}
                  className={`grid ${
                    prefersReducedMotion
                      ? ''
                      : 'transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
                  } ${isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                >
                  <div className="overflow-hidden">
                    <div className="pb-5 pt-1 pl-4 sm:pl-6 pr-8 sm:pr-10 flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="text-sm font-bold text-stone-400 dark:text-stone-500 shrink-0 pt-px"
                      >
                        A
                      </span>
                      <div className="text-[13px] sm:text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                        <p className="whitespace-pre-line">{item.answer}</p>
                        {item.hasContactLink && onOpenContact && (
                          <button
                            type="button"
                            onClick={onOpenContact}
                            tabIndex={isOpen ? 0 : -1}
                            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD] hover:underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                          >
                            <span>お問い合わせページへ</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

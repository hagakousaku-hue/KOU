import { useId, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { DEFAULT_FAQ_ITEMS, type FaqItem } from '../types/blog';

interface HomeFaqAccordionProps {
  items?: FaqItem[];
  onOpenContact?: () => void;
}

export function HomeFaqAccordion({
  items,
  onOpenContact,
}: HomeFaqAccordionProps) {
  const baseId = useId();
  const prefersReducedMotion = useReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqList = items ?? DEFAULT_FAQ_ITEMS;
  if (faqList.length === 0) return null;

  const toggleItem = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section
      id="faq"
      aria-label="よくある質問"
      className="mt-12 pt-10 sm:mt-16 sm:pt-14 border-t border-stone-200/70 dark:border-stone-800/70"
    >
      <div className="text-center mb-7 sm:mb-10">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
          Q&amp;A
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
          よくある質問
        </p>
        <div
          aria-hidden="true"
          className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
        />
      </div>

      <div className="max-w-2xl mx-auto border-y border-stone-200/80 dark:border-stone-800/80 divide-y divide-stone-200/80 dark:divide-stone-800/80">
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
                  className="w-full min-h-[56px] py-4 px-2 sm:px-3 flex items-center justify-between gap-4 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E40AF] transition-colors hover:bg-stone-50/80 dark:hover:bg-stone-900/50"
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
                  <div className="pb-4 sm:pb-5 pt-1 pl-2 sm:pl-3 pr-3 sm:pr-8 flex items-start gap-2.5 sm:gap-3">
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
    </section>
  );
}

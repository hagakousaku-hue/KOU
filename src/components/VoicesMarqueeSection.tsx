import { useMemo, useState, type CSSProperties } from 'react';
import { ArrowRight, ExternalLink, MessageSquareQuote, Tag } from 'lucide-react';
import { useResolvedMediaSrc } from '../lib/media';
import type { VoiceItem } from '../types/blog';

interface VoicesMarqueeSectionProps {
  voices: VoiceItem[];
  onOpenContact?: () => void;
  className?: string;
}

function VoiceAvatar({ src, name }: { src: string; name: string }) {
  const { resolvedSrc } = useResolvedMediaSrc(src);
  const [imgFailed, setImgFailed] = useState(false);

  const initials = useMemo(() => {
    const clean = name.trim();
    if (!clean) return 'V';
    return clean.slice(0, 1).toUpperCase();
  }, [name]);

  if (resolvedSrc && !imgFailed) {
    return (
      <img
        src={resolvedSrc}
        alt={name}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="w-11 h-11 rounded-full object-cover shrink-0 border border-stone-200/80 dark:border-stone-700/80 bg-stone-100 dark:bg-stone-800"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-11 h-11 rounded-full shrink-0 border border-stone-200/80 dark:border-stone-700/80 bg-stone-100 dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] flex items-center justify-center text-sm font-bold"
    >
      {initials}
    </div>
  );
}

function VoiceCard({
  voice,
  isDuplicate = false,
}: {
  voice: VoiceItem;
  isDuplicate?: boolean;
}) {
  return (
    <article
      aria-hidden={isDuplicate ? true : undefined}
      className="rounded-2xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5 sm:p-6 shadow-[0_8px_28px_-18px_rgba(22,22,20,0.18)] dark:shadow-[0_8px_28px_-18px_rgba(0,0,0,0.65)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <VoiceAvatar src={voice.avatarImage} name={voice.name} />
          <div className="min-w-0">
            <h3 className="text-sm font-bold leading-snug text-[#222222] dark:text-[#F2F0EB] truncate">
              {voice.name}
            </h3>
            {voice.role && (
              <p className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 leading-snug truncate mt-0.5">
                {voice.role}
              </p>
            )}
            {voice.subText && (
              <p className="text-[11px] font-mono-tabular text-stone-400 dark:text-stone-500 leading-snug truncate mt-0.5">
                {voice.subText}
              </p>
            )}
          </div>
        </div>

        {voice.socialUrl && (
          <a
            href={voice.socialUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isDuplicate ? -1 : undefined}
            aria-label={`${voice.name} のリンクを開く`}
            className="w-8 h-8 rounded-full border border-stone-200/80 dark:border-stone-700/80 bg-stone-50 dark:bg-stone-900 text-stone-500 dark:text-stone-400 hover:text-[#1E40AF] dark:hover:text-[#93C5FD] hover:border-[#1E40AF]/40 dark:hover:border-[#93C5FD]/40 flex items-center justify-center shrink-0 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      <p className="mt-4 text-[13px] sm:text-sm leading-relaxed text-[#222222] dark:text-[#E7E5E0] whitespace-pre-line">
        {voice.comment}
      </p>

      {voice.tags.length > 0 && (
        <div className="mt-4 pt-3.5 border-t border-stone-100 dark:border-stone-800/80 flex flex-wrap items-center gap-2">
          {voice.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-md border border-stone-200/90 dark:border-stone-700/80 bg-stone-50 dark:bg-stone-900/70 px-2.5 py-1 text-[11px] font-medium text-stone-600 dark:text-stone-300"
            >
              <Tag className="w-3 h-3 text-stone-400 dark:text-stone-500 shrink-0" />
              <span>{tag}</span>
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

function buildColumnPool(items: VoiceItem[], minCount = 3): VoiceItem[] {
  if (items.length === 0) return [];
  const pool: VoiceItem[] = [];
  while (pool.length < minCount) {
    pool.push(...items);
  }
  return pool;
}

export function VoicesMarqueeSection({
  voices,
  onOpenContact,
  className = '',
}: VoicesMarqueeSectionProps) {
  const { leftPool, rightPool, mobilePool } = useMemo(() => {
    if (voices.length === 0) {
      return { leftPool: [], rightPool: [], mobilePool: [] };
    }
    const leftBase = voices.filter((_, idx) => idx % 2 === 0);
    const rightBase = voices.filter((_, idx) => idx % 2 === 1);
    const effectiveRightBase =
      rightBase.length > 0 ? rightBase : [...voices].reverse();

    return {
      leftPool: buildColumnPool(leftBase, 3),
      rightPool: buildColumnPool(effectiveRightBase, 3),
      mobilePool: buildColumnPool(voices, 4),
    };
  }, [voices]);

  const leftDurationSec = Math.max(26, leftPool.length * 9);
  const rightDurationSec = Math.max(30, rightPool.length * 9.5);
  const mobileDurationSec = Math.max(28, mobilePool.length * 8.5);

  return (
    <section
      id="voices"
      aria-label="読者の声"
      className={`mt-12 pt-10 sm:mt-16 sm:pt-14 border-t border-stone-200/70 dark:border-stone-800/70 ${className}`.trim()}
    >
      <div className="text-center mb-7 sm:mb-10">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
          Voices
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
          読者の声
        </p>
        <div
          aria-hidden="true"
          className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
        />
      </div>

      {voices.length === 0 ? (
        <div className="max-w-xl mx-auto rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/70 dark:bg-[#161614] px-6 py-10 text-center">
          <div className="w-11 h-11 rounded-full bg-white dark:bg-[#181816] border border-stone-200/80 dark:border-stone-700/80 mx-auto flex items-center justify-center text-[#161614] dark:text-[#F2F0EB]">
            <MessageSquareQuote className="w-5 h-5" />
          </div>
          <p className="mt-4 text-sm font-bold text-[#222222] dark:text-[#F2F0EB]">
            読者の声
          </p>
          <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            読者のみなさんからの感想・レビューを掲載予定です。
          </p>
          {onOpenContact && (
            <button
              type="button"
              onClick={onOpenContact}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
            >
              <span>感想を送る（お問い合わせ）</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop / Tablet: 2-column opposing vertical infinite scroll */}
          <div className="hidden md:block voices-marquee-viewport h-[620px]">
            <div className="grid grid-cols-2 gap-6 lg:gap-7 h-full px-1">
              <div className="voices-marquee-column overflow-hidden">
                <div
                  className="voices-marquee-track voices-marquee-track--up"
                  style={
                    {
                      '--voices-duration': `${leftDurationSec}s`,
                    } as CSSProperties
                  }
                >
                  <div className="flex flex-col gap-6 pb-6">
                    {leftPool.map((voice, idx) => (
                      <VoiceCard
                        key={`left-a-${voice.id}-${idx}`}
                        voice={voice}
                        isDuplicate={false}
                      />
                    ))}
                  </div>
                  <div className="flex flex-col gap-6 pb-6 voices-marquee-duplicate">
                    {leftPool.map((voice, idx) => (
                      <VoiceCard
                        key={`left-b-${voice.id}-${idx}`}
                        voice={voice}
                        isDuplicate={true}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="voices-marquee-column overflow-hidden">
                <div
                  className="voices-marquee-track voices-marquee-track--down"
                  style={
                    {
                      '--voices-duration': `${rightDurationSec}s`,
                    } as CSSProperties
                  }
                >
                  <div className="flex flex-col gap-6 pb-6">
                    {rightPool.map((voice, idx) => (
                      <VoiceCard
                        key={`right-a-${voice.id}-${idx}`}
                        voice={voice}
                        isDuplicate={false}
                      />
                    ))}
                  </div>
                  <div className="flex flex-col gap-6 pb-6 voices-marquee-duplicate">
                    {rightPool.map((voice, idx) => (
                      <VoiceCard
                        key={`right-b-${voice.id}-${idx}`}
                        voice={voice}
                        isDuplicate={true}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile: Single-column smooth upward vertical scroll */}
          <div className="md:hidden voices-marquee-viewport voices-marquee-column h-[520px]">
            <div
              className="voices-marquee-track voices-marquee-track--up"
              style={
                {
                  '--voices-duration': `${mobileDurationSec}s`,
                } as CSSProperties
              }
            >
              <div className="flex flex-col gap-4 pb-4">
                {mobilePool.map((voice, idx) => (
                  <VoiceCard
                    key={`mob-a-${voice.id}-${idx}`}
                    voice={voice}
                    isDuplicate={false}
                  />
                ))}
              </div>
              <div className="flex flex-col gap-4 pb-4 voices-marquee-duplicate">
                {mobilePool.map((voice, idx) => (
                  <VoiceCard
                    key={`mob-b-${voice.id}-${idx}`}
                    voice={voice}
                    isDuplicate={true}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

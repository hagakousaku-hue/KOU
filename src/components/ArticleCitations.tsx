import { ExternalLink, Quote } from 'lucide-react';
import type { ArticleCitation } from '../types/blog';

interface ArticleCitationsProps {
  citations?: ArticleCitation[];
}

function getSafeCitationUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function ArticleCitations({ citations = [] }: ArticleCitationsProps) {
  const validCitations = citations
    .map((item) => ({
      source: item.source.trim(),
      url: getSafeCitationUrl(item.url) ?? '',
      quote: item.quote.trim(),
    }))
    .filter((item) => item.source.length > 0 || item.url.length > 0 || item.quote.length > 0);

  if (validCitations.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="引用・参考文献"
      className="mt-10 pt-7 border-t border-stone-200/80 dark:border-stone-800/80"
    >
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Quote
            className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD] shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-base font-bold text-[#161614] dark:text-[#F2F0EB]">
            引用・参考文献
          </h2>
        </div>
        <span className="text-[11px] font-mono-tabular text-stone-400 dark:text-stone-500">
          {validCitations.length}件
        </span>
      </div>

      <ol className="divide-y divide-stone-200/70 dark:divide-stone-800/70 rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/50 dark:bg-stone-900/40 px-4 sm:px-5">
        {validCitations.map((citation, index) => {
          const indexLabel = String(index + 1).padStart(2, '0');
          const linkLabel = citation.source || citation.url;

          return (
            <li key={`${indexLabel}-${citation.source}-${citation.url}`} className="py-3.5 first:pt-4 last:pb-4">
              <div className="flex items-start gap-3">
                <span className="text-[11px] font-mono-tabular text-stone-400 dark:text-stone-500 pt-0.5 shrink-0 select-none">
                  {indexLabel}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {citation.quote && (
                    <p className="text-xs sm:text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                      「{citation.quote}」
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {citation.url ? (
                      <a
                        href={citation.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] dark:text-[#93C5FD] hover:underline break-all"
                      >
                        <span>{linkLabel}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="text-xs font-medium text-[#161614] dark:text-[#F2F0EB]">
                        {citation.source}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

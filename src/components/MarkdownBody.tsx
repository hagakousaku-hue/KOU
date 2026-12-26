import { Children, isValidElement, useEffect, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, ImageOff } from 'lucide-react';
import { useResolvedMediaSrc } from '../lib/media';
import { extractYouTubeVideoId } from '../lib/youtube';
import { BrandLogoLoader } from './BrandLogoLoader';
import { YouTubeEmbed } from './YouTubeEmbed';

interface MarkdownBodyProps {
  content: string;
  headingIdPrefix?: string;
  headingScrollMarginClass?: string;
  withCopyButton?: boolean;
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return extractText(
      (node as { props?: { children?: ReactNode } }).props?.children,
    );
  }
  return '';
}

function CopyBox({ rawText }: { rawText: string }) {
  const [copied, setCopied] = useState(false);

  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\n$/, '');
  const lines = normalized.split('\n');
  let label = 'こちらをコピーしてお使いください';
  let body = normalized;

  if (lines[0]?.startsWith('@title:')) {
    const customLabel = lines[0].slice('@title:'.length).trim();
    if (customLabel) label = customLabel;
    body = lines.slice(1).join('\n').replace(/^\n+/, '');
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="not-prose my-6 rounded-xl border border-stone-200/90 dark:border-stone-700/80 bg-stone-50/85 dark:bg-stone-900/60 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-stone-200/70 dark:border-stone-800/80 flex items-center justify-between gap-3 bg-white/60 dark:bg-stone-900/80">
        <span className="text-xs font-semibold text-stone-600 dark:text-stone-300 truncate">
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`${label}をコピー`}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-[#161614] dark:text-[#F2F0EB] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400">コピーしました</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>コピー</span>
            </>
          )}
        </button>
      </div>
      <div className="px-4 py-3.5 text-sm leading-relaxed text-[#222222] dark:text-[#F2F0EB] whitespace-pre-wrap break-words font-mono-tabular select-all">
        {body}
      </div>
    </div>
  );
}

function CodeBlockWithCopy({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const textContent = extractText(children);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="relative group my-6">
      <button
        type="button"
        onClick={handleCopy}
        aria-label="コードをコピー"
        className="absolute right-3 top-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-stone-800 text-stone-200 hover:bg-stone-700 border border-stone-700 transition-colors cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>コピー済</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            <span>コピー</span>
          </>
        )}
      </button>
      <pre>{children}</pre>
    </div>
  );
}

function MarkdownInlineImage({
  src,
  alt,
  title,
}: {
  src?: string;
  alt?: string;
  title?: string;
}) {
  const { resolvedSrc, isLoading, hasError } = useResolvedMediaSrc(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  useEffect(() => {
    setFailedSrc(null);
  }, [src, resolvedSrc]);
  const caption = (title || alt || '').trim();
  const imgFailed = Boolean(resolvedSrc && failedSrc === resolvedSrc);

  if (isLoading) {
    return (
      <span className="block my-7 h-56 rounded-xl border border-stone-200/80 dark:border-stone-800/80 overflow-hidden">
        <BrandLogoLoader
          variant="media"
          label={caption || '画像を読み込んでいます'}
        />
      </span>
    );
  }

  if (!resolvedSrc || hasError || imgFailed) {
    return (
      <span className="my-7 flex flex-col items-center justify-center gap-2 rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-stone-50 dark:bg-stone-900/60 py-10 px-4 text-xs text-stone-500 dark:text-stone-400">
        <ImageOff className="w-5 h-5" />
        <span>{caption || '画像を読み込めませんでした'}</span>
      </span>
    );
  }

  return (
    <span className="block my-7">
      <img
        key={resolvedSrc}
        src={resolvedSrc}
        alt={caption}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(resolvedSrc)}
        className="w-full max-h-[580px] object-contain mx-auto rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/70 dark:bg-stone-900/40"
      />
      {caption && caption !== '画像' && caption !== '記事内の画像' && (
        <span className="block mt-2 text-xs text-stone-500 dark:text-stone-400 text-center">
          {caption}
        </span>
      )}
    </span>
  );
}

export function safeMarkdownUrlTransform(url: string): string {
  const trimmed = url.trim();
  if (
    trimmed.startsWith('media://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('src/assets/') ||
    trimmed.startsWith('assets/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

export function MarkdownBody({
  content,
  headingIdPrefix = 'sec',
  headingScrollMarginClass = 'scroll-mt-24',
  withCopyButton = false,
}: MarkdownBodyProps) {
  let headingCounter = 0;
  const nextHeadingId = () => {
    headingCounter += 1;
    return `${headingIdPrefix}-${headingCounter}`;
  };

  return (
    <div className="editorial-prose text-[#1E1E1B] dark:text-[#E5E2DC]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeMarkdownUrlTransform}
        components={{
          h2: ({ children }) => (
            <h2 id={nextHeadingId()} className={headingScrollMarginClass}>
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 id={nextHeadingId()} className={headingScrollMarginClass}>
              {children}
            </h3>
          ),
          p: ({ children }) => {
            const meaningful = Children.toArray(children).filter(
              (child) => !(typeof child === 'string' && child.trim() === ''),
            );
            if (meaningful.length === 1 && isValidElement(meaningful[0])) {
              const linkProps = meaningful[0].props as {
                href?: unknown;
                children?: ReactNode;
              };
              if (typeof linkProps.href === 'string') {
                const videoId = extractYouTubeVideoId(linkProps.href);
                if (videoId) {
                  const linkText = extractText(linkProps.children).trim();
                  const caption =
                    linkText && linkText !== linkProps.href.trim()
                      ? linkText
                      : undefined;
                  return <YouTubeEmbed videoId={videoId} caption={caption} variant="article" />;
                }
              }
            }
            return <p>{children}</p>;
          },
          a: ({ href, children }) => {
            const url = typeof href === 'string' ? href.trim() : '';
            const isExternal =
              url.startsWith('https://') || url.startsWith('http://');
            if (isExternal) {
              return (
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            }
            return <a href={url}>{children}</a>;
          },
          img: ({ src, alt, title }) => (
            <MarkdownInlineImage src={src} alt={alt} title={title} />
          ),
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
          pre: ({ children }) => {
            const firstChild = Children.toArray(children)[0];
            if (isValidElement(firstChild)) {
              const codeProps = firstChild.props as {
                className?: unknown;
                children?: ReactNode;
              };
              if (
                typeof codeProps.className === 'string' &&
                codeProps.className.split(/\s+/).includes('language-copy')
              ) {
                return <CopyBox rawText={extractText(codeProps.children)} />;
              }
            }
            return withCopyButton ? (
              <CodeBlockWithCopy>{children}</CodeBlockWithCopy>
            ) : (
              <pre>{children}</pre>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

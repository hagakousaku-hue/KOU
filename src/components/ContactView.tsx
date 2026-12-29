import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Mail } from 'lucide-react';
import type { VoiceItem } from '../types/blog';
import { VoicesMarqueeSection } from './VoicesMarqueeSection';

interface ContactViewProps {
  contactFormSetting: string;
  voices?: VoiceItem[];
  onBackHome: () => void;
}

const DEFAULT_FORMRUN_ID = '@kou-g8t43j6TvS3W4Hqb7JtP';
const FORMRUN_EMBED_SCRIPT_SRC = 'https://sdk.form.run/js/v2/embed.js';

export function resolveFormrunId(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return DEFAULT_FORMRUN_ID;
  if (/^@[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }
  const attrMatch = trimmed.match(/data-formrun-form=["'](@[a-zA-Z0-9_-]+)["']/);
  if (attrMatch?.[1]) {
    return attrMatch[1];
  }
  const urlMatch = trimmed.match(/form\.run\/(?:embed\/)?(@[a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  return DEFAULT_FORMRUN_ID;
}

export function resolveFormrunDirectUrl(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (
    (trimmed.startsWith('https://') || trimmed.startsWith('http://')) &&
    !trimmed.includes('data-formrun-form')
  ) {
    return trimmed;
  }
  return `https://form.run/${resolveFormrunId(trimmed)}`;
}

export function ContactView({
  contactFormSetting,
  voices = [],
  onBackHome,
}: ContactViewProps) {
  const formId = useMemo(
    () => resolveFormrunId(contactFormSetting),
    [contactFormSetting],
  );
  const directUrl = useMemo(
    () => resolveFormrunDirectUrl(contactFormSetting),
    [contactFormSetting],
  );

  const embedContainerRef = useRef<HTMLDivElement | null>(null);
  const [embedReady, setEmbedReady] = useState(false);
  const [embedTimedOut, setEmbedTimedOut] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    setEmbedReady(false);
    setEmbedTimedOut(false);

    const container = embedContainerRef.current;
    if (container) {
      container.innerHTML = '';
      delete container.dataset.rendered;
    }

    const handleFormrunMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://form.run') return;
      try {
        const parsed =
          typeof event.data === 'string'
            ? (JSON.parse(event.data) as { height?: unknown })
            : (event.data as { height?: unknown });
        if (parsed && typeof parsed.height === 'number' && parsed.height > 0) {
          setEmbedReady(true);
          setEmbedTimedOut(false);
        }
      } catch {
        // Ignore non-JSON messages
      }
    };

    window.addEventListener('message', handleFormrunMessage);

    // Remove previous SDK script tags so embed.js executes its DOM scan cleanly on SPA mount
    document
      .querySelectorAll(`script[src^="${FORMRUN_EMBED_SCRIPT_SRC}"]`)
      .forEach((node) => node.remove());

    const script = document.createElement('script');
    script.src = FORMRUN_EMBED_SCRIPT_SRC;
    script.async = true;
    script.onerror = () => {
      setEmbedTimedOut(true);
    };
    document.body.appendChild(script);

    const fallbackTimer = window.setTimeout(() => {
      setEmbedTimedOut(true);
    }, 3200);

    return () => {
      window.removeEventListener('message', handleFormrunMessage);
      window.clearTimeout(fallbackTimer);
    };
  }, [formId]);

  return (
    <main className="max-w-[1040px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-16 sm:pb-24">
      <div className="pb-4 sm:pb-5 border-b border-stone-200/80 dark:border-stone-800/80">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 min-h-[40px] sm:min-h-0 text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>記事一覧へ戻る</span>
        </button>
      </div>

      <section className="pt-8 max-w-[820px] mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E40AF] dark:text-[#93C5FD]">
            <Mail className="w-3.5 h-3.5" />
            <span>Contact</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1.5 text-[#222222] dark:text-[#F2F0EB]">
            お問い合わせ
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-lg mx-auto leading-relaxed">
            記事のご感想やレビューのご依頼、AI活用・ガジェットに関するご相談などは下記フォームよりお気軽にお送りください。
          </p>
          <div
            aria-hidden="true"
            className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-4"
          />
        </div>

        <div className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-3.5 sm:p-8 shadow-xs">
          {!embedReady && !embedTimedOut && (
            <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
              お問い合わせフォームを読み込んでいます...
            </p>
          )}

          {/* Official formrun embed container */}
          <div className="rounded-lg overflow-hidden bg-white">
            <div
              key={formId}
              ref={embedContainerRef}
              className="formrun-embed"
              data-formrun-form={formId}
              data-formrun-redirect="true"
            />
          </div>

          {!embedReady && embedTimedOut && (
            <div className="mt-2 py-8 px-4 text-center space-y-4">
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                閲覧環境またはフォーム側の埋め込み設定によりページ内表示が制限されている場合は、下のボタンからフォームページを直接開けます。
              </p>
              <a
                href={directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0 px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors"
              >
                <span>お問い合わせフォームを開く</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-stone-200/70 dark:border-stone-800/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left text-xs text-stone-500 dark:text-stone-400">
            <span>フォームが表示されにくい場合は別ページからも送信できます。</span>
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#93C5FD] hover:underline sm:whitespace-nowrap"
            >
              <span>お問い合わせフォームを別タブで開く</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>
      </section>

      <VoicesMarqueeSection voices={voices} />
    </main>
  );
}

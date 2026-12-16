import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ExternalLink,
  ListOrdered,
  Lock,
  LogOut,
  Share2,
} from 'lucide-react';
import type { Article, ArticleCategory, SiteSettings } from '../types/blog';
import { ArticleCitations } from './ArticleCitations';
import { BlogSidebar, extractMarkdownHeadings } from './BlogSidebar';
import { CoverImage } from './CoverImage';
import { LikeButton } from './LikeButton';
import { MarkdownBody } from './MarkdownBody';
import {
  EditorialParallaxFrame,
  EditorialPointerCard,
} from './PointerMotion';

interface ArticleDetailViewProps {
  settings: SiteSettings;
  article: Article;
  allArticles: Article[];
  relatedArticles: Article[];
  isBookmarked: boolean;
  likeCount?: number;
  isLiked?: boolean;
  isLikeBusy?: boolean;
  onBack: () => void;
  onSelectCategory: (cat: ArticleCategory | 'すべて') => void;
  onOpenArticle: (articleId: string) => void;
  onToggleBookmark: (articleId: string) => void;
  onToggleLike?: (articleId: string) => void;
  showScrollProgress?: boolean;
  readerEmail?: string | null;
  onReaderSignOut?: () => void;
}

export function ArticleDetailView({
  settings,
  article,
  allArticles,
  relatedArticles,
  isBookmarked,
  likeCount = 0,
  isLiked = false,
  isLikeBusy = false,
  onBack,
  onSelectCategory,
  onOpenArticle,
  onToggleBookmark,
  onToggleLike,
  showScrollProgress = true,
  readerEmail,
  onReaderSignOut,
}: ArticleDetailViewProps) {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);

  const tocHeadings = useMemo(
    () => extractMarkdownHeadings(article.content),
    [article.content],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, scrollTop / docHeight)));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [article.id]);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(article.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <>
      {showScrollProgress && (
        <div
          aria-hidden="true"
          className="fixed top-16 left-0 right-0 h-[2px] bg-transparent z-20 pointer-events-none"
        >
          <div
            className="h-full bg-[#1E40AF] dark:bg-[#93C5FD] origin-left transition-transform duration-75"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      )}

      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-6 pb-24">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-stone-200/80 dark:border-stone-800/80">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>記事一覧へ戻る</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleLike && (
              <LikeButton
                count={likeCount}
                isLiked={isLiked}
                isBusy={isLikeBusy}
                variant="toolbar"
                onToggle={() => onToggleLike(article.id)}
              />
            )}

            <button
              type="button"
              onClick={() => onToggleBookmark(article.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] hover:border-stone-300 dark:hover:border-stone-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${
                  isBookmarked
                    ? 'fill-[#1E40AF] text-[#1E40AF] dark:fill-[#93C5FD] dark:text-[#93C5FD]'
                    : ''
                }`}
              />
              <span>{isBookmarked ? '保存済み' : '保存'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] hover:border-stone-300 dark:hover:border-stone-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>URLをコピーしました</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>共有</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 2-Column Article Reader + Sticky Sidebar */}
        <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <article className="lg:col-span-8 rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-6 sm:p-10">
            <header>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <button
                  type="button"
                  onClick={() => onSelectCategory(article.category)}
                  className="font-semibold text-[#1E40AF] dark:text-[#93C5FD] hover:underline cursor-pointer"
                >
                  {article.category}
                </button>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{article.publishedAt}</span>
                <span aria-hidden="true">·</span>
                <span>執筆: {article.authorName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">約{article.readingMinutes}分で読めます</span>
                {article.requiresLogin && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                      <Lock className="w-3 h-3" />
                      <span>会員限定記事</span>
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-bold leading-[1.32] tracking-tight mt-4 text-balance text-[#161614] dark:text-[#F2F0EB]">
                {article.title}
              </h1>

              <p className="mt-4 text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                {article.excerpt}
              </p>
            </header>

            {article.requiresLogin && readerEmail && onReaderSignOut && (
              <div className="mt-4 px-3.5 py-2.5 rounded-lg border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>会員ログイン中（{readerEmail}）</span>
                </span>
                <button
                  type="button"
                  onClick={onReaderSignOut}
                  className="inline-flex items-center gap-1 font-semibold text-amber-900 dark:text-amber-200 hover:underline cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>ログアウト</span>
                </button>
              </div>
            )}

            <figure className="my-7">
              <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800/80">
                <CoverImage
                  src={article.coverImage}
                  alt={article.title}
                  category={article.category}
                />
              </div>
              {article.coverCaption && (
                <figcaption className="mt-2.5 text-xs italic text-stone-500 dark:text-stone-400">
                  {article.coverCaption}
                </figcaption>
              )}
            </figure>

            {tocHeadings.length > 0 && (
              <div className="lg:hidden mb-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 p-5">
                <div className="flex items-center gap-2 pb-2.5 border-b border-stone-200/70 dark:border-stone-800/70">
                  <ListOrdered className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
                  <span className="text-xs font-bold text-[#161614] dark:text-[#F2F0EB]">
                    この記事の目次
                  </span>
                </div>
                <nav className="mt-3 space-y-1.5">
                  {tocHeadings.map((h) => (
                    <a
                      key={h.id}
                      href={`#${h.id}`}
                      className={`block text-xs leading-relaxed hover:text-[#1E40AF] ${
                        h.level === 3
                          ? 'pl-3.5 text-stone-500 dark:text-stone-400'
                          : 'font-medium text-stone-700 dark:text-stone-200'
                      }`}
                    >
                      {h.text}
                    </a>
                  ))}
                </nav>
              </div>
            )}

            {article.specs.length > 0 && (
              <section
                aria-label="検証環境・製品スペック"
                className="mb-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 px-5 py-4"
              >
                <h2 className="text-xs font-semibold tracking-wider text-stone-500 dark:text-stone-400 mb-2.5">
                  検証環境・主要スペック
                </h2>
                <dl className="divide-y divide-stone-200/70 dark:divide-stone-800/70 text-xs sm:text-sm">
                  {article.specs.map((spec, idx) => (
                    <div
                      key={`${spec.label}-${idx}`}
                      className="py-2 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-6"
                    >
                      <dt className="text-stone-500 dark:text-stone-400 shrink-0">
                        {spec.label}
                      </dt>
                      <dd className="font-medium text-[#161614] dark:text-[#F2F0EB] sm:text-right font-mono-tabular">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <MarkdownBody
              content={article.content}
              headingIdPrefix="sec"
              headingScrollMarginClass="scroll-mt-24"
              withCopyButton
            />

            {/* Reader Engagement & Share Footer */}
            <section
              aria-label="記事へのリアクション"
              className="mt-8 rounded-lg border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/60 dark:bg-stone-900/40 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="text-xs font-medium text-stone-600 dark:text-stone-400 shrink-0">
                参考になったらリアクション
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {onToggleLike && (
                  <LikeButton
                    count={likeCount}
                    isLiked={isLiked}
                    isBusy={isLikeBusy}
                    variant="compact"
                    onToggle={() => onToggleLike(article.id)}
                  />
                )}

                <button
                  type="button"
                  onClick={() => onToggleBookmark(article.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-stone-300 dark:hover:border-stone-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      isBookmarked
                        ? 'fill-[#1E40AF] text-[#1E40AF] dark:fill-[#93C5FD] dark:text-[#93C5FD]'
                        : ''
                    }`}
                  />
                  <span>{isBookmarked ? '保存済み' : '保存'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-stone-300 dark:hover:border-stone-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {shareCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>コピー済み</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>共有</span>
                    </>
                  )}
                </button>

                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(`${typeof window !== 'undefined' ? window.location.origin : ''}/?post=${encodeURIComponent(article.id)}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Xでシェア</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </section>

            {article.tags.length > 0 && (
              <div className="mt-10 pt-6 border-t border-stone-200/80 dark:border-stone-800/80 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  関連キーワード:
                </span>
                {article.tags.map((tag, index) => (
                  <span key={tag} className="inline-flex items-center gap-2">
                    <span>{tag}</span>
                    {index < article.tags.length - 1 && (
                      <span aria-hidden="true">·</span>
                    )}
                  </span>
                ))}
              </div>
            )}

            {relatedArticles.length > 0 && (
              <section
                aria-label="あわせて読みたい記事"
                className="mt-12 pt-8 border-t border-stone-200/80 dark:border-stone-800/80"
              >
                <h2 className="text-lg font-bold text-[#161614] dark:text-[#F2F0EB] mb-5">
                  あわせて読みたい記事
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {relatedArticles.map((item) => (
                    <EditorialPointerCard key={item.id} className="group">
                      <button
                        type="button"
                        onClick={() => onOpenArticle(item.id)}
                        className="relative block w-full aspect-video rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800/80 cursor-pointer"
                      >
                        <EditorialParallaxFrame>
                          <CoverImage
                            src={item.coverImage}
                            alt={item.title}
                            category={item.category}
                          />
                        </EditorialParallaxFrame>
                      </button>
                      <p className="mt-2.5 text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                        <span>{item.category} · {item.publishedAt}</span>
                        {item.requiresLogin && (
                          <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" aria-label="会員限定" />
                        )}
                      </p>
                      <h3 className="text-sm font-bold leading-snug mt-1 text-[#161614] dark:text-[#F2F0EB]">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(item.id)}
                          className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer line-clamp-2"
                        >
                          {item.title}
                        </button>
                      </h3>
                    </EditorialPointerCard>
                  ))}
                </div>
              </section>
            )}

            <ArticleCitations citations={article.citations ?? []} />
          </article>

          <div className="lg:col-span-4">
            <BlogSidebar
              settings={settings}
              articles={allArticles}
              activeCategory={article.category}
              tocHeadings={tocHeadings}
              onSelectCategory={onSelectCategory}
              onOpenArticle={onOpenArticle}
            />
          </div>
        </div>
      </div>
    </>
  );
}

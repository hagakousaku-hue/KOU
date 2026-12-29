import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { BookOpen, Calendar, ChevronLeft, ChevronRight, Clock, ExternalLink, Folder, Search, X, Youtube } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  extractYouTubeVideoId,
  extractYouTubeVideosFromArticles,
} from '../lib/youtube';
import type {
  Article,
  ArticleCategory,
  DigitalBook,
  FaqItem,
  VoiceItem,
  YouTubeVideoItem,
} from '../types/blog';
import { BrandLogoLoader } from './BrandLogoLoader';
import { CoverImage } from './CoverImage';
import { HomeFaqAccordion } from './HomeFaqAccordion';
import { LikeButton } from './LikeButton';
import {
  EditorialDepthReveal,
  EditorialFloatBadge,
  EditorialParallaxFrame,
  EditorialPointerCard,
} from './PointerMotion';
import { SiteLogoImage } from './SiteLogoImage';
import { VoicesMarqueeSection } from './VoicesMarqueeSection';
import { YouTubeEmbed } from './YouTubeEmbed';

interface StorefrontViewProps {
  articles: Article[];
  isLoading: boolean;
  activeCategory: ArticleCategory | 'すべて';
  isSearchOpen: boolean;
  siteName?: string;
  logoSrc?: string;
  youtubeVideos?: YouTubeVideoItem[];
  youtubeSliderIntervalSec?: number;
  faqItems?: FaqItem[];
  voices?: VoiceItem[];
  digitalBooks?: DigitalBook[];
  socialYoutube?: string;
  likeCounts?: Record<string, number>;
  likedIds?: string[];
  likeBusyIds?: Record<string, boolean>;
  onToggleLike?: (articleId: string) => void;
  onOpenArticle: (articleId: string) => void;
  onOpenDigitalBook?: (book: DigitalBook) => void;
  onCloseSearch: () => void;
  onOpenContact?: () => void;
}

export function StorefrontView({
  articles,
  isLoading,
  activeCategory,
  isSearchOpen,
  siteName = 'KOU Gadget',
  logoSrc,
  youtubeVideos = [],
  youtubeSliderIntervalSec = 5,
  faqItems,
  voices = [],
  digitalBooks = [],
  socialYoutube = '',
  likeCounts = {},
  likedIds = [],
  likeBusyIds = {},
  onToggleLike,
  onOpenArticle,
  onOpenDigitalBook,
  onCloseSearch,
  onOpenContact,
}: StorefrontViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [heroTab, setHeroTab] = useState<'new' | 'popular'>('new');
  const [searchQuery, setSearchQuery] = useState('');
  const [ytSlideIndex, setYtSlideIndex] = useState(0);
  const [ytSlideDirection, setYtSlideDirection] = useState<1 | -1>(1);
  const [ytHoverPaused, setYtHoverPaused] = useState(false);
  const [ytPlayingVideoId, setYtPlayingVideoId] = useState<string | null>(null);

  const leadArticle = useMemo(() => {
    if (articles.length === 0) return null;
    const featured = articles.filter((a) => a.isFeatured);
    if (featured.length > 0) {
      return [...featured].sort((a, b) => {
        const updatedDiff = (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
        if (updatedDiff !== 0) return updatedDiff;
        return b.publishedAt.localeCompare(a.publishedAt);
      })[0];
    }
    return articles[0];
  }, [articles]);

  const rightNewArticles = useMemo(() => {
    if (!leadArticle) return [];
    return articles.filter((a) => a.id !== leadArticle.id).slice(0, 3);
  }, [articles, leadArticle]);

  const rightPopularArticles = useMemo(() => {
    return [...articles]
      .sort((a, b) => {
        const likesDiff = (likeCounts[b.id] ?? 0) - (likeCounts[a.id] ?? 0);
        if (likesDiff !== 0) return likesDiff;
        const featuredDiff = Number(b.isFeatured) - Number(a.isFeatured);
        if (featuredDiff !== 0) return featuredDiff;
        const updatedDiff = (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
        if (updatedDiff !== 0) return updatedDiff;
        return b.publishedAt.localeCompare(a.publishedAt);
      })
      .slice(0, 3);
  }, [articles, likeCounts]);

  const activeRightList =
    heroTab === 'new' ? rightNewArticles : rightPopularArticles;

  const categoryArticles = useMemo(() => {
    if (activeCategory === 'すべて') return articles;
    return articles.filter((a) => a.category === activeCategory);
  }, [articles, activeCategory]);

  const monthlyArticles = useMemo(
    () => articles.filter((a) => Boolean(a.isMonthly)),
    [articles],
  );

  const renderMonthlyCard = (article: Article, isDuplicate = false) => (
    <EditorialPointerCard
      className={
        monthlyArticles.length >= 4
          ? 'group w-[268px] sm:w-[310px] shrink-0 pr-6 sm:pr-7'
          : 'group'
      }
    >
      <div aria-hidden={isDuplicate ? true : undefined}>
        <div className="relative">
          <button
            type="button"
            tabIndex={isDuplicate ? -1 : undefined}
            onClick={() => onOpenArticle(article.id)}
            className="relative block w-full aspect-video overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
          >
            <EditorialParallaxFrame>
              <CoverImage
                src={article.coverImage}
                alt={article.title}
                category={article.category}
              />
            </EditorialParallaxFrame>
          </button>

          <EditorialFloatBadge className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-[#161614]/82 text-[#F8F7F4]">
            <Calendar className="w-3 h-3 shrink-0" />
            <span>月刊</span>
          </EditorialFloatBadge>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
          <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#93C5FD]">
            {article.category ? (
              <>
                <Folder className="w-3 h-3" />
                <span>{article.category}</span>
              </>
            ) : (
              <>
                <Calendar className="w-3 h-3" />
                <span>月刊</span>
              </>
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-400 dark:text-stone-500">
            <Clock className="w-3.5 h-3.5" />
            <span>{article.publishedAt}</span>
          </span>
          {onToggleLike && !isDuplicate && (
            <>
              <span aria-hidden="true">·</span>
              <LikeButton
                count={likeCounts[article.id] ?? 0}
                isLiked={likedIds.includes(article.id)}
                isBusy={Boolean(likeBusyIds[article.id])}
                onToggle={() => onToggleLike(article.id)}
                variant="inline"
              />
            </>
          )}
        </div>

        <h3 className="text-base font-bold leading-snug mt-1.5 text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
          <button
            type="button"
            tabIndex={isDuplicate ? -1 : undefined}
            onClick={() => onOpenArticle(article.id)}
            className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
          >
            {article.title}
          </button>
        </h3>

        {article.subtitle && (
          <p className="mt-1 text-xs font-medium text-stone-600 dark:text-stone-300 leading-snug line-clamp-1">
            {article.subtitle}
          </p>
        )}

        {article.excerpt && (
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
            {article.excerpt}
          </p>
        )}
      </div>
    </EditorialPointerCard>
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.subtitle ?? '').toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.isMonthly && '月刊'.includes(q)) ||
        a.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [articles, searchQuery]);

  const validYoutubeVideos = useMemo(() => {
    const explicit = youtubeVideos
      .map((item) => {
        const videoId = extractYouTubeVideoId(item.url);
        if (!videoId) return null;
        return {
          videoId,
          title: item.title,
        };
      })
      .filter((v): v is { videoId: string; title: string } => v !== null);

    if (explicit.length > 0) {
      return explicit;
    }

    return extractYouTubeVideosFromArticles(articles, 6).map((item) => ({
      videoId: item.videoId,
      title: item.title,
    }));
  }, [youtubeVideos, articles]);

  const hasCustomYoutubeChannel = useMemo(() => {
    const clean = socialYoutube.trim();
    return (
      (clean.startsWith('https://') || clean.startsWith('http://')) &&
      clean !== 'https://www.youtube.com/' &&
      clean !== 'https://youtube.com/'
    );
  }, [socialYoutube]);

  const totalYoutubeSlides = validYoutubeVideos.length;
  const safeYtIndex =
    totalYoutubeSlides > 0 ? ytSlideIndex % totalYoutubeSlides : 0;

  const goToYoutubeSlide = useCallback(
    (nextIndex: number, direction: 1 | -1) => {
      if (totalYoutubeSlides <= 1) return;
      const wrapped =
        ((nextIndex % totalYoutubeSlides) + totalYoutubeSlides) %
        totalYoutubeSlides;
      setYtSlideDirection(direction);
      setYtPlayingVideoId(null);
      setYtSlideIndex(wrapped);
    },
    [totalYoutubeSlides],
  );

  useEffect(() => {
    if (ytSlideIndex >= totalYoutubeSlides && totalYoutubeSlides > 0) {
      setYtSlideIndex(0);
    }
  }, [ytSlideIndex, totalYoutubeSlides]);

  useEffect(() => {
    if (
      totalYoutubeSlides <= 1 ||
      youtubeSliderIntervalSec <= 0 ||
      ytHoverPaused ||
      ytPlayingVideoId !== null ||
      prefersReducedMotion
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setYtSlideDirection(1);
      setYtSlideIndex((prev) => (prev + 1) % totalYoutubeSlides);
    }, youtubeSliderIntervalSec * 1000);

    return () => window.clearInterval(timer);
  }, [
    totalYoutubeSlides,
    youtubeSliderIntervalSec,
    ytHoverPaused,
    ytPlayingVideoId,
    prefersReducedMotion,
  ]);

  if (isLoading) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-8 pb-20">
        <BrandLogoLoader
          variant="section"
          logoSrc={logoSrc}
          label="記事を読み込んでいます"
          className="rounded-xl"
        />
      </main>
    );
  }

  // Reader Search View (triggered from Header search button)
  if (isSearchOpen) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-7 sm:pt-10 pb-14 sm:pb-20">
        <div className="max-w-xl mx-auto mb-8 sm:mb-10">
          <div className="flex flex-col items-center justify-center mb-5 sm:mb-6">
            <SiteLogoImage
              src={logoSrc}
              alt={siteName}
              className="h-10 sm:h-12 w-auto max-w-[220px] object-contain select-none dark:brightness-125"
            />
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="キーワード・Apple製品・ガジェット名で検索..."
              aria-label="記事を検索"
              className="w-full pl-10 pr-10 py-3 text-sm rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#222222] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onCloseSearch();
              }}
              aria-label="検索を閉じる"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {searchResults.length === 0 ? (
          <p className="text-center text-sm text-stone-500 py-12">
            一致する記事が見つかりませんでした。
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {searchResults.map((article) => (
              <EditorialPointerCard key={article.id} className="group">
                <button
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="relative block w-full aspect-video overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/60 cursor-pointer"
                >
                  <EditorialParallaxFrame>
                    <CoverImage
                      src={article.coverImage}
                      alt={article.title}
                      category={article.category}
                    />
                  </EditorialParallaxFrame>
                </button>
                <div className="mt-3 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#93C5FD]">
                    {article.category ? (
                      <>
                        <Folder className="w-3 h-3" />
                        <span>{article.category}</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-3 h-3" />
                        <span>{article.isMonthly ? '月刊' : 'その他'}</span>
                      </>
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-400">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{article.publishedAt}</span>
                  </span>
                  {onToggleLike && (
                    <>
                      <span aria-hidden="true">·</span>
                      <LikeButton
                        count={likeCounts[article.id] ?? 0}
                        isLiked={likedIds.includes(article.id)}
                        isBusy={Boolean(likeBusyIds[article.id])}
                        variant="inline"
                        onToggle={() => onToggleLike(article.id)}
                      />
                    </>
                  )}
                </div>
                <h2 className="text-base font-bold leading-snug mt-1.5 text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(article.id)}
                    className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                  >
                    {article.title}
                  </button>
                </h2>
              </EditorialPointerCard>
            ))}
          </div>
        )}
      </main>
    );
  }

  // Category-filtered view when user selects a category in top navigation
  if (activeCategory !== 'すべて') {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-14 sm:pb-20">
        <div className="text-center mb-7 sm:mb-10">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
            {activeCategory}
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            カテゴリー記事一覧
          </p>
          <div
            aria-hidden="true"
            className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
          />
        </div>

        {categoryArticles.length === 0 ? (
          <p className="text-center text-sm text-stone-500 dark:text-stone-400 py-12">
            このカテゴリーの記事はまだありません。
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {categoryArticles.map((article) => (
              <EditorialPointerCard key={article.id} className="group">
                <button
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="relative block w-full aspect-video overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  <EditorialParallaxFrame>
                    <CoverImage
                      src={article.coverImage}
                      alt={article.title}
                      category={article.category}
                    />
                  </EditorialParallaxFrame>
                </button>

                <div className="mt-3 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#93C5FD]">
                    {article.category ? (
                      <>
                        <Folder className="w-3 h-3" />
                        <span>{article.category}</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-3 h-3" />
                        <span>{article.isMonthly ? '月刊' : 'その他'}</span>
                      </>
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-400 dark:text-stone-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{article.publishedAt}</span>
                  </span>
                  {onToggleLike && (
                    <>
                      <span aria-hidden="true">·</span>
                      <LikeButton
                        count={likeCounts[article.id] ?? 0}
                        isLiked={likedIds.includes(article.id)}
                        isBusy={Boolean(likeBusyIds[article.id])}
                        variant="inline"
                        onToggle={() => onToggleLike(article.id)}
                      />
                    </>
                  )}
                </div>

                <h2 className="text-base font-bold leading-snug mt-1.5 text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(article.id)}
                    className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                  >
                    {article.title}
                  </button>
                </h2>

                <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
                  {article.excerpt}
                </p>
              </EditorialPointerCard>
            ))}
          </div>
        )}
      </main>
    );
  }

  // Home View: Clean flat editorial "New | Popular" layout + YouTube + Digital Books + Q&A
  return (
    <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-14 sm:pb-20">
      {leadArticle ? (
        <section id="new-popular" aria-label="新着・人気記事" className="scroll-mt-20">
          <div className="text-center mb-7 sm:mb-10">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
              New <span className="font-normal text-stone-400 mx-1">|</span> Popular
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              新着&amp;人気
            </p>
            <div
              aria-hidden="true"
              className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Column: Lead New Post */}
            <div className="lg:col-span-6">
              <div className="flex items-center justify-center gap-3 text-sm font-medium text-[#222222] dark:text-stone-200 mb-3">
                <span aria-hidden="true" className="text-stone-400 text-xs">
                  ＼
                </span>
                <span>{leadArticle.isFeatured ? 'Pick Up' : 'New Post'}</span>
                <span aria-hidden="true" className="text-stone-400 text-xs">
                  ／
                </span>
              </div>

              <EditorialPointerCard className="group" parallaxRange={18} tiltRange={7}>
                <button
                  type="button"
                  onClick={() => onOpenArticle(leadArticle.id)}
                  className="relative block w-full aspect-video overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  <EditorialParallaxFrame>
                    <CoverImage
                      src={leadArticle.coverImage}
                      alt={leadArticle.title}
                      category={leadArticle.category}
                      priority
                    />
                  </EditorialParallaxFrame>
                </button>

                <div className="mt-3.5 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#93C5FD]">
                    {leadArticle.category ? (
                      <>
                        <Folder className="w-3 h-3" />
                        <span>{leadArticle.category}</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-3 h-3" />
                        <span>{leadArticle.isMonthly ? '月刊' : 'その他'}</span>
                      </>
                    )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-400 dark:text-stone-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{leadArticle.publishedAt}</span>
                  </span>
                  {onToggleLike && (
                    <>
                      <span aria-hidden="true">·</span>
                      <LikeButton
                        count={likeCounts[leadArticle.id] ?? 0}
                        isLiked={likedIds.includes(leadArticle.id)}
                        isBusy={Boolean(likeBusyIds[leadArticle.id])}
                        variant="inline"
                        onToggle={() => onToggleLike(leadArticle.id)}
                      />
                    </>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-bold leading-snug mt-2 text-[#222222] dark:text-[#F2F0EB] text-balance">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(leadArticle.id)}
                    className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                  >
                    {leadArticle.title}
                  </button>
                </h2>

                <p className="mt-2.5 text-xs sm:text-[13px] text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
                  {leadArticle.excerpt}
                </p>
              </EditorialPointerCard>
            </div>

            {/* Right Column: New | Popular Tabbed List */}
            <div className="lg:col-span-6">
              <div
                role="tablist"
                aria-label="記事ランキング切替"
                className="grid grid-cols-2 border-b border-stone-200 dark:border-stone-800 mb-5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroTab === 'new'}
                  onClick={() => setHeroTab('new')}
                  className={`relative pb-2.5 text-sm font-semibold text-center transition-colors cursor-pointer ${
                    heroTab === 'new'
                      ? 'text-[#222222] dark:text-stone-100'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  <span>New</span>
                  {heroTab === 'new' && (
                    <motion.span
                      layoutId="heroTabIndicator"
                      aria-hidden="true"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#222222] dark:bg-stone-100"
                    />
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroTab === 'popular'}
                  onClick={() => setHeroTab('popular')}
                  className={`relative pb-2.5 text-sm font-semibold text-center transition-colors cursor-pointer ${
                    heroTab === 'popular'
                      ? 'text-[#222222] dark:text-stone-100'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  <span>Popular</span>
                  {heroTab === 'popular' && (
                    <motion.span
                      layoutId="heroTabIndicator"
                      aria-hidden="true"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-px h-[2px] bg-[#222222] dark:bg-stone-100"
                    />
                  )}
                </button>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={heroTab}
                  initial={{ opacity: 0, y: 10, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.99 }}
                  transition={{ duration: 0.13, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-4 sm:space-y-5"
                >
                  {activeRightList.map((article) => (
                    <EditorialPointerCard
                      key={article.id}
                      parallaxRange={11}
                      tiltRange={6.5}
                      className="flex items-start gap-3 sm:gap-4 group"
                    >
                      <div className="relative w-32 sm:w-48 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(article.id)}
                          className="relative block w-full aspect-video overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] transition-shadow duration-200 group-hover:shadow-[0_12px_28px_-14px_rgba(22,22,20,0.28)] dark:group-hover:shadow-[0_12px_28px_-14px_rgba(0,0,0,0.65)]"
                        >
                          <EditorialParallaxFrame>
                            <CoverImage
                              src={article.coverImage}
                              alt={article.title}
                              category={article.category}
                            />
                          </EditorialParallaxFrame>
                        </button>
                        <EditorialFloatBadge
                          depth={20}
                          className="absolute top-0 left-0 inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-medium tracking-wide bg-[#161614]/82 text-[#F8F7F4] dark:bg-[#111110]/86 dark:text-[#F2F0EB] shadow-sm"
                        >
                          {article.category ? (
                            <>
                              <Folder className="w-2.5 h-2.5 shrink-0" />
                              <span>{article.category}</span>
                            </>
                          ) : (
                            <>
                              <Calendar className="w-2.5 h-2.5 shrink-0" />
                              <span>{article.isMonthly ? '月刊' : 'その他'}</span>
                            </>
                          )}
                        </EditorialFloatBadge>
                      </div>

                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500 dark:text-stone-400 mb-1">
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-400 dark:text-stone-500">
                            <Clock className="w-3 h-3" />
                            <span>{article.publishedAt}</span>
                          </span>
                          {onToggleLike && (
                            <>
                              <span aria-hidden="true">·</span>
                              <LikeButton
                                count={likeCounts[article.id] ?? 0}
                                isLiked={likedIds.includes(article.id)}
                                isBusy={Boolean(likeBusyIds[article.id])}
                                variant="inline"
                                onToggle={() => onToggleLike(article.id)}
                              />
                            </>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-[15px] font-bold leading-snug text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(article.id)}
                            className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                          >
                            {article.title}
                          </button>
                        </h3>
                      </div>
                    </EditorialPointerCard>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>
      ) : (
        <p className="text-center text-sm text-stone-500 py-16">
          公開中の記事がありません。
        </p>
      )}

      <EditorialDepthReveal>
        <section
          aria-label="YouTube動画"
          className="mt-12 pt-10 sm:mt-16 sm:pt-14 border-t border-stone-200/70 dark:border-stone-800/70"
        >
        <div className="relative text-center mb-7 sm:mb-10">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
            YouTube
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            動画レビュー
          </p>
          <div
            aria-hidden="true"
            className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
          />
          {validYoutubeVideos.length > 1 && hasCustomYoutubeChannel && (
            <div className="mt-4 sm:mt-0 sm:absolute sm:right-0 sm:top-1/2 sm:-translate-y-1/2">
              <a
                href={socialYoutube}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap"
              >
                <span>YouTubeチャンネルを見る</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {validYoutubeVideos.length === 1 ? (
          <div className="max-w-2xl mx-auto">
            <EditorialPointerCard key={validYoutubeVideos[0].videoId}>
              <YouTubeEmbed
                videoId={validYoutubeVideos[0].videoId}
                caption={validYoutubeVideos[0].title}
                variant="card"
                action={
                  hasCustomYoutubeChannel ? (
                    <a
                      href={socialYoutube}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap"
                    >
                      <span>YouTubeチャンネルを見る</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : undefined
                }
              />
            </EditorialPointerCard>
          </div>
        ) : validYoutubeVideos.length > 1 ? (
          <div
            className="max-w-2xl mx-auto"
            onMouseEnter={() => setYtHoverPaused(true)}
            onMouseLeave={() => setYtHoverPaused(false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goToYoutubeSlide(safeYtIndex - 1, -1);
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                goToYoutubeSlide(safeYtIndex + 1, 1);
              }
            }}
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => goToYoutubeSlide(safeYtIndex - 1, -1)}
                aria-label="前のYouTube動画"
                className="hidden md:flex items-center justify-center w-10 h-10 rounded-full border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-stone-700 dark:text-stone-200 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:border-[#93C5FD] dark:hover:text-[#93C5FD] shadow-xs transition-colors absolute -left-14 top-[42%] -translate-y-1/2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => goToYoutubeSlide(safeYtIndex + 1, 1)}
                aria-label="次のYouTube動画"
                className="hidden md:flex items-center justify-center w-10 h-10 rounded-full border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-stone-700 dark:text-stone-200 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:border-[#93C5FD] dark:hover:text-[#93C5FD] shadow-xs transition-colors absolute -right-14 top-[42%] -translate-y-1/2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  {(() => {
                    const activeVideo = validYoutubeVideos[safeYtIndex];
                    return (
                      <motion.div
                        key={`${activeVideo.videoId}-${safeYtIndex}`}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, x: ytSlideDirection * 32 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: ytSlideDirection * -32 }
                        }
                        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <EditorialPointerCard>
                          <YouTubeEmbed
                            videoId={activeVideo.videoId}
                            caption={activeVideo.title}
                            variant="card"
                            onPlayStart={() =>
                              setYtPlayingVideoId(activeVideo.videoId)
                            }
                          />
                        </EditorialPointerCard>
                      </motion.div>
                    );
                  })()}
                </AnimatePresence>
              </div>
            </div>

            {/* Slider Controls & Indicators */}
            <div className="mt-4 sm:mt-5 flex items-center justify-between gap-2 sm:gap-4">
              <button
                type="button"
                onClick={() => goToYoutubeSlide(safeYtIndex - 1, -1)}
                aria-label="前のYouTube動画"
                className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-stone-700 dark:text-stone-300 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer md:invisible"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>前へ</span>
              </button>

              <div className="flex items-center gap-2 sm:gap-2.5">
                <div
                  role="tablist"
                  aria-label="YouTube動画スライド"
                  className="flex items-center gap-1.5"
                >
                  {validYoutubeVideos.map((video, idx) => {
                    const isSelected = idx === safeYtIndex;
                    return (
                      <button
                        key={`${video.videoId}-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-label={`${idx + 1}本目の動画: ${video.title || 'YouTube動画'}`}
                        onClick={() =>
                          goToYoutubeSlide(idx, idx >= safeYtIndex ? 1 : -1)
                        }
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          isSelected
                            ? 'w-6 bg-[#1E40AF] dark:bg-[#93C5FD]'
                            : 'w-2 bg-stone-300 dark:bg-stone-700 hover:bg-stone-400 dark:hover:bg-stone-500'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400 whitespace-nowrap">
                  {safeYtIndex + 1} / {validYoutubeVideos.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => goToYoutubeSlide(safeYtIndex + 1, 1)}
                aria-label="次のYouTube動画"
                className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-stone-700 dark:text-stone-300 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer md:invisible"
              >
                <span>次へ</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-xl mx-auto rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/70 dark:bg-[#161614] px-6 py-10 text-center">
            <div className="w-11 h-11 rounded-full bg-white dark:bg-[#181816] border border-stone-200/80 dark:border-stone-700/80 mx-auto flex items-center justify-center text-[#161614] dark:text-[#F2F0EB]">
              <Youtube className="w-5 h-5" />
            </div>
            <p className="mt-4 text-sm font-bold text-[#222222] dark:text-[#F2F0EB]">
              KOU Gadget YouTube
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              YouTube動画URLを登録すると、ここにシンプルな16:9プレイヤーが並びます。
            </p>
            {hasCustomYoutubeChannel && (
              <a
                href={socialYoutube}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors"
              >
                <span>YouTubeチャンネルを見る</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
        </section>
      </EditorialDepthReveal>

      {digitalBooks.length > 0 && (
        <EditorialDepthReveal>
          <section
            aria-label="デジタル本"
            className="mt-12 pt-10 sm:mt-16 sm:pt-14 border-t border-stone-200/70 dark:border-stone-800/70"
          >
            <div className="text-center mb-7 sm:mb-10">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
                Digital Books
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                デジタル本
              </p>
              <div
                aria-hidden="true"
                className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
              />
            </div>

            <div
              className={
                digitalBooks.length === 1
                  ? 'max-w-[360px] mx-auto'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7'
              }
            >
              {digitalBooks.map((book) => (
                <EditorialPointerCard key={book.id} className="group">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => onOpenDigitalBook?.(book)}
                      className="relative block w-full aspect-video overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                    >
                      <EditorialParallaxFrame>
                        <CoverImage
                          src={book.coverImage}
                          alt={book.title}
                          category={book.category}
                        />
                      </EditorialParallaxFrame>
                    </button>

                    <EditorialFloatBadge className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-[#161614]/82 text-[#F8F7F4]">
                      <BookOpen className="w-3 h-3 shrink-0" />
                      <span className="font-mono-tabular">{book.pageCount}P</span>
                    </EditorialFloatBadge>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400">
                    <span className="inline-flex items-center gap-1 font-medium text-[#1E40AF] dark:text-[#93C5FD]">
                      <BookOpen className="w-3 h-3" />
                      <span>{book.category}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-400 dark:text-stone-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{book.publishedAt}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-stone-400 dark:text-stone-500">
                      {book.pageCount}ページ
                    </span>
                  </div>

                  <h3 className="text-base font-bold leading-snug mt-1.5 text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
                    <button
                      type="button"
                      onClick={() => onOpenDigitalBook?.(book)}
                      className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                    >
                      {book.title}
                    </button>
                  </h3>

                  {book.description && (
                    <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
                      {book.description}
                    </p>
                  )}
                </EditorialPointerCard>
              ))}
            </div>
          </section>
        </EditorialDepthReveal>
      )}

      <EditorialDepthReveal>
        <section
          aria-label="月刊スペース"
          className="mt-12 pt-10 sm:mt-16 sm:pt-14 border-t border-stone-200/70 dark:border-stone-800/70"
        >
          <div className="relative overflow-hidden py-6 sm:py-10">
            <div aria-hidden="true" className="monthly-bg-backdrop">
              <span
                className="monthly-bg-square left-[8%] w-[100px] h-[100px] sm:w-[136px] sm:h-[136px]"
                style={
                  {
                    '--sq-radius': '18px',
                    '--sq-rot-start': '32deg',
                    '--sq-rot-end': '74deg',
                    '--sq-drift-x': '24px',
                    '--sq-duration': '13s',
                    '--sq-delay': '-2s',
                    '--sq-opacity': '1',
                  } as CSSProperties
                }
              />
              <span
                className="monthly-bg-square right-[5%] w-[124px] h-[124px] sm:w-[168px] sm:h-[168px]"
                style={
                  {
                    '--sq-radius': '22px',
                    '--sq-rot-start': '18deg',
                    '--sq-rot-end': '-20deg',
                    '--sq-drift-x': '-24px',
                    '--sq-duration': '15s',
                    '--sq-delay': '-8s',
                    '--sq-opacity': '0.95',
                  } as CSSProperties
                }
              />
              <span
                className="monthly-bg-square monthly-bg-square--soft left-[2%] w-[88px] h-[88px] sm:w-[116px] sm:h-[116px]"
                style={
                  {
                    '--sq-radius': '16px',
                    '--sq-rot-start': '44deg',
                    '--sq-rot-end': '86deg',
                    '--sq-drift-x': '28px',
                    '--sq-duration': '16s',
                    '--sq-delay': '-11s',
                    '--sq-opacity': '0.9',
                  } as CSSProperties
                }
              />
              <span
                className="monthly-bg-square monthly-bg-square--soft left-[42%] w-[92px] h-[92px] sm:w-[124px] sm:h-[124px]"
                style={
                  {
                    '--sq-radius': '17px',
                    '--sq-rot-start': '-16deg',
                    '--sq-rot-end': '24deg',
                    '--sq-drift-x': '-16px',
                    '--sq-duration': '18s',
                    '--sq-delay': '-5s',
                    '--sq-opacity': '0.85',
                  } as CSSProperties
                }
              />
              <span
                className="monthly-bg-square right-[22%] w-[68px] h-[68px] sm:w-[92px] sm:h-[92px]"
                style={
                  {
                    '--sq-radius': '14px',
                    '--sq-rot-start': '36deg',
                    '--sq-rot-end': '78deg',
                    '--sq-drift-x': '18px',
                    '--sq-duration': '12s',
                    '--sq-delay': '-6.5s',
                    '--sq-opacity': '0.9',
                  } as CSSProperties
                }
              />
              <span
                className="monthly-bg-square monthly-bg-square--soft left-[26%] w-[60px] h-[60px] sm:w-[80px] sm:h-[80px]"
                style={
                  {
                    '--sq-radius': '12px',
                    '--sq-rot-start': '-28deg',
                    '--sq-rot-end': '12deg',
                    '--sq-drift-x': '20px',
                    '--sq-duration': '14s',
                    '--sq-delay': '-12.5s',
                    '--sq-opacity': '0.85',
                  } as CSSProperties
                }
              />
            </div>

            <div className="relative z-10">
              <div className="text-center mb-7 sm:mb-10">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F2F0EB]">
                  Monthly
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  月刊スペース
                </p>
                <div
                  aria-hidden="true"
                  className="w-8 h-px bg-stone-400 dark:bg-stone-600 mx-auto mt-3.5"
                />
              </div>

              {monthlyArticles.length === 0 ? (
                <div className="max-w-xl mx-auto rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white/85 dark:bg-[#161614]/85 px-6 py-10 text-center">
                  <div className="w-11 h-11 rounded-full bg-white dark:bg-[#181816] border border-stone-200/80 dark:border-stone-700/80 mx-auto flex items-center justify-center text-[#161614] dark:text-[#F2F0EB]">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <p className="mt-4 text-sm font-bold text-[#222222] dark:text-[#F2F0EB]">
                    月刊スペース
                  </p>
                  <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    毎月1回更新の特集記事を準備中です。
                  </p>
                </div>
              ) : monthlyArticles.length === 1 ? (
                <div className="max-w-[360px] mx-auto">
                  {renderMonthlyCard(monthlyArticles[0])}
                </div>
              ) : monthlyArticles.length === 2 ? (
                <div className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-7">
                  {monthlyArticles.map((article) => (
                    <div key={article.id}>{renderMonthlyCard(article)}</div>
                  ))}
                </div>
              ) : monthlyArticles.length === 3 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                  {monthlyArticles.map((article) => (
                    <div key={article.id}>{renderMonthlyCard(article)}</div>
                  ))}
                </div>
              ) : (
                <div className="monthly-marquee-viewport no-scrollbar -mx-2 px-2">
                  <div
                    className="monthly-marquee-track"
                    style={
                      {
                        '--monthly-marquee-duration': `${Math.max(24, monthlyArticles.length * 7)}s`,
                      } as CSSProperties
                    }
                  >
                    {monthlyArticles.map((article) => (
                      <div key={`orig-${article.id}`} className="shrink-0">
                        {renderMonthlyCard(article, false)}
                      </div>
                    ))}
                    {monthlyArticles.map((article) => (
                      <div
                        key={`dup-${article.id}`}
                        className="shrink-0 monthly-marquee-duplicate"
                      >
                        {renderMonthlyCard(article, true)}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </EditorialDepthReveal>

      <EditorialDepthReveal>
        <HomeFaqAccordion items={faqItems} onOpenContact={onOpenContact} />
      </EditorialDepthReveal>

      <EditorialDepthReveal>
        <VoicesMarqueeSection voices={voices} onOpenContact={onOpenContact} />
      </EditorialDepthReveal>
    </main>
  );
}

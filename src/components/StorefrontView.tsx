import { useMemo, useState } from 'react';
import { Clock, Folder, Search, X } from 'lucide-react';
import type { Article, ArticleCategory } from '../types/blog';
import { CoverImage } from './CoverImage';

interface StorefrontViewProps {
  articles: Article[];
  isLoading: boolean;
  activeCategory: ArticleCategory | 'すべて';
  isSearchOpen: boolean;
  onOpenArticle: (articleId: string) => void;
  onCloseSearch: () => void;
}

export function StorefrontView({
  articles,
  isLoading,
  activeCategory,
  isSearchOpen,
  onOpenArticle,
  onCloseSearch,
}: StorefrontViewProps) {
  const [heroTab, setHeroTab] = useState<'new' | 'popular'>('new');
  const [searchQuery, setSearchQuery] = useState('');

  const leadArticle = useMemo(() => {
    if (articles.length === 0) return null;
    return articles[0];
  }, [articles]);

  const rightNewArticles = useMemo(() => {
    return articles.slice(1, 4);
  }, [articles]);

  const rightPopularArticles = useMemo(() => {
    const featured = articles.filter((a) => a.isFeatured);
    const rest = articles.filter((a) => !a.isFeatured);
    return [...featured, ...rest].slice(0, 3);
  }, [articles]);

  const activeRightList =
    heroTab === 'new' ? rightNewArticles : rightPopularArticles;

  const categoryArticles = useMemo(() => {
    if (activeCategory === 'すべて') return articles;
    return articles.filter((a) => a.category === activeCategory);
  }, [articles, activeCategory]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q)),
    );
  }, [articles, searchQuery]);

  if (isLoading) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-12 pb-20" aria-busy="true">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-[16/10] bg-stone-200/70 dark:bg-stone-800/70 animate-pulse" />
            <div className="h-6 w-3/4 bg-stone-200 dark:bg-stone-800 rounded animate-pulse" />
            <div className="h-10 w-full bg-stone-200 dark:bg-stone-800 rounded animate-pulse" />
          </div>
          <div className="lg:col-span-6 space-y-5">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex gap-4">
                <div className="w-44 aspect-[16/10] bg-stone-200/70 dark:bg-stone-800/70 animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-full bg-stone-200 dark:bg-stone-800 rounded animate-pulse" />
                  <div className="h-4 w-24 bg-stone-200 dark:bg-stone-800 rounded animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  // Reader Search View (triggered from Header search button)
  if (isSearchOpen) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-10 pb-20">
        <div className="max-w-xl mx-auto mb-10">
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
              <article key={article.id} className="group">
                <button
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="relative block w-full aspect-[16/10] overflow-hidden bg-stone-100 dark:bg-stone-900 cursor-pointer"
                >
                  <CoverImage
                    src={article.coverImage}
                    alt={article.title}
                    category={article.category}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute top-0 left-0 bg-black/75 text-white px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1">
                    <Folder className="w-3 h-3" />
                    <span>{article.category}</span>
                  </span>
                </button>
                <h2 className="text-base font-bold leading-snug mt-3.5 text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
                  <button
                    type="button"
                    onClick={() => onOpenArticle(article.id)}
                    className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                  >
                    {article.title}
                  </button>
                </h2>
                <div className="mt-2 flex items-center gap-1.5 text-xs text-stone-400 font-mono-tabular">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{article.publishedAt}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    );
  }

  // Category-filtered view when user selects a category in top navigation
  if (activeCategory !== 'すべて') {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-12 pb-20">
        <div className="text-center mb-10">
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
              <article key={article.id} className="group">
                <button
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="relative block w-full aspect-[16/10] overflow-hidden bg-stone-100 dark:bg-stone-900 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  <CoverImage
                    src={article.coverImage}
                    alt={article.title}
                    category={article.category}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute top-0 left-0 bg-black/75 text-white px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1">
                    <Folder className="w-3 h-3" />
                    <span>{article.category}</span>
                  </span>
                </button>

                <h2 className="text-base font-bold leading-snug mt-3.5 text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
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

                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-stone-400 dark:text-stone-500 font-mono-tabular">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{article.publishedAt}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    );
  }

  // Home View: Exact 25wall.com "New | Popular" layout only
  return (
    <main className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-12 pb-20">
      {leadArticle ? (
        <section aria-label="新着・人気記事">
          <div className="text-center mb-10">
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
                <span>New Post</span>
                <span aria-hidden="true" className="text-stone-400 text-xs">
                  ／
                </span>
              </div>

              <article className="group">
                <button
                  type="button"
                  onClick={() => onOpenArticle(leadArticle.id)}
                  className="relative block w-full aspect-[16/10] overflow-hidden bg-stone-100 dark:bg-stone-900 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  <CoverImage
                    src={leadArticle.coverImage}
                    alt={leadArticle.title}
                    category={leadArticle.category}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute top-0 right-0 bg-black/75 text-white px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1.5">
                    <Folder className="w-3 h-3" />
                    <span>{leadArticle.category}</span>
                  </span>
                </button>

                <h2 className="text-base sm:text-lg font-bold leading-snug mt-4 text-[#222222] dark:text-[#F2F0EB] text-balance">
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

                <div className="mt-3 flex items-center gap-1.5 text-xs text-stone-400 dark:text-stone-500 font-mono-tabular">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{leadArticle.publishedAt}</span>
                </div>
              </article>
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
                  className={`pb-2.5 text-sm font-semibold text-center transition-colors cursor-pointer border-b-2 -mb-px ${
                    heroTab === 'new'
                      ? 'border-[#222222] dark:border-stone-100 text-[#222222] dark:text-stone-100'
                      : 'border-transparent text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  New
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={heroTab === 'popular'}
                  onClick={() => setHeroTab('popular')}
                  className={`pb-2.5 text-sm font-semibold text-center transition-colors cursor-pointer border-b-2 -mb-px ${
                    heroTab === 'popular'
                      ? 'border-[#222222] dark:border-stone-100 text-[#222222] dark:text-stone-100'
                      : 'border-transparent text-stone-400 hover:text-stone-700 dark:hover:text-stone-300'
                  }`}
                >
                  Popular
                </button>
              </div>

              <div className="space-y-5">
                {activeRightList.map((article) => (
                  <article
                    key={article.id}
                    className="flex items-start gap-4 group"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenArticle(article.id)}
                      className="relative w-36 sm:w-48 aspect-[16/10] shrink-0 overflow-hidden bg-stone-100 dark:bg-stone-900 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                    >
                      <CoverImage
                        src={article.coverImage}
                        alt={article.title}
                        category={article.category}
                        className="transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span className="absolute top-0 left-0 bg-black/75 text-white px-2 py-0.5 text-[10px] font-medium inline-flex items-center gap-1">
                        <Folder className="w-2.5 h-2.5" />
                        <span>{article.category}</span>
                      </span>
                    </button>

                    <div className="min-w-0 flex-1 pt-0.5">
                      <h3 className="text-sm sm:text-[15px] font-bold leading-snug text-[#222222] dark:text-[#F2F0EB] line-clamp-2">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(article.id)}
                          className="text-left hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                        >
                          {article.title}
                        </button>
                      </h3>
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-stone-400 dark:text-stone-500 font-mono-tabular">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{article.publishedAt}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <p className="text-center text-sm text-stone-500 py-16">
          公開中の記事がありません。
        </p>
      )}
    </main>
  );
}

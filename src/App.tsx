import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArticleDetailView } from './components/ArticleDetailView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type PublicRoute } from './components/Header';
import { SocialLinks } from './components/SocialLinks';
import { StorefrontView } from './components/StorefrontView';
import { STARTER_ARTICLES } from './data/starterArticles';
import { fetchPublishedArticles } from './lib/articles';
import { fetchSiteSettings } from './lib/settings';
import {
  ARTICLE_CATEGORIES,
  DEFAULT_SITE_SETTINGS,
  type Article,
  type ArticleCategory,
  type SiteSettings,
} from './types/blog';

const BOOKMARKS_KEY = 'monolith_bookmarks_v1';

function PublicBlogShell() {
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS,
  );
  const [publishedArticles, setPublishedArticles] = useState<Article[]>([]);
  const [isLoadingStorefront, setIsLoadingStorefront] = useState(true);

  const [route, setRoute] = useState<PublicRoute>(() => {
    const params = new URLSearchParams(window.location.search);
    const postId = params.get('post');
    if (postId) {
      return { view: 'article', articleId: postId };
    }
    return { view: 'storefront' };
  });

  const [activeCategory, setActiveCategory] = useState<ArticleCategory | 'すべて'>(
    'すべて',
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarkedIds));
    } catch {
      // Storage unavailable
    }
  }, [bookmarkedIds]);

  const loadPublicBlog = useCallback(async () => {
    setIsLoadingStorefront(true);
    try {
      const [list, loadedSettings] = await Promise.all([
        fetchPublishedArticles(),
        fetchSiteSettings(),
      ]);
      setPublishedArticles(list);
      setSiteSettings(loadedSettings);
    } finally {
      setIsLoadingStorefront(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicBlog();
  }, [loadPublicBlog]);

  const storefrontArticles = useMemo<Article[]>(() => {
    if (publishedArticles.length > 0) {
      return publishedArticles;
    }
    return STARTER_ARTICLES.map((item) => ({
      ...item,
      authorId: 'starter',
    }));
  }, [publishedArticles]);

  const activeReadingArticle = useMemo(() => {
    if (route.view !== 'article') return null;
    return storefrontArticles.find((a) => a.id === route.articleId) ?? null;
  }, [route, storefrontArticles]);

  const relatedArticles = useMemo(() => {
    if (!activeReadingArticle) return [];
    const sameCat = storefrontArticles.filter(
      (a) =>
        a.id !== activeReadingArticle.id &&
        a.category === activeReadingArticle.category,
    );
    const others = storefrontArticles.filter(
      (a) =>
        a.id !== activeReadingArticle.id &&
        a.category !== activeReadingArticle.category,
    );
    return [...sameCat, ...others].slice(0, 3);
  }, [activeReadingArticle, storefrontArticles]);

  const navigateToStorefront = (cat?: ArticleCategory | 'すべて') => {
    if (cat) setActiveCategory(cat);
    setIsSearchOpen(false);
    setRoute({ view: 'storefront' });
    window.history.replaceState(null, '', window.location.pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToArticle = (articleId: string) => {
    setIsSearchOpen(false);
    setRoute({ view: 'article', articleId });
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?post=${encodeURIComponent(articleId)}`,
    );
  };

  const handleToggleBookmark = (articleId: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(articleId)
        ? prev.filter((id) => id !== articleId)
        : [...prev, articleId],
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#222222] dark:bg-[#111110] dark:text-[#F2F0EB] transition-colors duration-200">
      <Header
        siteName={siteSettings.siteName}
        activeCategory={activeCategory}
        route={route}
        isSearchOpen={isSearchOpen}
        onSelectCategory={(cat) => navigateToStorefront(cat)}
        onToggleSearch={() => {
          setRoute({ view: 'storefront' });
          setIsSearchOpen((prev) => !prev);
        }}
      />

      <div className="flex-1">
        {route.view === 'storefront' && (
          <StorefrontView
            articles={storefrontArticles}
            isLoading={isLoadingStorefront}
            activeCategory={activeCategory}
            isSearchOpen={isSearchOpen}
            onOpenArticle={navigateToArticle}
            onCloseSearch={() => setIsSearchOpen(false)}
          />
        )}

        {route.view === 'article' && activeReadingArticle && (
          <ArticleDetailView
            settings={siteSettings}
            article={activeReadingArticle}
            allArticles={storefrontArticles}
            relatedArticles={relatedArticles}
            isBookmarked={bookmarkedIds.includes(activeReadingArticle.id)}
            onBack={() => navigateToStorefront()}
            onSelectCategory={(cat) => navigateToStorefront(cat)}
            onOpenArticle={navigateToArticle}
            onToggleBookmark={handleToggleBookmark}
          />
        )}

        {route.view === 'article' && !activeReadingArticle && !isLoadingStorefront && (
          <main className="max-w-xl mx-auto px-6 py-24 text-center">
            <h1 className="text-2xl font-bold">
              記事が見つかりませんでした
            </h1>
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              この記事は削除されたか、現在非公開に設定されています。
            </p>
            <button
              type="button"
              onClick={() => navigateToStorefront('すべて')}
              className="mt-6 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
            >
              トップページへ戻る
            </button>
          </main>
        )}
      </div>

      {/* Pure Public Blog Footer */}
      <footer className="border-t border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#141413]">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <img
              src="/assets/aistudio/______________5___1__f4990815.png"
              alt={siteSettings.siteName}
              className="h-8 w-auto object-contain dark:brightness-125"
            />
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">
              {siteSettings.siteSubtitle}
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs text-stone-600 dark:text-stone-400">
              {ARTICLE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => navigateToStorefront(cat)}
                  className="hover:text-[#161614] dark:hover:text-[#F2F0EB] transition-colors cursor-pointer"
                >
                  {cat}
                </button>
              ))}
            </div>
            <SocialLinks settings={siteSettings} />
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PublicBlogShell />
    </ErrorBoundary>
  );
}

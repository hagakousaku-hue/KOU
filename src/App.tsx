import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, ExternalLink, Lock, LogIn } from 'lucide-react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { ArticleDetailView } from './components/ArticleDetailView';
import { BrandLogoLoader } from './components/BrandLogoLoader';
import { ContactView } from './components/ContactView';
import { CoverImage } from './components/CoverImage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type PublicRoute } from './components/Header';
import { MaintenanceView } from './components/MaintenanceView';
import { AmbientPointerLight } from './components/PointerMotion';
import { SiteAnnouncementBar, SiteFooter } from './components/PublicSiteChrome';
import { StorefrontView } from './components/StorefrontView';
import { STARTER_ARTICLES } from './data/starterArticles';
import { fetchPublishedArticles } from './lib/articles';
import {
  readerAuth,
  signInReaderWithGoogle,
  signOutReader,
} from './lib/firebase';
import {
  fetchAllArticleLikes,
  loadLikedArticleIds,
  saveLikedArticleIds,
  toggleArticleLikeInFirestore,
} from './lib/likes';
import { fetchActiveNotifications } from './lib/notifications';
import { fetchSiteSettings } from './lib/settings';
import {
  DEFAULT_SITE_SETTINGS,
  type Article,
  type ArticleCategory,
  type NotificationItem,
  type SiteSettings,
} from './types/blog';

const BOOKMARKS_KEY = 'monolith_bookmarks_v1';
const READ_NOTIFICATIONS_KEY = 'monolith_read_notifications_v1';

function PublicBlogShell() {
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS,
  );
  const [publishedArticles, setPublishedArticles] = useState<Article[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoadingStorefront, setIsLoadingStorefront] = useState(true);
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<string[]>(() => loadLikedArticleIds());
  const [likeBusyIds, setLikeBusyIds] = useState<Record<string, boolean>>({});
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const [readerUser, setReaderUser] = useState<User | null>(null);
  const [readerAuthReady, setReaderAuthReady] = useState(false);
  const [readerAuthBusy, setReaderAuthBusy] = useState(false);
  const [readerAuthError, setReaderAuthError] = useState<string | null>(null);

  const [route, setRoute] = useState<PublicRoute>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('page') === 'contact') {
      return { view: 'contact' };
    }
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

  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(READ_NOTIFICATIONS_KEY);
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

  useEffect(() => {
    try {
      localStorage.setItem(
        READ_NOTIFICATIONS_KEY,
        JSON.stringify(readNotificationIds),
      );
    } catch {
      // Storage unavailable
    }
  }, [readNotificationIds]);

  useEffect(() => {
    saveLikedArticleIds(likedIds);
  }, [likedIds]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(readerAuth, (nextUser) => {
      setReaderUser(nextUser);
      setReaderAuthReady(true);
      if (nextUser) {
        setReaderAuthError(null);
      }
    });
    return unsubscribe;
  }, []);

  const refreshPublicBlogSilently = useCallback(async () => {
    try {
      const [list, loadedSettings, loadedLikes, loadedNotifications] =
        await Promise.all([
          fetchPublishedArticles().catch(() => null),
          fetchSiteSettings().catch(() => null),
          fetchAllArticleLikes().catch(() => null),
          fetchActiveNotifications().catch(() => null),
        ]);
      if (list !== null) setPublishedArticles(list);
      if (loadedSettings !== null) setSiteSettings(loadedSettings);
      if (loadedLikes !== null) setLikeCounts(loadedLikes);
      if (loadedNotifications !== null) setNotifications(loadedNotifications);
      if (list === null && loadedSettings === null) {
        setErrorNotice(
          'データの読み込み中にエラーが発生しました。時間をおいて再読み込みしても改善しない場合は、管理者にお問い合わせください。',
        );
      }
    } catch {
      setErrorNotice(
        'データの読み込み中にエラーが発生しました。時間をおいて再読み込みしても改善しない場合は、管理者にお問い合わせください。',
      );
    }
  }, []);

  const loadPublicBlog = useCallback(async () => {
    setIsLoadingStorefront(true);
    try {
      await refreshPublicBlogSilently();
    } finally {
      setIsLoadingStorefront(false);
    }
  }, [refreshPublicBlogSilently]);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinSplashElapsed(true), 550);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    void loadPublicBlog();
  }, [loadPublicBlog]);

  useEffect(() => {
    let lastRefreshAt = Date.now();
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastRefreshAt < 1500) return;
      lastRefreshAt = now;
      void refreshPublicBlogSilently();
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [refreshPublicBlogSilently]);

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

  const unreadNotificationCount = useMemo(
    () =>
      notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds],
  );

  const navigateToStorefront = (cat?: ArticleCategory | 'すべて') => {
    if (cat) setActiveCategory(cat);
    setIsSearchOpen(false);
    setRoute({ view: 'storefront' });
    window.history.replaceState(null, '', window.location.pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void refreshPublicBlogSilently();
  };

  const navigateToArticle = (articleId: string) => {
    setIsSearchOpen(false);
    setReaderAuthError(null);
    setRoute({ view: 'article', articleId });
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?post=${encodeURIComponent(articleId)}`,
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToContact = () => {
    setIsSearchOpen(false);
    setRoute({ view: 'contact' });
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?page=contact`,
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMarkNotificationRead = (id: string) => {
    setReadNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleMarkAllNotificationsRead = () => {
    const allIds = notifications.map((n) => n.id);
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...allIds])));
  };

  const handleOpenNotificationLink = (linkUrl: string) => {
    const clean = linkUrl.trim();
    if (!clean) return;
    if (clean.startsWith('/?post=') || clean.startsWith('?post=')) {
      const params = new URLSearchParams(clean.replace(/^\//, ''));
      const postId = params.get('post');
      if (postId) {
        navigateToArticle(postId);
        return;
      }
    }
    if (clean === '/' || clean === window.location.pathname) {
      navigateToStorefront('すべて');
      return;
    }
    if (clean.startsWith('/?page=contact')) {
      navigateToContact();
      return;
    }
    if (clean.startsWith('https://') || clean.startsWith('http://') || clean.startsWith('/')) {
      window.location.assign(clean);
    }
  };

  const handleReaderGoogleSignIn = async () => {
    setReaderAuthError(null);
    setReaderAuthBusy(true);
    try {
      await signInReaderWithGoogle();
    } catch (err) {
      setReaderAuthError(
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'ログインがキャンセルされました。もう一度お試しください。'
          : 'Googleログインに失敗しました。ポップアップがブロックされていないかご確認ください。改善しない場合は管理者にお問い合わせください。',
      );
    } finally {
      setReaderAuthBusy(false);
    }
  };

  const handleReaderSignOut = async () => {
    setReaderAuthError(null);
    try {
      await signOutReader();
    } catch {
      setErrorNotice(
        'ログアウト処理に失敗しました。時間をおいて再度お試しいただくか、管理者にお問い合わせください。',
      );
    }
  };

  const handleToggleBookmark = (articleId: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(articleId)
        ? prev.filter((id) => id !== articleId)
        : [...prev, articleId],
    );
  };

  const handleToggleLike = useCallback(
    async (articleId: string) => {
      if (likeBusyIds[articleId]) return;

      const currentlyLiked = likedIds.includes(articleId);
      const nextLiked = !currentlyLiked;
      const previousCount = likeCounts[articleId] ?? 0;
      const optimisticCount = nextLiked
        ? previousCount + 1
        : Math.max(0, previousCount - 1);

      setLikeBusyIds((prev) => ({ ...prev, [articleId]: true }));
      setLikedIds((prev) =>
        nextLiked
          ? prev.includes(articleId)
            ? prev
            : [...prev, articleId]
          : prev.filter((id) => id !== articleId),
      );
      setLikeCounts((prev) => ({ ...prev, [articleId]: optimisticCount }));

      try {
        const authoritativeCount = await toggleArticleLikeInFirestore(
          articleId,
          nextLiked,
        );
        setLikeCounts((prev) => ({ ...prev, [articleId]: authoritativeCount }));
      } catch {
        setLikedIds((prev) =>
          currentlyLiked
            ? prev.includes(articleId)
              ? prev
              : [...prev, articleId]
            : prev.filter((id) => id !== articleId),
        );
        setLikeCounts((prev) => ({ ...prev, [articleId]: previousCount }));
        setErrorNotice(
          '通信エラーが発生しました。時間をおいて再度お試しいただくか、管理者にお問い合わせください。',
        );
      } finally {
        setLikeBusyIds((prev) => {
          const next = { ...prev };
          delete next[articleId];
          return next;
        });
      }
    },
    [likeBusyIds, likedIds, likeCounts],
  );

  const showInitialBrandLoader = isLoadingStorefront || !minSplashElapsed;
  const isAuthenticatedReader = Boolean(readerUser && !readerUser.isAnonymous);
  const readerEmail = isAuthenticatedReader
    ? readerUser?.email || 'ログイン会員'
    : null;
  const isLoginGateActive = Boolean(
    route.view === 'article' &&
      activeReadingArticle &&
      activeReadingArticle.requiresLogin &&
      (!readerAuthReady || !isAuthenticatedReader),
  );

  return (
    <div className="relative min-h-screen flex flex-col bg-white text-[#222222] dark:bg-[#111110] dark:text-[#F2F0EB] transition-colors duration-200">
      <AnimatePresence>
        {showInitialBrandLoader && (
          <BrandLogoLoader
            key="kou-initial-brand-loader"
            variant="fullscreen"
            label="KOU Gadget を読み込んでいます"
          />
        )}
      </AnimatePresence>
      {siteSettings.sitePaused ? (
        <MaintenanceView />
      ) : (
        <>
          <AmbientPointerLight />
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
            onOpenContact={navigateToContact}
            notifications={notifications}
            unreadNotificationCount={unreadNotificationCount}
            readNotificationIds={readNotificationIds}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            onOpenNotificationLink={handleOpenNotificationLink}
            readerEmail={readerEmail}
            onReaderSignOut={handleReaderSignOut}
          />

          <SiteAnnouncementBar siteSettings={siteSettings} />

          <div className="relative z-10 flex-1">
            {route.view === 'storefront' && (
              <StorefrontView
                articles={storefrontArticles}
                isLoading={isLoadingStorefront}
                activeCategory={activeCategory}
                isSearchOpen={isSearchOpen}
                youtubeVideos={siteSettings.youtubeVideos}
                youtubeSliderIntervalSec={siteSettings.youtubeSliderIntervalSec}
                socialYoutube={siteSettings.socialYoutube}
                likeCounts={likeCounts}
                likedIds={likedIds}
                likeBusyIds={likeBusyIds}
                onToggleLike={handleToggleLike}
                onOpenArticle={navigateToArticle}
                onCloseSearch={() => setIsSearchOpen(false)}
              />
            )}

            {route.view === 'article' &&
              activeReadingArticle &&
              isLoginGateActive && (
                <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
                  <div className="mb-6">
                    <button
                      type="button"
                      onClick={() => navigateToStorefront()}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>記事一覧へ戻る</span>
                    </button>
                  </div>

                  <div className="rounded-2xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] overflow-hidden shadow-xs">
                    <div className="relative aspect-[16/9] bg-stone-100 dark:bg-stone-900 border-b border-stone-200/70 dark:border-stone-800/70">
                      <CoverImage
                        src={activeReadingArticle.coverImage}
                        alt={activeReadingArticle.title}
                        category={activeReadingArticle.category}
                      />
                    </div>

                    <div className="p-6 sm:p-9">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                          {activeReadingArticle.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {activeReadingArticle.publishedAt}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                          <Lock className="w-3.5 h-3.5" />
                          <span>会員限定記事</span>
                        </span>
                      </div>

                      <h1 className="text-xl sm:text-2xl font-bold leading-snug mt-3 text-[#161614] dark:text-[#F2F0EB]">
                        {activeReadingArticle.title}
                      </h1>

                      {activeReadingArticle.excerpt && (
                        <p className="mt-3 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                          {activeReadingArticle.excerpt}
                        </p>
                      )}

                      <div className="mt-6 pt-6 border-t border-stone-200/80 dark:border-stone-800/80">
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div>
                            <h2 className="text-sm font-bold text-[#161614] dark:text-[#F2F0EB]">
                              続きを読むにはGoogleログインが必要です
                            </h2>
                            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                              この記事はログイン会員限定で公開されています。お持ちのGoogleアカウントでログインすると、そのまま全文をお読みいただけます。
                            </p>
                          </div>
                        </div>

                        {readerAuthError && (
                          <div className="mt-4 p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 leading-relaxed">
                            {readerAuthError}
                          </div>
                        )}

                        <div className="mt-5 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={readerAuthBusy}
                            onClick={handleReaderGoogleSignIn}
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            <LogIn className="w-4 h-4" />
                            <span>
                              {readerAuthBusy
                                ? 'ログイン中...'
                                : 'Googleでログインして読む'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => navigateToStorefront()}
                            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                          >
                            記事一覧へ戻る
                          </button>

                          {typeof window !== 'undefined' &&
                            window.self !== window.top && (
                              <a
                                href={window.location.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                              >
                                <span>別タブで開く</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>
                </main>
              )}

            {route.view === 'article' &&
              activeReadingArticle &&
              !isLoginGateActive && (
                <ArticleDetailView
                  settings={siteSettings}
                  article={activeReadingArticle}
                  allArticles={storefrontArticles}
                  relatedArticles={relatedArticles}
                  isBookmarked={bookmarkedIds.includes(activeReadingArticle.id)}
                  likeCount={likeCounts[activeReadingArticle.id] ?? 0}
                  isLiked={likedIds.includes(activeReadingArticle.id)}
                  isLikeBusy={Boolean(likeBusyIds[activeReadingArticle.id])}
                  onBack={() => navigateToStorefront()}
                  onSelectCategory={(cat) => navigateToStorefront(cat)}
                  onOpenArticle={navigateToArticle}
                  onToggleBookmark={handleToggleBookmark}
                  onToggleLike={handleToggleLike}
                  readerEmail={readerEmail}
                  onReaderSignOut={handleReaderSignOut}
                />
              )}

            {route.view === 'contact' && (
              <ContactView
                contactFormSetting={siteSettings.contactFormUrl}
                onBackHome={() => navigateToStorefront('すべて')}
              />
            )}

            {route.view === 'article' &&
              !activeReadingArticle &&
              !isLoadingStorefront && (
                <main className="max-w-xl mx-auto px-6 py-24 text-center">
                  <h1 className="text-2xl font-bold">
                    記事が見つかりませんでした
                  </h1>
                  <p className="mt-2 text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
                    この記事は削除されたか、現在非公開に設定されています。心当たりがない場合やエラーが表示される場合は、管理者にお問い合わせください。
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateToStorefront('すべて')}
                      className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                    >
                      トップページへ戻る
                    </button>
                    <button
                      type="button"
                      onClick={navigateToContact}
                      className="px-5 py-2.5 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                    >
                      管理者にお問い合わせ
                    </button>
                  </div>
                </main>
              )}
          </div>

          {errorNotice && (
            <div
              role="alert"
              className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-red-200 dark:border-red-900/70 bg-white dark:bg-[#181816] p-4 shadow-lg space-y-2.5"
            >
              <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">
                {errorNotice}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorNotice(null);
                    navigateToContact();
                  }}
                  className="px-3 py-1.5 text-[11px] font-semibold rounded-md bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  管理者にお問い合わせ
                </button>
                <button
                  type="button"
                  onClick={() => setErrorNotice(null)}
                  className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  閉じる
                </button>
              </div>
            </div>
          )}

          <SiteFooter
            siteSettings={siteSettings}
            onSelectCategory={(cat) => navigateToStorefront(cat)}
            onOpenContact={navigateToContact}
          />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PublicBlogShell />
      </MotionConfig>
    </ErrorBoundary>
  );
}

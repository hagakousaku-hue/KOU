import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { BrandLogoLoader } from './components/BrandLogoLoader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type PublicRoute } from './components/Header';
import { MaintenanceView } from './components/MaintenanceView';
import { SiteAnnouncementBar, SiteFooter } from './components/PublicSiteChrome';
import { StorefrontView } from './components/StorefrontView';

const ArticleDetailView = lazy(() =>
  import('./components/ArticleDetailView').then((m) => ({ default: m.ArticleDetailView })),
);
const ContactView = lazy(() =>
  import('./components/ContactView').then((m) => ({ default: m.ContactView })),
);
const DigitalBookReaderModal = lazy(() =>
  import('./components/DigitalBookReaderModal').then((m) => ({
    default: m.DigitalBookReaderModal,
  })),
);
import { STARTER_ARTICLES } from './data/starterArticles';
import { fetchPublishedArticles } from './lib/articles';
import { fetchPublishedDigitalBooks } from './lib/digitalBooks';
import {
  fetchAllArticleLikes,
  loadLikedArticleIds,
  saveLikedArticleIds,
  toggleArticleLikeInFirestore,
} from './lib/likes';
import { getCachedHeaderLogoRef, subscribeHeaderLogoChange } from './lib/brandLogo';
import { fetchActiveNotifications } from './lib/notifications';
import { fetchSiteSettings } from './lib/settings';
import { fetchActiveVoices } from './lib/voices';
import {
  DEFAULT_SITE_SETTINGS,
  type Article,
  type ArticleCategory,
  type DigitalBook,
  type NotificationItem,
  type SiteSettings,
  type VoiceItem,
} from './types/blog';

const BOOKMARKS_KEY = 'monolith_bookmarks_v1';
const READ_NOTIFICATIONS_KEY = 'monolith_read_notifications_v1';
const READ_NOTIFICATIONS_MAX_IDS = 300;
const READ_NOTIFICATIONS_COOKIE_MAX_IDS = 80;
const STOREFRONT_CACHE_KEY = 'kou_storefront_cache_v1';

interface StorefrontCachePayload {
  savedAt: number;
  articles: Article[];
  digitalBooks: DigitalBook[];
  notifications: NotificationItem[];
  voices: VoiceItem[];
  likeCounts: Record<string, number>;
  siteSettings?: SiteSettings;
}

function readStorefrontCache(): StorefrontCachePayload | null {
  try {
    const raw = sessionStorage.getItem(STOREFRONT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StorefrontCachePayload>;
    if (!Array.isArray(parsed.articles)) return null;
    return {
      savedAt: Number(parsed.savedAt ?? 0),
      articles: parsed.articles,
      digitalBooks: Array.isArray(parsed.digitalBooks) ? parsed.digitalBooks : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      voices: Array.isArray(parsed.voices) ? parsed.voices : [],
      likeCounts:
        parsed.likeCounts && typeof parsed.likeCounts === 'object'
          ? parsed.likeCounts
          : {},
      siteSettings: parsed.siteSettings,
    };
  } catch {
    return null;
  }
}

function writeStorefrontCache(payload: StorefrontCachePayload): void {
  try {
    const serialized = JSON.stringify(payload);
    if (serialized.length < 1_500_000) {
      sessionStorage.setItem(STOREFRONT_CACHE_KEY, serialized);
    }
  } catch {
    // Ignore quota/storage errors
  }
}

function sanitizeIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result.slice(-READ_NOTIFICATIONS_MAX_IDS);
}

function readNotificationIdsFromCookie(): string[] {
  try {
    const prefix = `${READ_NOTIFICATIONS_KEY}=`;
    const match = document.cookie
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(prefix));
    if (!match) return [];
    const raw = decodeURIComponent(match.slice(prefix.length));
    return sanitizeIdList(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeNotificationIdsToCookie(ids: string[]): void {
  try {
    const compact = ids.slice(-READ_NOTIFICATIONS_COOKIE_MAX_IDS);
    const encoded = encodeURIComponent(JSON.stringify(compact));
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${READ_NOTIFICATIONS_KEY}=${encoded}; path=/; max-age=31536000; SameSite=Lax${secure}`;
  } catch {
    // Cookie unavailable
  }
}

function loadReadNotificationIds(): string[] {
  const fromStorage = (() => {
    try {
      const raw = localStorage.getItem(READ_NOTIFICATIONS_KEY);
      if (!raw) return [];
      return sanitizeIdList(JSON.parse(raw));
    } catch {
      return [];
    }
  })();
  const fromCookie = readNotificationIdsFromCookie();
  if (fromStorage.length === 0) return fromCookie;
  if (fromCookie.length === 0) return fromStorage;
  return sanitizeIdList([...fromCookie, ...fromStorage]);
}

function saveReadNotificationIds(ids: string[]): string[] {
  const merged = sanitizeIdList([...loadReadNotificationIds(), ...ids]);
  try {
    localStorage.setItem(READ_NOTIFICATIONS_KEY, JSON.stringify(merged));
  } catch {
    // Storage unavailable
  }
  writeNotificationIdsToCookie(merged);
  return merged;
}

function mergeIdLists(a: string[], b: string[]): string[] {
  return sanitizeIdList([...a, ...b]);
}

function areSameIdLists(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function PublicBlogShell() {
  const [initialCache] = useState<StorefrontCachePayload | null>(() =>
    readStorefrontCache(),
  );
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() =>
    initialCache?.siteSettings
      ? {
          ...DEFAULT_SITE_SETTINGS,
          ...initialCache.siteSettings,
          headerLogoImage:
            initialCache.siteSettings.headerLogoImage || getCachedHeaderLogoRef(),
        }
      : {
          ...DEFAULT_SITE_SETTINGS,
          headerLogoImage: getCachedHeaderLogoRef(),
        },
  );
  const [publishedArticles, setPublishedArticles] = useState<Article[]>(
    () => initialCache?.articles ?? [],
  );
  const [digitalBooks, setDigitalBooks] = useState<DigitalBook[]>(
    () => initialCache?.digitalBooks ?? [],
  );
  const [activeBookId, setActiveBookId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get('book');
    } catch {
      return null;
    }
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    () => initialCache?.notifications ?? [],
  );
  const [voices, setVoices] = useState<VoiceItem[]>(
    () => initialCache?.voices ?? [],
  );
  const [isLoadingStorefront, setIsLoadingStorefront] = useState(
    () => !(initialCache && initialCache.articles.length > 0),
  );
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(
    () => initialCache?.likeCounts ?? {},
  );
  const [likedIds, setLikedIds] = useState<string[]>(() => loadLikedArticleIds());
  const [likeBusyIds, setLikeBusyIds] = useState<Record<string, boolean>>({});
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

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

  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() =>
    loadReadNotificationIds(),
  );

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarkedIds));
    } catch {
      // Storage unavailable
    }
  }, [bookmarkedIds]);

  const syncReadNotificationsFromStorage = useCallback(() => {
    const stored = loadReadNotificationIds();
    if (stored.length === 0) return;
    setReadNotificationIds((prev) => {
      const merged = mergeIdLists(prev, stored);
      return areSameIdLists(prev, merged) ? prev : merged;
    });
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== READ_NOTIFICATIONS_KEY && event.key !== null) return;
      syncReadNotificationsFromStorage();
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('pageshow', syncReadNotificationsFromStorage);
    const unsubscribeLogo = subscribeHeaderLogoChange(() => {
      const nextLogo = getCachedHeaderLogoRef();
      setSiteSettings((prev) =>
        prev.headerLogoImage === nextLogo
          ? prev
          : { ...prev, headerLogoImage: nextLogo },
      );
    });
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('pageshow', syncReadNotificationsFromStorage);
      unsubscribeLogo();
    };
  }, [syncReadNotificationsFromStorage]);

  useEffect(() => {
    saveLikedArticleIds(likedIds);
  }, [likedIds]);

  const refreshPublicBlogSilently = useCallback(async () => {
    try {
      const [
        list,
        loadedSettings,
        loadedLikes,
        loadedNotifications,
        loadedBooks,
        loadedVoices,
      ] = await Promise.all([
        fetchPublishedArticles().catch(() => null),
        fetchSiteSettings().catch(() => null),
        fetchAllArticleLikes().catch(() => null),
        fetchActiveNotifications().catch(() => null),
        fetchPublishedDigitalBooks().catch(() => null),
        fetchActiveVoices().catch((err) => {
          console.warn('Failed to load active voices:', err);
          return null;
        }),
      ]);
      if (list !== null) setPublishedArticles(list);
      if (loadedSettings !== null) setSiteSettings(loadedSettings);
      if (loadedLikes !== null) setLikeCounts(loadedLikes);
      if (loadedNotifications !== null) setNotifications(loadedNotifications);
      if (loadedBooks !== null) setDigitalBooks(loadedBooks);
      if (loadedVoices !== null) setVoices(loadedVoices);
      if (list !== null || loadedBooks !== null || loadedSettings !== null || loadedVoices !== null) {
        const prev = readStorefrontCache();
        writeStorefrontCache({
          savedAt: Date.now(),
          articles: list ?? prev?.articles ?? [],
          digitalBooks: loadedBooks ?? prev?.digitalBooks ?? [],
          notifications: loadedNotifications ?? prev?.notifications ?? [],
          voices: loadedVoices ?? prev?.voices ?? [],
          likeCounts: loadedLikes ?? prev?.likeCounts ?? {},
          siteSettings: loadedSettings ?? prev?.siteSettings,
        });
      }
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
    if (!initialCache || initialCache.articles.length === 0) {
      setIsLoadingStorefront(true);
    }
    try {
      await refreshPublicBlogSilently();
    } finally {
      setIsLoadingStorefront(false);
    }
  }, [initialCache, refreshPublicBlogSilently]);

  useEffect(() => {
    void loadPublicBlog();
  }, [loadPublicBlog]);

  useEffect(() => {
    let lastRefreshAt = Date.now();
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      syncReadNotificationsFromStorage();
      const now = Date.now();
      if (now - lastRefreshAt < 2000) return;
      lastRefreshAt = now;
      void refreshPublicBlogSilently();
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [refreshPublicBlogSilently, syncReadNotificationsFromStorage]);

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

  const activeDigitalBook = useMemo(() => {
    if (!activeBookId) return null;
    return digitalBooks.find((b) => b.id === activeBookId) ?? null;
  }, [activeBookId, digitalBooks]);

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
    void refreshPublicBlogSilently();
  };

  const handleMarkNotificationRead = (id: string) => {
    const merged = saveReadNotificationIds([id]);
    setReadNotificationIds((prev) => {
      const next = mergeIdLists(prev, merged);
      return areSameIdLists(prev, next) ? prev : next;
    });
  };

  const handleMarkAllNotificationsRead = () => {
    const allIds = notifications.map((n) => n.id);
    const merged = saveReadNotificationIds(allIds);
    setReadNotificationIds((prev) => {
      const next = mergeIdLists(prev, merged);
      return areSameIdLists(prev, next) ? prev : next;
    });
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

  const showInitialBrandLoader = isLoadingStorefront;

  return (
    <div className="relative min-h-screen flex flex-col bg-white text-[#222222] dark:bg-[#111110] dark:text-[#F2F0EB] transition-colors duration-200">
      <AnimatePresence>
        {showInitialBrandLoader && (
          <BrandLogoLoader
            key="kou-initial-brand-loader"
            variant="fullscreen"
            logoSrc={siteSettings.headerLogoImage}
            label={`${siteSettings.siteName || 'KOU Gadget'} を読み込んでいます`}
          />
        )}
      </AnimatePresence>
      {siteSettings.sitePaused ? (
        <MaintenanceView />
      ) : (
        <>
          <Header
            siteName={siteSettings.siteName}
            logoSrc={siteSettings.headerLogoImage}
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
          />

          <SiteAnnouncementBar siteSettings={siteSettings} />

          <div className="relative z-10 flex-1">
            {route.view === 'storefront' && (
              <StorefrontView
                articles={storefrontArticles}
                isLoading={isLoadingStorefront}
                activeCategory={activeCategory}
                isSearchOpen={isSearchOpen}
                siteName={siteSettings.siteName}
                logoSrc={siteSettings.headerLogoImage}
                youtubeVideos={siteSettings.youtubeVideos}
                youtubeSliderIntervalSec={siteSettings.youtubeSliderIntervalSec}
                faqItems={siteSettings.faqItems}
                voices={voices}
                digitalBooks={digitalBooks}
                socialYoutube={siteSettings.socialYoutube}
                likeCounts={likeCounts}
                likedIds={likedIds}
                likeBusyIds={likeBusyIds}
                onToggleLike={handleToggleLike}
                onOpenArticle={navigateToArticle}
                onOpenDigitalBook={(book) => {
                  setActiveBookId(book.id);
                  window.history.replaceState(
                    null,
                    '',
                    `${window.location.pathname}?book=${encodeURIComponent(book.id)}`,
                  );
                }}
                onCloseSearch={() => setIsSearchOpen(false)}
                onOpenContact={navigateToContact}
              />
            )}

            {route.view === 'article' && activeReadingArticle && (
              <Suspense
                fallback={
                  <BrandLogoLoader
                    variant="section"
                    logoSrc={siteSettings.headerLogoImage}
                    label="記事を読み込んでいます"
                  />
                }
              >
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
                />
              </Suspense>
            )}

            {route.view === 'contact' && (
              <Suspense fallback={null}>
                <ContactView
                  contactFormSetting={siteSettings.contactFormUrl}
                  voices={voices}
                  onBackHome={() => navigateToStorefront('すべて')}
                />
              </Suspense>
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

          {activeDigitalBook && (
            <Suspense fallback={null}>
              <DigitalBookReaderModal
                book={activeDigitalBook}
                onClose={() => {
                  setActiveBookId(null);
                  const url = new URL(window.location.href);
                  if (url.searchParams.has('book')) {
                    url.searchParams.delete('book');
                    window.history.replaceState(
                      null,
                      '',
                      `${url.pathname}${url.search}`,
                    );
                  }
                }}
              />
            </Suspense>
          )}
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

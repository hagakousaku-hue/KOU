import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { MotionConfig } from 'motion/react';
import { ArrowLeft, ExternalLink, Moon, Sun } from 'lucide-react';
import { AdminStudioView, type AdminStudioTab } from './components/AdminStudioView';
import { ArticleDetailView } from './components/ArticleDetailView';
import { ArticleEditorView } from './components/ArticleEditorView';
import { DigitalBookReaderModal } from './components/DigitalBookReaderModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { SiteAnnouncementBar, SiteFooter } from './components/PublicSiteChrome';
import { SiteLogoImage } from './components/SiteLogoImage';
import { STARTER_ARTICLES } from './data/starterArticles';
import {
  createArticle,
  deleteArticle,
  duplicateArticle,
  fetchAllArticlesAdmin,
  seedStarterArticles,
  toggleArticleFeatured,
  toggleArticleMonthly,
  toggleArticleStatus,
  updateArticle,
} from './lib/articles';
import { getCachedHeaderLogoRef, subscribeHeaderLogoChange } from './lib/brandLogo';
import {
  deleteDigitalBook,
  fetchAllDigitalBooksAdmin,
  toggleDigitalBookStatus,
} from './lib/digitalBooks';
import { auth, db, signInWithGoogle, signOutAdmin } from './lib/firebase';
import { fetchAllArticleLikes } from './lib/likes';
import {
  createNotification,
  deleteNotification,
  fetchAllNotificationsAdmin,
  toggleNotificationActive,
  updateNotification,
} from './lib/notifications';
import { fetchSiteSettings, saveSiteSettings } from './lib/settings';
import {
  createVoice,
  deleteVoice,
  fetchAllVoicesAdmin,
  toggleVoiceActive,
  updateVoice,
} from './lib/voices';
import {
  createArticleStock,
  deleteArticleStock,
  fetchAllArticleStocksAdmin,
  updateArticleStock,
  updateArticleStockStatus,
} from './lib/stocks';
import {
  DEFAULT_SITE_SETTINGS,
  OWNER_EMAIL,
  type Article,
  type ArticleFormInput,
  type ArticleStatus,
  type ArticleStock,
  type ArticleStockFormInput,
  type ArticleStockStatus,
  type DigitalBook,
  type NotificationFormInput,
  type NotificationItem,
  type SiteSettings,
  type VoiceFormInput,
  type VoiceItem,
} from './types/blog';

const THEME_KEY = 'monolith_theme_v1';

type AdminRoute =
  | { view: 'studio' }
  | {
      view: 'editor';
      articleId?: string;
      initialDraft?: Partial<ArticleFormInput>;
      sourceStockId?: string;
      draftKey?: string;
    }
  | { view: 'preview'; articleId: string };

function AdminShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => ({
    ...DEFAULT_SITE_SETTINGS,
    headerLogoImage: getCachedHeaderLogoRef(),
  }));
  const [adminArticles, setAdminArticles] = useState<Article[]>([]);
  const [adminStocks, setAdminStocks] = useState<ArticleStock[]>([]);
  const [adminDigitalBooks, setAdminDigitalBooks] = useState<DigitalBook[]>([]);
  const [previewBook, setPreviewBook] = useState<DigitalBook | null>(null);
  const [adminNotifications, setAdminNotifications] = useState<NotificationItem[]>(
    [],
  );
  const [adminVoices, setAdminVoices] = useState<VoiceItem[]>([]);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);

  const [route, setRoute] = useState<AdminRoute>({ view: 'studio' });
  const [studioTab, setStudioTab] = useState<AdminStudioTab>(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (
        tabParam === 'books' ||
        tabParam === 'stocks' ||
        tabParam === 'notifications' ||
        tabParam === 'voices' ||
        tabParam === 'assistant' ||
        tabParam === 'profile'
      ) {
        return tabParam;
      }
    } catch {
      // Ignore URL parse error
    }
    return 'articles';
  });
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [isSavingEditor, setIsSavingEditor] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    try {
      localStorage.setItem(THEME_KEY, isDarkMode ? 'dark' : 'light');
    } catch {
      // Storage unavailable
    }
  }, [isDarkMode]);

  const refreshAdminData = useCallback(async () => {
    setIsLoadingAdmin(true);
    try {
      const [
        list,
        loadedSettings,
        loadedLikes,
        loadedNotifications,
        loadedStocks,
        loadedBooks,
        loadedVoices,
      ] = await Promise.all([
        fetchAllArticlesAdmin(),
        fetchSiteSettings(),
        fetchAllArticleLikes().catch(() => ({} as Record<string, number>)),
        fetchAllNotificationsAdmin().catch(() => [] as NotificationItem[]),
        fetchAllArticleStocksAdmin().catch(() => [] as ArticleStock[]),
        fetchAllDigitalBooksAdmin().catch(() => [] as DigitalBook[]),
        fetchAllVoicesAdmin().catch((err) => {
          console.warn('Failed to load admin voices:', err);
          return [] as VoiceItem[];
        }),
      ]);
      setAdminArticles(list);
      setSiteSettings(loadedSettings);
      setLikeCounts(loadedLikes);
      setAdminNotifications(loadedNotifications);
      setAdminStocks(loadedStocks);
      setAdminDigitalBooks(loadedBooks);
      setAdminVoices(loadedVoices);
    } finally {
      setIsLoadingAdmin(false);
    }
  }, []);

  useEffect(() => {
    void fetchSiteSettings().then(setSiteSettings).catch(() => {});
    return subscribeHeaderLogoChange(() => {
      const nextLogo = getCachedHeaderLogoRef();
      setSiteSettings((prev) =>
        prev.headerLogoImage === nextLogo
          ? prev
          : { ...prev, headerLogoImage: nextLogo },
      );
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsAdmin(false);
        setAdminArticles([]);
        setAdminStocks([]);
        setAdminDigitalBooks([]);
        setAuthReady(true);
        return;
      }

      if (nextUser.email === OWNER_EMAIL) {
        setIsAdmin(true);
        setAuthReady(true);
        void refreshAdminData();
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
        const allowed = adminSnap.exists();
        setIsAdmin(allowed);
        if (allowed) {
          void refreshAdminData();
        }
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [refreshAdminData]);

  const editingArticle = useMemo(() => {
    if (route.view !== 'editor' || !route.articleId) return null;
    return adminArticles.find((a) => a.id === route.articleId) ?? null;
  }, [route, adminArticles]);

  const previewArticle = useMemo(() => {
    if (route.view !== 'preview') return null;
    return adminArticles.find((a) => a.id === route.articleId) ?? null;
  }, [route, adminArticles]);

  const sitePreviewArticles = useMemo(() => {
    const published = adminArticles.filter((a) => a.status === 'published');
    if (published.length > 0) return published;
    return STARTER_ARTICLES.map((item) => ({
      ...item,
      authorId: 'starter',
    }));
  }, [adminArticles]);

  const previewRelatedArticles = useMemo(() => {
    if (!previewArticle) return [];
    const pool = sitePreviewArticles.filter((a) => a.id !== previewArticle.id);
    const sameCat = pool.filter((a) => a.category === previewArticle.category);
    const others = pool.filter((a) => a.category !== previewArticle.category);
    return [...sameCat, ...others].slice(0, 3);
  }, [previewArticle, sitePreviewArticles]);

  const handleSaveEditor = async (
    input: ArticleFormInput,
    targetStatus: ArticleStatus,
  ) => {
    if (!user) return;
    setIsSavingEditor(true);
    try {
      const payload = { ...input, status: targetStatus };
      if (editingArticle) {
        await updateArticle(editingArticle.id, payload);
        showToast(
          targetStatus === 'published'
            ? '記事を更新して公開しました。'
            : '下書きを更新しました。',
        );
      } else {
        await createArticle(payload, user.uid);
        showToast(
          targetStatus === 'published'
            ? '新しい記事を公開しました。'
            : '新しい下書きを保存しました。',
        );
      }
      await refreshAdminData();
      setRoute({ view: 'studio' });
    } finally {
      setIsSavingEditor(false);
    }
  };

  const handleToggleStatus = async (article: Article) => {
    const nextStatus: ArticleStatus =
      article.status === 'published' ? 'draft' : 'published';
    setActionBusyId(article.id);
    try {
      await toggleArticleStatus(
        article.id,
        nextStatus,
        article.publishedAt || new Date().toISOString().slice(0, 10),
      );
      await refreshAdminData();
      showToast(
        nextStatus === 'published'
          ? '記事を公開しました。'
          : '記事を下書きに戻しました。',
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleFeatured = async (article: Article) => {
    setActionBusyId(article.id);
    try {
      const nextFeatured = !article.isFeatured;
      await toggleArticleFeatured(article.id, nextFeatured);
      await refreshAdminData();
      if (nextFeatured) {
        showToast(
          article.status === 'published'
            ? '注目記事に設定しました。ホーム画面のトップ記事に反映されます。'
            : '注目記事に設定しました（公開するとホーム画面のトップに表示されます）。',
        );
      } else {
        showToast('注目設定を解除しました。');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleMonthly = async (article: Article) => {
    setActionBusyId(article.id);
    try {
      const nextMonthly = !article.isMonthly;
      await toggleArticleMonthly(article.id, nextMonthly, article.category);
      await refreshAdminData();
      if (nextMonthly) {
        showToast(
          article.status === 'published'
            ? '月刊記事に設定しました。ホーム画面の月刊スペースに表示されます。'
            : '月刊記事に設定しました（公開するとホーム画面の月刊スペースに表示されます）。',
        );
      } else {
        showToast('月刊設定を解除しました。');
      }
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDuplicate = async (article: Article) => {
    if (!user) return;
    setActionBusyId(article.id);
    try {
      await duplicateArticle(article, user.uid);
      await refreshAdminData();
      showToast('記事を複製して下書きに保存しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async (articleId: string) => {
    setActionBusyId(articleId);
    try {
      await deleteArticle(articleId);
      await refreshAdminData();
      showToast('記事を削除しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSeedStarters = async () => {
    if (!user) return;
    await seedStarterArticles(
      user.uid,
      siteSettings.authorName || user.displayName || 'KOU',
    );
    await refreshAdminData();
    showToast('初期サンプル記事6本をデータベースへ登録しました。');
  };

  const handleSaveSettings = async (next: SiteSettings) => {
    const saved = await saveSiteSettings(next);
    setSiteSettings(saved);
    showToast('ブログ設定とプロフィールを更新しました。');
  };

  const handleToggleSitePaused = async (nextPaused: boolean) => {
    const saved = await saveSiteSettings({
      ...siteSettings,
      sitePaused: nextPaused,
    });
    setSiteSettings(saved);
    showToast(
      nextPaused
        ? 'サイトを一時停止（メンテナンス表示）に切り替えました。'
        : 'サイトの公開を再開しました。',
    );
  };

  const handleSaveNotification = async (
    input: NotificationFormInput,
    existingId?: string,
  ) => {
    if (!user) return;
    if (existingId) {
      await updateNotification(existingId, input);
      showToast('お知らせ通知を更新しました。');
    } else {
      await createNotification(input, user.uid);
      showToast('お知らせ通知を配信しました。');
    }
    await refreshAdminData();
  };

  const handleToggleNotificationActive = async (item: NotificationItem) => {
    const nextActive = !item.isActive;
    setActionBusyId(item.id);
    try {
      await toggleNotificationActive(item.id, nextActive);
      await refreshAdminData();
      showToast(
        nextActive
          ? 'お知らせ通知の配信を再開しました。'
          : 'お知らせ通知を非表示にしました。',
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    setActionBusyId(id);
    try {
      await deleteNotification(id);
      await refreshAdminData();
      showToast('お知らせ通知を削除しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const invalidateStorefrontCache = () => {
    try {
      sessionStorage.removeItem('kou_storefront_cache_v1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleSaveVoice = async (
    input: VoiceFormInput,
    existingId?: string,
  ) => {
    if (!user) return;
    if (existingId) {
      await updateVoice(existingId, input);
      showToast('読者の声を更新しました。');
    } else {
      await createVoice(input, user.uid);
      showToast('読者の声を追加しました。');
    }
    invalidateStorefrontCache();
    await refreshAdminData();
  };

  const handleToggleVoiceActive = async (item: VoiceItem) => {
    setActionBusyId(item.id);
    try {
      await toggleVoiceActive(item.id, !item.isActive);
      invalidateStorefrontCache();
      await refreshAdminData();
      showToast(
        !item.isActive
          ? '読者の声を公開表示にしました。'
          : '読者の声を非公開にしました。',
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteVoice = async (id: string) => {
    setActionBusyId(id);
    try {
      await deleteVoice(id);
      invalidateStorefrontCache();
      await refreshAdminData();
      showToast('読者の声を削除しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveStock = async (
    input: ArticleStockFormInput,
    existingId?: string,
  ): Promise<ArticleStock | void> => {
    if (!user) return;
    let saved: ArticleStock | undefined;
    if (existingId) {
      await updateArticleStock(existingId, input);
      showToast('記事ストックを更新しました。');
    } else {
      saved = await createArticleStock(input, user.uid);
      showToast('記事ストックに保存しました。');
    }
    await refreshAdminData();
    return saved;
  };

  const handleUpdateStockStatus = async (
    id: string,
    status: ArticleStockStatus,
  ) => {
    setActionBusyId(id);
    try {
      await updateArticleStockStatus(id, status);
      await refreshAdminData();
      showToast('ストックのステータスを更新しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteStock = async (id: string) => {
    setActionBusyId(id);
    try {
      await deleteArticleStock(id);
      await refreshAdminData();
      showToast('記事ストックを削除しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleDigitalBookStatus = async (book: DigitalBook) => {
    const nextStatus: ArticleStatus =
      book.status === 'published' ? 'draft' : 'published';
    setActionBusyId(book.id);
    try {
      await toggleDigitalBookStatus(book.id, nextStatus);
      await refreshAdminData();
      showToast(
        nextStatus === 'published'
          ? 'デジタル本を公開しました。'
          : 'デジタル本を下書き（非公開）にしました。',
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteDigitalBook = async (bookId: string) => {
    setActionBusyId(bookId);
    try {
      await deleteDigitalBook(bookId);
      await refreshAdminData();
      showToast('デジタル本を削除しました。');
    } finally {
      setActionBusyId(null);
    }
  };

  const handlePromoteStockToDraft = (stock: ArticleStock) => {
    setRoute({
      view: 'editor',
      initialDraft: {
        title: stock.title,
        category: stock.category,
        content: stock.content,
        tags: stock.tags,
        citations: stock.referenceUrl
          ? [{ source: stock.title, url: stock.referenceUrl, quote: '' }]
          : [],
      },
      sourceStockId: stock.id,
      draftKey: `stock-${stock.id}-${Date.now()}`,
    });
    showToast('ストック内容を新規記事エディタに読み込みました。');
  };

  const isInSitePreview = route.view === 'preview' && previewArticle !== null;

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        isInSitePreview
          ? 'bg-white text-[#222222] dark:bg-[#111110] dark:text-[#F2F0EB]'
          : 'bg-[#F7F8FA] text-[#161614] dark:bg-[#111110] dark:text-[#F2F0EB]'
      }`}
    >
      {/* Top Bar: Admin Studio Bar vs Slim Preview Control Bar */}
      {isInSitePreview && previewArticle ? (
        <div className="bg-[#161614] text-[#F2F0EB] border-b border-stone-800 px-4 sm:px-6 py-2.5">
          <div className="max-w-[1140px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setRoute({ view: 'studio' })}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>管理一覧へ戻る</span>
              </button>
              <span aria-hidden="true" className="text-stone-600">
                ·
              </span>
              <span className="text-xs font-semibold text-[#93C5FD] whitespace-nowrap">
                {previewArticle.status === 'published'
                  ? 'サイト内プレビュー（公開中）'
                  : 'サイト内プレビュー（下書き）'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setRoute({ view: 'editor', articleId: previewArticle.id })
                }
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap cursor-pointer"
              >
                この記事を編集
              </button>
              {previewArticle.status === 'published' && (
                <a
                  href={`/?post=${encodeURIComponent(previewArticle.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-stone-700 text-stone-200 hover:bg-stone-800 transition-colors whitespace-nowrap"
                >
                  <span>公開ページを開く</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      ) : (
        <header className="sticky top-0 z-30 border-b border-stone-200/80 dark:border-stone-800/80 bg-white/[0.98] dark:bg-[#141413]/[0.98]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setRoute({ view: 'studio' })}
              className="flex items-center gap-2.5 shrink-0 cursor-pointer"
            >
              <SiteLogoImage
                src={siteSettings.headerLogoImage}
                alt={siteSettings.siteName || 'KOU Gadget'}
                className="h-8 w-auto max-w-[150px] object-contain dark:brightness-125"
              />
              <span className="hidden sm:inline text-xs font-medium text-stone-400 dark:text-stone-500 border-l border-stone-200 dark:border-stone-800 pl-2.5 whitespace-nowrap">
                管理スタジオ
              </span>
            </button>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {route.view === 'editor' && (
                <button
                  type="button"
                  onClick={() => setRoute({ view: 'studio' })}
                  className="px-3 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:text-[#161614] dark:hover:text-[#F2F0EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  管理一覧へ
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsDarkMode((prev) => !prev)}
                aria-label={isDarkMode ? 'ライトモードに切替' : 'ダークモードに切替'}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isDarkMode ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">
                  {isDarkMode ? 'ライト' : 'ダーク'}
                </span>
              </button>

              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-stone-400 dark:hover:border-stone-500 transition-colors whitespace-nowrap shrink-0"
              >
                <span>公開サイト</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </header>
      )}

      <div className="flex-1 flex flex-col">
        {route.view === 'studio' && (
          <AdminStudioView
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            articles={adminArticles}
            stocks={adminStocks}
            digitalBooks={adminDigitalBooks}
            notifications={adminNotifications}
            voices={adminVoices}
            likeCounts={likeCounts}
            siteSettings={siteSettings}
            isLoading={isLoadingAdmin}
            actionBusyId={actionBusyId}
            activeTab={studioTab}
            onChangeTab={setStudioTab}
            onSignIn={async () => {
              await signInWithGoogle();
            }}
            onSignOut={async () => {
              await signOutAdmin();
              showToast('ログアウトしました。');
            }}
            onCreateNew={() => setRoute({ view: 'editor' })}
            onEditArticle={(id) => setRoute({ view: 'editor', articleId: id })}
            onPreviewArticle={(id) => setRoute({ view: 'preview', articleId: id })}
            onToggleStatus={handleToggleStatus}
            onToggleFeatured={handleToggleFeatured}
            onToggleMonthly={handleToggleMonthly}
            onDuplicateArticle={handleDuplicate}
            onDeleteArticle={handleDelete}
            onSeedStarters={handleSeedStarters}
            onSaveStock={async (input, existingId) => {
              await handleSaveStock(input, existingId);
            }}
            onUpdateStockStatus={handleUpdateStockStatus}
            onDeleteStock={handleDeleteStock}
            onPromoteStockToDraft={handlePromoteStockToDraft}
            onSaveNotification={handleSaveNotification}
            onToggleNotificationActive={handleToggleNotificationActive}
            onDeleteNotification={handleDeleteNotification}
            onSaveVoice={handleSaveVoice}
            onToggleVoiceActive={handleToggleVoiceActive}
            onDeleteVoice={handleDeleteVoice}
            onRefreshDigitalBooks={refreshAdminData}
            onToggleDigitalBookStatus={handleToggleDigitalBookStatus}
            onDeleteDigitalBook={handleDeleteDigitalBook}
            onPreviewDigitalBook={(book) => setPreviewBook(book)}
            onNotify={showToast}
            onSaveSiteSettings={handleSaveSettings}
            onToggleSitePaused={handleToggleSitePaused}
            onOpenGeneratedDraft={(draft) =>
              setRoute({
                view: 'editor',
                initialDraft: draft,
                draftKey: `gemini-${Date.now()}`,
              })
            }
          />
        )}

        {route.view === 'editor' && (
          <ArticleEditorView
            key={editingArticle?.id ?? route.draftKey ?? 'new-article'}
            existingArticle={editingArticle}
            initialDraft={route.initialDraft ?? null}
            initialStockId={route.sourceStockId ?? null}
            stocks={adminStocks}
            authorId={user?.uid ?? ''}
            defaultAuthorName={siteSettings.authorName || user?.displayName || 'KOU'}
            siteSettings={siteSettings}
            allArticles={sitePreviewArticles}
            isSaving={isSavingEditor}
            onCancel={() => setRoute({ view: 'studio' })}
            onSave={handleSaveEditor}
            onSaveStock={handleSaveStock}
            onDeleteStock={handleDeleteStock}
          />
        )}

        {isInSitePreview && previewArticle && (
          <>
            <Header
              siteName={siteSettings.siteName}
              logoSrc={siteSettings.headerLogoImage}
              activeCategory={previewArticle.category || 'すべて'}
              route={{ view: 'article', articleId: previewArticle.id }}
              isSearchOpen={false}
              onSelectCategory={() =>
                showToast('記事一覧やトップページは右上の「公開サイトを開く」から確認できます。')
              }
              onToggleSearch={() =>
                showToast('検索画面は公開サイト側でご利用いただけます。')
              }
              onOpenContact={() =>
                showToast('お問い合わせページは公開サイトのヘッダーから確認できます。')
              }
            />
            <SiteAnnouncementBar siteSettings={siteSettings} />
            <div className="flex-1">
              <ArticleDetailView
                settings={siteSettings}
                article={previewArticle}
                allArticles={sitePreviewArticles}
                relatedArticles={previewRelatedArticles}
                isBookmarked={false}
                likeCount={likeCounts[previewArticle.id] ?? 0}
                isLiked={false}
                onBack={() => setRoute({ view: 'studio' })}
                onSelectCategory={() =>
                  showToast('カテゴリー絞り込みは公開サイト側で動作します。')
                }
                onOpenArticle={(targetId) => {
                  const existsInAdmin = adminArticles.some((a) => a.id === targetId);
                  if (existsInAdmin) {
                    setRoute({ view: 'preview', articleId: targetId });
                  } else {
                    showToast('サンプル記事のプレビューは公開サイトから確認できます。');
                  }
                }}
                onToggleBookmark={() =>
                  showToast('プレビュー中のためブックマーク保存は無効です。')
                }
              />
            </div>
            <SiteFooter
              siteSettings={siteSettings}
              onSelectCategory={() =>
                showToast('カテゴリー絞り込みは公開サイト側で動作します。')
              }
              onOpenContact={() =>
                showToast('お問い合わせページは公開サイト側で確認できます。')
              }
            />
          </>
        )}
      </div>

      <DigitalBookReaderModal
        book={previewBook}
        onClose={() => setPreviewBook(null)}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 text-xs font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function AdminApp() {
  return (
    <ErrorBoundary isAdmin>
      <MotionConfig reducedMotion="user">
        <AdminShell />
      </MotionConfig>
    </ErrorBoundary>
  );
}

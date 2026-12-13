import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, ExternalLink, Moon, Sun } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AdminStudioView } from './components/AdminStudioView';
import { ArticleEditorView } from './components/ArticleEditorView';
import { CoverImage } from './components/CoverImage';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  createArticle,
  deleteArticle,
  duplicateArticle,
  fetchAllArticlesAdmin,
  seedStarterArticles,
  toggleArticleFeatured,
  toggleArticleStatus,
  updateArticle,
} from './lib/articles';
import { auth, db, signInWithGoogle, signOutAdmin } from './lib/firebase';
import { fetchSiteSettings, saveSiteSettings } from './lib/settings';
import {
  DEFAULT_SITE_SETTINGS,
  OWNER_EMAIL,
  type Article,
  type ArticleFormInput,
  type ArticleStatus,
  type SiteSettings,
} from './types/blog';

const THEME_KEY = 'monolith_theme_v1';

type AdminRoute =
  | { view: 'studio' }
  | { view: 'editor'; articleId?: string }
  | { view: 'preview'; articleId: string };

function AdminShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS,
  );
  const [adminArticles, setAdminArticles] = useState<Article[]>([]);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);

  const [route, setRoute] = useState<AdminRoute>({ view: 'studio' });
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
      const [list, loadedSettings] = await Promise.all([
        fetchAllArticlesAdmin(),
        fetchSiteSettings(),
      ]);
      setAdminArticles(list);
      setSiteSettings(loadedSettings);
    } finally {
      setIsLoadingAdmin(false);
    }
  }, []);

  useEffect(() => {
    void fetchSiteSettings().then(setSiteSettings).catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.emailVerified) {
        setIsAdmin(false);
        setAdminArticles([]);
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
      await toggleArticleFeatured(article.id, !article.isFeatured);
      await refreshAdminData();
      showToast(
        !article.isFeatured
          ? 'ピックアップ記事に設定しました。'
          : 'ピックアップを解除しました。',
      );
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

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#161614] dark:bg-[#111110] dark:text-[#F2F0EB] transition-colors duration-200">
      {/* Standalone Studio Top Bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 dark:border-stone-800/80 bg-white/95 dark:bg-[#141413]/95 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setRoute({ view: 'studio' })}
            className="flex items-center gap-3 shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/______________5___1__f4990815.png"
              alt={siteSettings.siteName || 'KOU Gadget'}
              className="h-9 w-auto object-contain dark:brightness-125"
            />
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 whitespace-nowrap">
              Studio
            </span>
          </button>

          <nav
            aria-label="スタジオメニュー"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-400"
          >
            <button
              type="button"
              onClick={() => setRoute({ view: 'studio' })}
              className={`whitespace-nowrap shrink-0 cursor-pointer ${
                route.view === 'studio'
                  ? 'text-[#161614] dark:text-[#F2F0EB]'
                  : 'hover:text-[#161614] dark:hover:text-[#F2F0EB]'
              }`}
            >
              管理一覧
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setRoute({ view: 'editor' })}
                className={`whitespace-nowrap shrink-0 cursor-pointer ${
                  route.view === 'editor'
                    ? 'text-[#161614] dark:text-[#F2F0EB]'
                    : 'hover:text-[#161614] dark:hover:text-[#F2F0EB]'
                }`}
              >
                新規執筆
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsDarkMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:text-[#161614] dark:hover:text-[#F2F0EB] cursor-pointer"
            >
              {isDarkMode ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              <span>{isDarkMode ? 'ライト' : 'ダーク'}</span>
            </button>
          </nav>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] hover:border-stone-400 dark:hover:border-stone-500 transition-colors whitespace-nowrap shrink-0"
          >
            <span>公開サイトを開く</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <div className="flex-1">
        {route.view === 'studio' && (
          <AdminStudioView
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            articles={adminArticles}
            siteSettings={siteSettings}
            isLoading={isLoadingAdmin}
            actionBusyId={actionBusyId}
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
            onDuplicateArticle={handleDuplicate}
            onDeleteArticle={handleDelete}
            onSeedStarters={handleSeedStarters}
            onSaveSiteSettings={handleSaveSettings}
          />
        )}

        {route.view === 'editor' && (
          <ArticleEditorView
            key={editingArticle?.id ?? 'new-article'}
            existingArticle={editingArticle}
            defaultAuthorName={siteSettings.authorName || user?.displayName || 'KOU'}
            isSaving={isSavingEditor}
            onCancel={() => setRoute({ view: 'studio' })}
            onSave={handleSaveEditor}
          />
        )}

        {route.view === 'preview' && previewArticle && (
          <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 pb-20">
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setRoute({ view: 'studio' })}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>管理一覧へ戻る</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRoute({ view: 'editor', articleId: previewArticle.id })
                  }
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  この記事を編集
                </button>
                {previewArticle.status === 'published' && (
                  <a
                    href={`/?post=${encodeURIComponent(previewArticle.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <span>公開ページで確認</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            <article className="mt-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6 sm:p-10">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                  {previewArticle.category}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {previewArticle.publishedAt}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {previewArticle.status === 'published' ? '公開中' : '下書きプレビュー'}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold leading-snug mt-3 text-[#161614] dark:text-[#F2F0EB]">
                {previewArticle.title}
              </h1>

              <p className="mt-3 text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                {previewArticle.excerpt}
              </p>

              <figure className="my-7">
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
                  <CoverImage
                    src={previewArticle.coverImage}
                    alt={previewArticle.title}
                    category={previewArticle.category}
                  />
                </div>
                {previewArticle.coverCaption && (
                  <figcaption className="mt-2 text-xs italic text-stone-500">
                    {previewArticle.coverCaption}
                  </figcaption>
                )}
              </figure>

              {previewArticle.specs.length > 0 && (
                <dl className="mb-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 px-5 py-3 divide-y divide-stone-200/70 dark:divide-stone-800/70 text-xs sm:text-sm">
                  {previewArticle.specs.map((spec, idx) => (
                    <div
                      key={idx}
                      className="py-2 flex items-baseline justify-between gap-4"
                    >
                      <dt className="text-stone-500">{spec.label}</dt>
                      <dd className="font-medium font-mono-tabular">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              <div className="editorial-prose text-[#1E1E1B] dark:text-[#E5E2DC]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {previewArticle.content}
                </ReactMarkdown>
              </div>
            </article>
          </main>
        )}
      </div>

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
    <ErrorBoundary>
      <AdminShell />
    </ErrorBoundary>
  );
}

import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Copy,
  Eye,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  CURATED_COVER_GALLERY,
  OWNER_EMAIL,
  SITE_SETTINGS_LIMITS,
  type Article,
  type ArticleCategory,
  type ArticleStatus,
  type SiteSettings,
} from '../types/blog';
import { CoverImage } from './CoverImage';

interface AdminStudioViewProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  articles: Article[];
  siteSettings: SiteSettings;
  isLoading: boolean;
  actionBusyId: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateNew: () => void;
  onEditArticle: (articleId: string) => void;
  onPreviewArticle: (articleId: string) => void;
  onToggleStatus: (article: Article) => Promise<void>;
  onToggleFeatured: (article: Article) => Promise<void>;
  onDuplicateArticle: (article: Article) => Promise<void>;
  onDeleteArticle: (articleId: string) => Promise<void>;
  onSeedStarters: () => Promise<void>;
  onSaveSiteSettings: (next: SiteSettings) => Promise<void>;
}

export function AdminStudioView({
  user,
  authReady,
  isAdmin,
  articles,
  siteSettings,
  isLoading,
  actionBusyId,
  onSignIn,
  onSignOut,
  onCreateNew,
  onEditArticle,
  onPreviewArticle,
  onToggleStatus,
  onToggleFeatured,
  onDuplicateArticle,
  onDeleteArticle,
  onSeedStarters,
  onSaveSiteSettings,
}: AdminStudioViewProps) {
  const [studioTab, setStudioTab] = useState<'articles' | 'profile'>('articles');
  const [statusFilter, setStatusFilter] = useState<'all' | ArticleStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArticleCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Profile / Site Settings Draft State
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  const stats = useMemo(() => {
    const publishedCount = articles.filter((a) => a.status === 'published').length;
    const draftCount = articles.filter((a) => a.status === 'draft').length;
    const featuredCount = articles.filter((a) => a.isFeatured).length;
    const totalChars = articles.reduce(
      (sum, a) => sum + a.content.replace(/\s+/g, '').length,
      0,
    );
    return { publishedCount, draftCount, featuredCount, totalChars };
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      if (statusFilter !== 'all' && article.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && article.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.slug.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q)
      );
    });
  }, [articles, statusFilter, categoryFilter, searchQuery]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Googleログインに失敗しました。ポップアップが許可されているかご確認ください。',
      );
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedStarters();
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSiteSettings(draftSettings);
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-sm text-stone-500 dark:text-stone-400">
          認証状態を確認しています...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-[600px] mx-auto px-4 sm:px-6 py-20">
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-8 sm:p-10">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            記事管理・執筆スタジオ
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold mt-2 text-[#161614] dark:text-[#F2F0EB]">
            管理者としてログイン
          </h1>
          <p className="mt-3 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            記事の新規作成、Markdown編集、下書き・公開の切り替え、サイドバープロフィールの編集を行うには管理者アカウント（Google）でサインインしてください。
          </p>

          {authError && (
            <div className="mt-5 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLogin}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Googleでログイン</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              公開ブログを見る
            </a>
          </div>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-[640px] mx-auto px-4 sm:px-6 py-20">
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-8 sm:p-10">
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
            アクセス権限の確認
          </p>
          <h1 className="font-editorial text-2xl font-semibold mt-2 text-[#161614] dark:text-[#F2F0EB]">
            編集権限がありません
          </h1>
          <p className="mt-3 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            現在ログイン中のアカウント（<span className="font-mono-tabular">{user.email}</span>）には記事の管理権限が付与されていません。管理者アカウント（<span className="font-mono-tabular">{OWNER_EMAIL}</span>）でログインし直してください。
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>ログアウトしてアカウント切替</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              公開ブログを読む
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 pb-24">
      {/* Studio Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200/80 dark:border-stone-800/80">
        <div>
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            ログイン中: {user.email}
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
            記事管理スタジオ
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>新規記事を作成</span>
          </button>

          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] hover:border-stone-300 dark:hover:border-stone-700 transition-colors whitespace-nowrap shrink-0"
          >
            公開ブログを表示
          </a>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="ログアウト"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ログアウト</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <section
        aria-label="記事統計"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-6 border-b border-stone-200/80 dark:border-stone-800/80"
      >
        <div className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">公開中の記事</p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
            {stats.publishedCount}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">下書き</p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
            {stats.draftCount}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">ピックアップ記事</p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
            {stats.featuredCount}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">総執筆文字数</p>
          <p className="font-mono-tabular text-2xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
            {stats.totalChars.toLocaleString()}
          </p>
        </div>
      </section>

      {/* Studio Mode Switcher: Articles vs Blog Profile */}
      <div className="pt-5 flex items-center gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-stone-200/60 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
          <button
            type="button"
            onClick={() => setStudioTab('articles')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              studioTab === 'articles'
                ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
            }`}
          >
            記事一覧と管理 ({articles.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftSettings(siteSettings);
              setStudioTab('profile');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              studioTab === 'profile'
                ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>ブログ設定・プロフィール</span>
          </button>
        </div>
      </div>

      {/* TAB 2: Site & Sidebar Profile Settings */}
      {studioTab === 'profile' && (
        <section className="mt-6 max-w-2xl rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6 sm:p-8">
          <h2 className="font-editorial text-xl font-semibold text-[#161614] dark:text-[#F2F0EB]">
            ブログ情報・サイドバープロフィール設定
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            トップページや記事サイドバーに表示されるブログタイトル・運営者紹介を編集できます。
          </p>

          <form onSubmit={handleSaveSettings} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="setting-site-name"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  ブログ名（ヘッダーロゴ）
                </label>
                <input
                  id="setting-site-name"
                  type="text"
                  required
                  value={draftSettings.siteName}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      siteName: e.target.value.slice(0, SITE_SETTINGS_LIMITS.siteNameMax),
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                />
              </div>
              <div>
                <label
                  htmlFor="setting-author-name"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  運営者名
                </label>
                <input
                  id="setting-author-name"
                  type="text"
                  required
                  value={draftSettings.authorName}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      authorName: e.target.value.slice(0, SITE_SETTINGS_LIMITS.authorNameMax),
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="setting-subtitle"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
              >
                ブログのキャッチコピー（トップ見出し）
              </label>
              <input
                id="setting-subtitle"
                type="text"
                required
                value={draftSettings.siteSubtitle}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    siteSubtitle: e.target.value.slice(0, SITE_SETTINGS_LIMITS.siteSubtitleMax),
                  })
                }
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
              />
            </div>

            <div>
              <label
                htmlFor="setting-author-role"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
              >
                肩書き・専門領域
              </label>
              <input
                id="setting-author-role"
                type="text"
                required
                value={draftSettings.authorRole}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    authorRole: e.target.value.slice(0, SITE_SETTINGS_LIMITS.authorRoleMax),
                  })
                }
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
              />
            </div>

            <div>
              <label
                htmlFor="setting-author-bio"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
              >
                自己紹介文（サイドバー表示）
              </label>
              <textarea
                id="setting-author-bio"
                rows={3}
                required
                value={draftSettings.authorBio}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    authorBio: e.target.value.slice(0, SITE_SETTINGS_LIMITS.authorBioMax),
                  })
                }
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-2">
                プロフィールカード背景画像
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-3">
                {CURATED_COVER_GALLERY.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraftSettings({
                        ...draftSettings,
                        profileCoverImage: preset.src,
                      })
                    }
                    className={`aspect-[4/3] rounded-md overflow-hidden border-2 cursor-pointer ${
                      draftSettings.profileCoverImage === preset.src
                        ? 'border-[#1E40AF]'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={preset.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={draftSettings.profileCoverImage}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    profileCoverImage: e.target.value.slice(
                      0,
                      SITE_SETTINGS_LIMITS.profileCoverImageMax,
                    ),
                  })
                }
                placeholder="画像パスまたはURL"
                className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
              />
            </div>

            <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3">
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                SNSリンク設定（空欄にすると非表示になります）
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="setting-social-x"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    X (Twitter) URL
                  </label>
                  <input
                    id="setting-social-x"
                    type="url"
                    value={draftSettings.socialX}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        socialX: e.target.value.slice(0, SITE_SETTINGS_LIMITS.socialUrlMax),
                      })
                    }
                    placeholder="https://x.com/yourname"
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setting-social-instagram"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    Instagram URL
                  </label>
                  <input
                    id="setting-social-instagram"
                    type="url"
                    value={draftSettings.socialInstagram}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        socialInstagram: e.target.value.slice(0, SITE_SETTINGS_LIMITS.socialUrlMax),
                      })
                    }
                    placeholder="https://www.instagram.com/yourname"
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setting-social-tiktok"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    TikTok URL
                  </label>
                  <input
                    id="setting-social-tiktok"
                    type="url"
                    value={draftSettings.socialTiktok}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        socialTiktok: e.target.value.slice(0, SITE_SETTINGS_LIMITS.socialUrlMax),
                      })
                    }
                    placeholder="https://www.tiktok.com/@yourname"
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setting-social-youtube"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    YouTube URL
                  </label>
                  <input
                    id="setting-social-youtube"
                    type="url"
                    value={draftSettings.socialYoutube}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        socialYoutube: e.target.value.slice(0, SITE_SETTINGS_LIMITS.socialUrlMax),
                      })
                    }
                    placeholder="https://www.youtube.com/@yourname"
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? '保存中...' : '設定を保存する'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 1: Article Management */}
      {studioTab === 'articles' && (
        <>
          {/* Starter Seed Callout when Firestore is Empty */}
          {!isLoading && articles.length === 0 && (
            <section className="my-8 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-8 text-center">
              <h2 className="font-editorial text-xl font-semibold text-[#161614] dark:text-[#F2F0EB]">
                まだデータベースに記事がありません
              </h2>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 max-w-xl mx-auto leading-relaxed">
                新しい記事を一から書くか、Apple製品・ガジェット・AI活用の初期サンプル記事6本をデータベースに登録してすぐに編集を試すことができます。
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{seeding ? '登録中...' : '初期サンプル記事6本を取り込む'}</span>
                </button>
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>新規記事を書く</span>
                </button>
              </div>
            </section>
          )}

          {/* Management Filters */}
          {articles.length > 0 && (
            <section className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-200/60 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
                  {(
                    [
                      { label: 'すべて', value: 'all' },
                      { label: '公開中', value: 'published' },
                      { label: '下書き', value: 'draft' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === tab.value
                          ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                          : 'text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as 'all' | ArticleCategory)
                  }
                  aria-label="カテゴリーで絞り込み"
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                >
                  <option value="all">すべてのカテゴリー</option>
                  {ARTICLE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="タイトル・スラッグで検索..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                />
              </div>
            </section>
          )}

          {/* Article Rows */}
          {isLoading ? (
            <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
              記事一覧を読み込んでいます...
            </div>
          ) : (
            articles.length > 0 && (
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] divide-y divide-stone-200/80 dark:divide-stone-800/80 overflow-hidden">
                {filteredArticles.length === 0 ? (
                  <div className="p-10 text-center text-sm text-stone-500 dark:text-stone-400">
                    条件に一致する記事がありません。
                  </div>
                ) : (
                  filteredArticles.map((article) => {
                    const isBusy = actionBusyId === article.id;
                    return (
                      <div
                        key={article.id}
                        className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-stone-50/70 dark:hover:bg-stone-900/40 transition-colors"
                      >
                        <div className="flex items-start gap-4 min-w-0 flex-1">
                          <div className="w-24 h-16 rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800/80 shrink-0 hidden sm:block">
                            <CoverImage
                              src={article.coverImage}
                              alt={article.title}
                              category={article.category}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                              <span
                                className={`font-semibold ${
                                  article.status === 'published'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {article.status === 'published' ? '公開中' : '下書き'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{article.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">{article.publishedAt}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                約{article.readingMinutes}分
                              </span>
                              {article.isFeatured && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                                    ピックアップ
                                  </span>
                                </>
                              )}
                            </div>

                            <h2 className="font-editorial text-base sm:text-lg font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB] truncate">
                              {article.title}
                            </h2>
                            <p className="text-xs font-mono-tabular text-stone-400 dark:text-stone-500 mt-0.5 truncate">
                              /{article.slug}
                            </p>
                          </div>
                        </div>

                        {/* Quick Management Controls */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onToggleStatus(article)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {article.status === 'published' ? '下書きに戻す' : '公開する'}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onToggleFeatured(article)}
                            title={
                              article.isFeatured
                                ? 'ピックアップを解除'
                                : 'ピックアップに設定'
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                              article.isFeatured
                                ? 'border-[#1E40AF]/40 bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#93C5FD]'
                                : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                            }`}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                article.isFeatured ? 'fill-current' : ''
                              }`}
                            />
                            <span>注目</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onPreviewArticle(article.id)}
                            aria-label="記事をプレビュー"
                            className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditArticle(article.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>編集</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onDuplicateArticle(article)}
                            aria-label="記事を複製"
                            title="複製して新しい下書きを作成"
                            className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(article)}
                            aria-label="記事を削除"
                            className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )
          )}
        </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6">
            <h2
              id="delete-modal-title"
              className="font-editorial text-xl font-semibold text-[#161614] dark:text-[#F2F0EB]"
            >
              記事を削除しますか？
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              「{deleteTarget.title}」を完全に削除します。この操作は取り消せません。
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  await onDeleteArticle(id);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                削除を実行
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

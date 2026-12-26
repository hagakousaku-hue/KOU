import { useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Heart,
  LogIn,
  LogOut,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { resolveStaticAssetUrl, uploadArticleMedia } from '../lib/media';
import {
  buildYouTubeThumbnailUrl,
  extractYouTubeVideoId,
} from '../lib/youtube';
import {
  ARTICLE_CATEGORIES,
  CURATED_COVER_GALLERY,
  DEFAULT_FAQ_ITEMS,
  DEFAULT_SITE_SETTINGS,
  OWNER_EMAIL,
  SITE_SETTINGS_LIMITS,
  type Article,
  type ArticleCategory,
  type ArticleStatus,
  type ArticleStock,
  type ArticleStockFormInput,
  type ArticleStockStatus,
  type NotificationFormInput,
  type NotificationItem,
  type SiteSettings,
} from '../types/blog';
import { AdminArticleStocksManager } from './AdminArticleStocksManager';
import { AdminNotificationsManager } from './AdminNotificationsManager';
import { BrandLogoLoader } from './BrandLogoLoader';
import { CoverImage } from './CoverImage';
import { GeminiStudioPanel } from './GeminiStudioPanel';
import { resolveFaqScrimClass } from './HomeFaqAccordion';
import { ProfileAvatar } from './ProfileAvatar';
import { DEFAULT_SITE_LOGO_SRC, SiteLogoImage } from './SiteLogoImage';

export type AdminStudioTab =
  | 'articles'
  | 'stocks'
  | 'notifications'
  | 'assistant'
  | 'profile';

interface AdminStudioViewProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  articles: Article[];
  stocks: ArticleStock[];
  notifications: NotificationItem[];
  likeCounts?: Record<string, number>;
  siteSettings: SiteSettings;
  isLoading: boolean;
  actionBusyId: string | null;
  activeTab?: AdminStudioTab;
  onChangeTab?: (tab: AdminStudioTab) => void;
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
  onSaveStock: (
    input: ArticleStockFormInput,
    existingId?: string,
  ) => Promise<void>;
  onUpdateStockStatus: (
    id: string,
    status: ArticleStockStatus,
  ) => Promise<void>;
  onDeleteStock: (id: string) => Promise<void>;
  onPromoteStockToDraft: (stock: ArticleStock) => void;
  onSaveNotification: (
    input: NotificationFormInput,
    existingId?: string,
  ) => Promise<void>;
  onToggleNotificationActive: (item: NotificationItem) => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
  onSaveSiteSettings: (next: SiteSettings) => Promise<void>;
  onToggleSitePaused: (nextPaused: boolean) => Promise<void>;
  onOpenGeneratedDraft: (draft: Partial<import('../types/blog').ArticleFormInput>) => void;
}

const FALLBACK_STUDIO_URL =
  'https://ais-pre-roqirk2ivauhta4uzerwra-858321156546.asia-east1.run.app/admin/';

const PROFILE_LOGO_PRESETS = [
  {
    id: 'kou-monogram',
    label: 'K アイコン',
    src: '/favicon-192x192.png',
  },
  {
    id: 'kou-wordmark',
    label: 'KOU Gadget ロゴ',
    src: '/assets/aistudio/______________5___1__f4990815.png',
  },
] as const;

export function AdminStudioView({
  user,
  authReady,
  isAdmin,
  articles,
  stocks,
  notifications,
  likeCounts = {},
  siteSettings,
  isLoading,
  actionBusyId,
  activeTab,
  onChangeTab,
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
  onSaveStock,
  onUpdateStockStatus,
  onDeleteStock,
  onPromoteStockToDraft,
  onSaveNotification,
  onToggleNotificationActive,
  onDeleteNotification,
  onSaveSiteSettings,
  onToggleSitePaused,
  onOpenGeneratedDraft,
}: AdminStudioViewProps) {
  const [internalTab, setInternalTab] = useState<AdminStudioTab>('articles');
  const studioTab = activeTab ?? internalTab;
  const setStudioTab = (next: AdminStudioTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  const [statusFilter, setStatusFilter] = useState<'all' | ArticleStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArticleCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [copiedEmbedUrl, setCopiedEmbedUrl] = useState(false);

  // Profile / Site Settings Draft State
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingPause, setTogglingPause] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingHeaderLogo, setUploadingHeaderLogo] = useState(false);
  const [headerLogoUploadError, setHeaderLogoUploadError] = useState<string | null>(null);
  const headerLogoFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingProfileCover, setUploadingProfileCover] = useState(false);
  const [profileCoverUploadError, setProfileCoverUploadError] = useState<string | null>(null);
  const profileCoverFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingFaqBg, setUploadingFaqBg] = useState(false);
  const [faqBgUploadError, setFaqBgUploadError] = useState<string | null>(null);
  const faqBgFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadProfileAvatar = async (file: File) => {
    if (!user?.uid) {
      setAvatarUploadError('画像をアップロードするには管理者ログインが必要です。');
      return;
    }
    setAvatarUploadError(null);
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        `${draftSettings.authorName || 'KOU'} プロフィールロゴ`,
        user.uid,
      );
      setDraftSettings((prev) => ({
        ...prev,
        profileAvatarImage: uploaded.refUrl,
      }));
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error
          ? err.message
          : 'ロゴ画像のアップロードに失敗しました。管理者にお問い合わせください。',
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUploadHeaderLogo = async (file: File) => {
    if (!user?.uid) {
      setHeaderLogoUploadError('画像をアップロードするには管理者ログインが必要です。');
      return;
    }
    setHeaderLogoUploadError(null);
    setUploadingHeaderLogo(true);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        `${draftSettings.siteName || 'KOU Gadget'} ヘッダーロゴ`,
        user.uid,
      );
      setDraftSettings((prev) => ({
        ...prev,
        headerLogoImage: uploaded.refUrl,
      }));
    } catch (err) {
      setHeaderLogoUploadError(
        err instanceof Error
          ? err.message
          : 'ヘッダーロゴ画像のアップロードに失敗しました。管理者にお問い合わせください。',
      );
    } finally {
      setUploadingHeaderLogo(false);
    }
  };

  const handleUploadProfileCover = async (file: File) => {
    if (!user?.uid) {
      setProfileCoverUploadError('画像をアップロードするには管理者ログインが必要です。');
      return;
    }
    setProfileCoverUploadError(null);
    setUploadingProfileCover(true);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        `${draftSettings.authorName || 'KOU'} プロフィール背景画像`,
        user.uid,
      );
      setDraftSettings((prev) => ({
        ...prev,
        profileCoverImage: uploaded.refUrl,
      }));
    } catch (err) {
      setProfileCoverUploadError(
        err instanceof Error
          ? err.message
          : '背景画像のアップロードに失敗しました。管理者にお問い合わせください。',
      );
    } finally {
      setUploadingProfileCover(false);
    }
  };

  const handleUploadFaqBackground = async (file: File) => {
    if (!user?.uid) {
      setFaqBgUploadError('画像をアップロードするには管理者ログインが必要です。');
      return;
    }
    setFaqBgUploadError(null);
    setUploadingFaqBg(true);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        `${draftSettings.siteName || 'KOU Gadget'} Q&A背景画像`,
        user.uid,
      );
      setDraftSettings((prev) => ({
        ...prev,
        faqBackgroundImage: uploaded.refUrl,
      }));
    } catch (err) {
      setFaqBgUploadError(
        err instanceof Error
          ? err.message
          : 'Q&A背景画像のアップロードに失敗しました。管理者にお問い合わせください。',
      );
    } finally {
      setUploadingFaqBg(false);
    }
  };

  const isInIframe = useMemo(() => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const studioUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/admin/`;
    }
    return FALLBACK_STUDIO_URL;
  }, []);

  const handleCopyEmbedUrl = async () => {
    try {
      await navigator.clipboard.writeText(studioUrl);
      setCopiedEmbedUrl(true);
      setTimeout(() => setCopiedEmbedUrl(false), 2500);
    } catch {
      setCopiedEmbedUrl(false);
    }
  };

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

  const handleTogglePause = async () => {
    setTogglingPause(true);
    const nextPaused = !siteSettings.sitePaused;
    try {
      await onToggleSitePaused(nextPaused);
      setDraftSettings((prev) => ({ ...prev, sitePaused: nextPaused }));
    } finally {
      setTogglingPause(false);
    }
  };

  if (!authReady) {
    return (
      <BrandLogoLoader
        variant="fullscreen"
        logoSrc={siteSettings.headerLogoImage}
        label="認証状態を確認しています"
      />
    );
  }

  if (!user) {
    const standaloneAdminUrl =
      typeof window !== 'undefined' ? window.location.href : studioUrl;

    return (
      <main className="max-w-[600px] mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-7 sm:p-10">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            記事管理・執筆スタジオ
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold mt-2 text-[#161614] dark:text-[#F2F0EB]">
            管理者としてログイン
          </h1>
          <p className="mt-3 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            記事の新規作成、Markdown編集、下書き・公開の切り替え、サイドバープロフィールの編集を行うには管理者アカウント（Google）でサインインしてください。
          </p>

          {(isInIframe || authError) && (
            <div className="mt-5 p-3.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/60 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Googleサイト等の埋め込み枠内ではブラウザのセキュリティ制限によりログインポップアップが開けない場合があります。ログインできない場合は「別タブで開いてログイン」をお試しください。
            </div>
          )}

          {authError && (
            <div className="mt-3 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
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
            {(isInIframe || authError) && (
              <a
                href={standaloneAdminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                <span>別タブで開いてログイン</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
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

          <button
            type="button"
            disabled={togglingPause}
            onClick={handleTogglePause}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
              siteSettings.sitePaused
                ? 'border-amber-500/60 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/50 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-950/80'
                : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] text-stone-700 dark:text-stone-200 hover:border-amber-500/60 hover:text-amber-700 dark:hover:text-amber-300'
            }`}
          >
            {siteSettings.sitePaused ? (
              <>
                <PlayCircle className="w-3.5 h-3.5" />
                <span>{togglingPause ? '切替中...' : 'サイト公開を再開'}</span>
              </>
            ) : (
              <>
                <PauseCircle className="w-3.5 h-3.5" />
                <span>{togglingPause ? '切替中...' : 'サイト一時停止'}</span>
              </>
            )}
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

      {siteSettings.sitePaused && (
        <div className="mt-5 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <PauseCircle className="w-4 h-4 shrink-0" />
            <span>
              現在サイトは<span className="font-bold">一時停止（メンテナンス画面を表示）</span>しています。一般訪問者にはメンテナンス案内画像が表示されます。
            </span>
          </div>
          <button
            type="button"
            disabled={togglingPause}
            onClick={handleTogglePause}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlayCircle className="w-3.5 h-3.5" />
            <span>公開を再開する</span>
          </button>
        </div>
      )}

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

      {/* Studio Mode Switcher: Articles vs Stocks vs Notifications vs Assistant vs Profile */}
      <div className="pt-5 flex items-center gap-2 overflow-x-auto">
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
            onClick={() => setStudioTab('stocks')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              studioTab === 'stocks'
                ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
            <span>記事ストック ({stocks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('notifications')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              studioTab === 'notifications'
                ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
            <span>お知らせ通知 ({notifications.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('assistant')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              studioTab === 'assistant'
                ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
            <span>Gemini アシスタント</span>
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

      {/* TAB: Article Stocks Manager */}
      {studioTab === 'stocks' && (
        <AdminArticleStocksManager
          stocks={stocks}
          isLoading={isLoading}
          actionBusyId={actionBusyId}
          onSaveStock={onSaveStock}
          onUpdateStockStatus={onUpdateStockStatus}
          onDeleteStock={onDeleteStock}
          onPromoteToDraft={onPromoteStockToDraft}
        />
      )}

      {/* TAB: Notifications Manager */}
      {studioTab === 'notifications' && (
        <AdminNotificationsManager
          notifications={notifications}
          articles={articles}
          isLoading={isLoading}
          actionBusyId={actionBusyId}
          onSaveNotification={onSaveNotification}
          onToggleActive={onToggleNotificationActive}
          onDeleteNotification={onDeleteNotification}
        />
      )}

      {/* TAB 3: Gemini Editorial & Management Assistant */}
      {studioTab === 'assistant' && (
        <GeminiStudioPanel
          articles={articles}
          siteSettings={siteSettings}
          actionBusyId={actionBusyId}
          onEditArticle={onEditArticle}
          onToggleStatus={onToggleStatus}
          onToggleFeatured={onToggleFeatured}
          onApplyAnnouncement={async (announcementText) => {
            const updated = { ...siteSettings, announcementText };
            setDraftSettings(updated);
            await onSaveSiteSettings(updated);
          }}
          onOpenGeneratedDraft={onOpenGeneratedDraft}
        />
      )}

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
            <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 p-4 flex items-start justify-between gap-4">
              <div>
                <label
                  htmlFor="setting-site-paused"
                  className="block text-xs font-semibold text-stone-800 dark:text-stone-200 cursor-pointer"
                >
                  サイト一時停止（メンテナンス表示）
                </label>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                  有効にすると公開ブログ全体にメンテナンス画像が表示され、「こちら」からお問い合わせフォームへ案内されます。
                </p>
              </div>
              <input
                id="setting-site-paused"
                type="checkbox"
                checked={draftSettings.sitePaused}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    sitePaused: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#1E40AF] focus:ring-[#1E40AF] cursor-pointer shrink-0"
              />
            </div>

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

            <div className="space-y-3">
              <div>
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  ヘッダーロゴ（左上の画像）
                </span>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                  ヘッダー左上・検索画面・フッターに表示されるブランドロゴを変更できます。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="h-14 min-w-[140px] max-w-[220px] px-4 rounded-lg border border-stone-200 dark:border-stone-700 bg-white flex items-center justify-center overflow-hidden shrink-0">
                  <SiteLogoImage
                    src={draftSettings.headerLogoImage}
                    alt={draftSettings.siteName || 'KOU Gadget'}
                    className="h-10 w-auto max-w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={headerLogoFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        void handleUploadHeaderLogo(file);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingHeaderLogo}
                    onClick={() => headerLogoFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingHeaderLogo ? 'アップロード中...' : '画像をアップロード'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderLogoUploadError(null);
                      setDraftSettings({
                        ...draftSettings,
                        headerLogoImage: '',
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      !draftSettings.headerLogoImage.trim()
                        ? 'border-[#1E40AF] bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#93C5FD]'
                        : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <img
                      src={DEFAULT_SITE_LOGO_SRC}
                      alt=""
                      className="w-4 h-4 rounded-sm bg-white object-contain"
                    />
                    <span>デフォルトロゴ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderLogoUploadError(null);
                      setDraftSettings({
                        ...draftSettings,
                        headerLogoImage: '/favicon-192x192.png',
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      draftSettings.headerLogoImage === '/favicon-192x192.png'
                        ? 'border-[#1E40AF] bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#93C5FD]'
                        : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <img
                      src="/favicon-192x192.png"
                      alt=""
                      className="w-4 h-4 rounded-sm bg-white object-cover"
                    />
                    <span>K アイコン</span>
                  </button>
                  {draftSettings.headerLogoImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setHeaderLogoUploadError(null);
                        setDraftSettings({
                          ...draftSettings,
                          headerLogoImage: '',
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>デフォルトに戻す</span>
                    </button>
                  )}
                </div>
              </div>
              {headerLogoUploadError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {headerLogoUploadError}
                </p>
              )}
              <input
                type="text"
                value={draftSettings.headerLogoImage}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    headerLogoImage: e.target.value.slice(
                      0,
                      SITE_SETTINGS_LIMITS.headerLogoImageMax,
                    ),
                  })
                }
                placeholder="空欄でデフォルトロゴ表示（画像URL / パス / media://... も指定可能）"
                className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
              />
            </div>

            <div className="space-y-3">
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                プロフィールロゴ（丸いアイコン画像）
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <ProfileAvatar
                  src={draftSettings.profileAvatarImage}
                  authorName={draftSettings.authorName}
                  sizeClass="w-16 h-16"
                  textSizeClass="text-2xl"
                  className="border-stone-200 dark:border-stone-700"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        void handleUploadProfileAvatar(file);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingAvatar ? 'アップロード中...' : '画像をアップロード'}
                    </span>
                  </button>
                  {PROFILE_LOGO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setAvatarUploadError(null);
                        setDraftSettings({
                          ...draftSettings,
                          profileAvatarImage: preset.src,
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        draftSettings.profileAvatarImage === preset.src
                          ? 'border-[#1E40AF] bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#93C5FD]'
                          : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      <img
                        src={preset.src}
                        alt=""
                        className={`w-4 h-4 rounded-sm bg-white ${
                          preset.id === 'kou-wordmark' ? 'object-contain' : 'object-cover'
                        }`}
                      />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                  {draftSettings.profileAvatarImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarUploadError(null);
                        setDraftSettings({
                          ...draftSettings,
                          profileAvatarImage: '',
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>頭文字に戻す</span>
                    </button>
                  )}
                </div>
              </div>
              {avatarUploadError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {avatarUploadError}
                </p>
              )}
              <input
                type="text"
                value={draftSettings.profileAvatarImage}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    profileAvatarImage: e.target.value.slice(
                      0,
                      SITE_SETTINGS_LIMITS.profileAvatarImageMax,
                    ),
                  })
                }
                placeholder="空欄で頭文字表示（画像URL / パス / media://... も指定可能）"
                className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
              />
            </div>

            <div className="space-y-3">
              <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                プロフィールカード背景画像
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-44 h-24 rounded-lg overflow-hidden border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 relative shrink-0">
                  <CoverImage
                    src={draftSettings.profileCoverImage}
                    alt="プロフィール背景プレビュー"
                    category="その他"
                    fit="cover"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={profileCoverFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        void handleUploadProfileCover(file);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingProfileCover}
                    onClick={() => profileCoverFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingProfileCover ? 'アップロード中...' : '画像をアップロード'}
                    </span>
                  </button>
                  {draftSettings.profileCoverImage !==
                    DEFAULT_SITE_SETTINGS.profileCoverImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileCoverUploadError(null);
                        setDraftSettings({
                          ...draftSettings,
                          profileCoverImage:
                            DEFAULT_SITE_SETTINGS.profileCoverImage,
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>デフォルトに戻す</span>
                    </button>
                  )}
                </div>
              </div>
              {profileCoverUploadError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {profileCoverUploadError}
                </p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {CURATED_COVER_GALLERY.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setProfileCoverUploadError(null);
                      setDraftSettings({
                        ...draftSettings,
                        profileCoverImage: preset.src,
                      });
                    }}
                    className={`aspect-video rounded-md overflow-hidden bg-stone-100 dark:bg-stone-900 border-2 cursor-pointer ${
                      draftSettings.profileCoverImage === preset.src
                        ? 'border-[#1E40AF]'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={resolveStaticAssetUrl(preset.src)}
                      alt={preset.label}
                      className="w-full h-full object-contain"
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
                placeholder="画像パス・URL・media://... を指定可能"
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

            <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3">
              <div>
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  サイト上部のお知らせバー（空欄にすると非表示になります）
                </span>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                  ヘッダー直下に「＼ お知らせ内容 ／」の帯を表示します。セール情報や新着案内などに使えます。
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="setting-announcement-text"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    お知らせテキスト（最大120文字）
                  </label>
                  <input
                    id="setting-announcement-text"
                    type="text"
                    value={draftSettings.announcementText}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        announcementText: e.target.value.slice(
                          0,
                          SITE_SETTINGS_LIMITS.announcementTextMax,
                        ),
                      })
                    }
                    placeholder="例：Amazonブラックフライデー開催中！"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="setting-announcement-url"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    リンク先URL（任意・クリックで移動）
                  </label>
                  <input
                    id="setting-announcement-url"
                    type="text"
                    value={draftSettings.announcementUrl}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        announcementUrl: e.target.value.slice(
                          0,
                          SITE_SETTINGS_LIMITS.announcementUrlMax,
                        ),
                      })
                    }
                    placeholder="https://... または /?post=記事ID"
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
              </div>

              {draftSettings.announcementText.trim() && (
                <div className="rounded-md overflow-hidden border border-stone-200 dark:border-stone-800">
                  <div className="w-full bg-[#55575B] dark:bg-[#272725] text-white text-center text-xs font-medium py-1.5 px-3">
                    {draftSettings.announcementText.trim().startsWith('＼') ||
                    draftSettings.announcementText.trim().endsWith('／')
                      ? draftSettings.announcementText.trim()
                      : `＼ ${draftSettings.announcementText.trim()} ／`}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    トップページYouTube動画（最大6本・登録時のみ表示）
                  </span>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                    ブログの雰囲気に合わせて、シンプルな16:9動画セクションとしてトップページ下部に表示します。
                  </p>
                </div>
                <button
                  type="button"
                  disabled={
                    draftSettings.youtubeVideos.length >=
                    SITE_SETTINGS_LIMITS.youtubeVideosMaxCount
                  }
                  onClick={() =>
                    setDraftSettings({
                      ...draftSettings,
                      youtubeVideos: [
                        ...draftSettings.youtubeVideos,
                        { title: '', url: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>動画を追加</span>
                </button>
              </div>

              {draftSettings.youtubeVideos.length === 0 ? (
                <p className="text-[11px] text-stone-400 dark:text-stone-500">
                  現在登録されている動画はありません（記事本文内にはエディターの「YouTube」ボタンからいつでも挿入できます）。
                </p>
              ) : (
                <div className="space-y-2.5">
                  {draftSettings.youtubeVideos.map((video, idx) => {
                    const thumbId = extractYouTubeVideoId(video.url);
                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/50 dark:bg-stone-900/40 flex flex-col sm:flex-row sm:items-center gap-3"
                      >
                        <div className="w-24 aspect-video rounded overflow-hidden bg-stone-200/70 dark:bg-stone-800 shrink-0 hidden sm:block">
                          {thumbId ? (
                            <img
                              src={buildYouTubeThumbnailUrl(thumbId, 'hqdefault')}
                              alt={video.title || 'YouTubeサムネイル'}
                              className="w-full h-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="url"
                            value={video.url}
                            onChange={(e) => {
                              const next = draftSettings.youtubeVideos.map(
                                (item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        url: e.target.value.slice(
                                          0,
                                          SITE_SETTINGS_LIMITS.youtubeVideoUrlMax,
                                        ),
                                      }
                                    : item,
                              );
                              setDraftSettings({
                                ...draftSettings,
                                youtubeVideos: next,
                              });
                            }}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                          />
                          <input
                            type="text"
                            value={video.title}
                            onChange={(e) => {
                              const next = draftSettings.youtubeVideos.map(
                                (item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        title: e.target.value.slice(
                                          0,
                                          SITE_SETTINGS_LIMITS.youtubeVideoTitleMax,
                                        ),
                                      }
                                    : item,
                              );
                              setDraftSettings({
                                ...draftSettings,
                                youtubeVideos: next,
                              });
                            }}
                            placeholder="動画タイトル（任意）"
                            className="px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSettings({
                              ...draftSettings,
                              youtubeVideos: draftSettings.youtubeVideos.filter(
                                (_, i) => i !== idx,
                              ),
                            })
                          }
                          aria-label="動画を削除"
                          className="p-1.5 text-stone-400 hover:text-red-600 self-end sm:self-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-stone-200/70 dark:border-stone-800/70 bg-stone-50/40 dark:bg-stone-900/30 px-3.5 py-3">
                <div>
                  <label
                    htmlFor="setting-youtube-slider-interval"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    複数動画の自動スライド秒数
                  </label>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    動画が2本以上のときスライダーで表示します（0秒で自動切替オフ / 1〜60秒で自動切替）。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center gap-1.5">
                    <input
                      id="setting-youtube-slider-interval"
                      type="number"
                      min={SITE_SETTINGS_LIMITS.youtubeSliderIntervalMinSec}
                      max={SITE_SETTINGS_LIMITS.youtubeSliderIntervalMaxSec}
                      value={draftSettings.youtubeSliderIntervalSec}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const clamped = Number.isFinite(raw)
                          ? Math.min(
                              SITE_SETTINGS_LIMITS.youtubeSliderIntervalMaxSec,
                              Math.max(
                                SITE_SETTINGS_LIMITS.youtubeSliderIntervalMinSec,
                                Math.round(raw),
                              ),
                            )
                          : 0;
                        setDraftSettings({
                          ...draftSettings,
                          youtubeSliderIntervalSec: clamped,
                        });
                      }}
                      className="w-16 px-2.5 py-1.5 text-xs font-mono-tabular text-right rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                    />
                    <span className="text-xs text-stone-600 dark:text-stone-300">
                      秒
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {[
                      { label: 'OFF', sec: 0 },
                      { label: '3秒', sec: 3 },
                      { label: '5秒', sec: 5 },
                      { label: '8秒', sec: 8 },
                      { label: '12秒', sec: 12 },
                    ].map((preset) => {
                      const active =
                        draftSettings.youtubeSliderIntervalSec === preset.sec;
                      return (
                        <button
                          key={preset.sec}
                          type="button"
                          onClick={() =>
                            setDraftSettings({
                              ...draftSettings,
                              youtubeSliderIntervalSec: preset.sec,
                            })
                          }
                          className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#1E40AF] bg-[#1E40AF] text-white dark:border-[#93C5FD] dark:bg-[#93C5FD] dark:text-[#111110]'
                              : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:border-stone-400'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    トップページ Q&amp;A（よくある質問・最大{SITE_SETTINGS_LIMITS.faqItemsMaxCount}件）
                  </span>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                    ホーム下部にアコーディオン形式で表示されます（質問か回答が空欄の行は保存時にスキップされます。全件削除すると非表示になります）。
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono-tabular text-stone-400 dark:text-stone-500">
                    {draftSettings.faqItems.length} / {SITE_SETTINGS_LIMITS.faqItemsMaxCount}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSettings({
                        ...draftSettings,
                        faqItems: DEFAULT_FAQ_ITEMS.map((item) => ({ ...item })),
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>初期値に戻す</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      draftSettings.faqItems.length >=
                      SITE_SETTINGS_LIMITS.faqItemsMaxCount
                    }
                    onClick={() =>
                      setDraftSettings({
                        ...draftSettings,
                        faqItems: [
                          ...draftSettings.faqItems,
                          { question: '', answer: '', hasContactLink: false },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>質問を追加</span>
                  </button>
                </div>
              </div>

              {draftSettings.faqItems.length === 0 ? (
                <p className="text-[11px] text-stone-400 dark:text-stone-500">
                  現在Q&amp;Aは登録されていません（保存するとホーム画面のQ&amp;Aセクションは非表示になります）。
                </p>
              ) : (
                <div className="space-y-2.5">
                  {draftSettings.faqItems.map((faq, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/50 dark:bg-stone-900/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#1E40AF] dark:text-[#93C5FD] font-mono-tabular">
                          Q{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...draftSettings.faqItems];
                              const temp = next[idx - 1];
                              next[idx - 1] = next[idx];
                              next[idx] = temp;
                              setDraftSettings({
                                ...draftSettings,
                                faqItems: next,
                              });
                            }}
                            aria-label={`Q${idx + 1}を上に移動`}
                            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftSettings.faqItems.length - 1}
                            onClick={() => {
                              const next = [...draftSettings.faqItems];
                              const temp = next[idx + 1];
                              next[idx + 1] = next[idx];
                              next[idx] = temp;
                              setDraftSettings({
                                ...draftSettings,
                                faqItems: next,
                              });
                            }}
                            aria-label={`Q${idx + 1}を下に移動`}
                            className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftSettings({
                                ...draftSettings,
                                faqItems: draftSettings.faqItems.filter(
                                  (_, i) => i !== idx,
                                ),
                              })
                            }
                            aria-label={`Q${idx + 1}を削除`}
                            className="p-1 text-stone-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const next = draftSettings.faqItems.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  question: e.target.value.slice(
                                    0,
                                    SITE_SETTINGS_LIMITS.faqQuestionMax,
                                  ),
                                }
                              : item,
                          );
                          setDraftSettings({
                            ...draftSettings,
                            faqItems: next,
                          });
                        }}
                        placeholder="質問文を入力（例：このブログではどのような記事を扱っていますか？）"
                        className="w-full px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                      />

                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => {
                          const next = draftSettings.faqItems.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  answer: e.target.value.slice(
                                    0,
                                    SITE_SETTINGS_LIMITS.faqAnswerMax,
                                  ),
                                }
                              : item,
                          );
                          setDraftSettings({
                            ...draftSettings,
                            faqItems: next,
                          });
                        }}
                        placeholder="回答文を入力..."
                        className="w-full px-3 py-1.5 text-xs leading-relaxed rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 resize-y"
                      />

                      <label className="inline-flex items-center gap-2 text-[11px] text-stone-600 dark:text-stone-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={faq.hasContactLink}
                          onChange={(e) => {
                            const next = draftSettings.faqItems.map((item, i) =>
                              i === idx
                                ? { ...item, hasContactLink: e.target.checked }
                                : item,
                            );
                            setDraftSettings({
                              ...draftSettings,
                              faqItems: next,
                            });
                          }}
                          className="rounded border-stone-300 dark:border-stone-600 accent-[#1E40AF]"
                        />
                        <span>回答の下に「お問い合わせページへ」リンクを表示</span>
                      </label>
                    </div>
                  ))}
                </div>
              )}

              {/* Q&A Background & Parallax Controls */}
              <div className="mt-4 pt-4 border-t border-stone-200/70 dark:border-stone-800/70 space-y-3">
                <div>
                  <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Q&amp;A 背景画像・パララックス設定
                  </span>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                    ホーム下部のQ&amp;Aエリアに全幅の背景画像を表示し、スクロール時に奥の画像だけをゆっくり動かします。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="w-52 h-24 rounded-lg overflow-hidden border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 relative shrink-0 flex items-center justify-center">
                    {draftSettings.faqBackgroundImage.trim() ? (
                      <>
                        <CoverImage
                          src={draftSettings.faqBackgroundImage}
                          alt="Q&A背景プレビュー"
                          category="その他"
                          fit="cover"
                        />
                        <div
                          aria-hidden="true"
                          className={`absolute inset-0 pointer-events-none ${resolveFaqScrimClass(
                            draftSettings.faqBackgroundTone,
                            draftSettings.faqBackgroundOverlay,
                          )}`}
                        />
                        <span
                          aria-hidden="true"
                          className={`relative z-10 text-xs font-bold tracking-tight ${
                            draftSettings.faqBackgroundTone === 'dark'
                              ? 'text-white'
                              : 'text-[#222222]'
                          }`}
                        >
                          Q&amp;A
                        </span>
                      </>
                    ) : (
                      <span className="text-[11px] text-stone-400">
                        背景なし（シンプル表示）
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={faqBgFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) {
                          void handleUploadFaqBackground(file);
                        }
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingFaqBg}
                      onClick={() => faqBgFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingFaqBg ? 'アップロード中...' : '画像をアップロード'}
                      </span>
                    </button>
                    {draftSettings.faqBackgroundImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setFaqBgUploadError(null);
                          setDraftSettings({
                            ...draftSettings,
                            faqBackgroundImage: '',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                      >
                        <span>背景なしにする</span>
                      </button>
                    )}
                    {draftSettings.faqBackgroundImage !==
                      DEFAULT_SITE_SETTINGS.faqBackgroundImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setFaqBgUploadError(null);
                          setDraftSettings({
                            ...draftSettings,
                            faqBackgroundImage:
                              DEFAULT_SITE_SETTINGS.faqBackgroundImage,
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>デフォルトに戻す</span>
                      </button>
                    )}
                  </div>
                </div>

                {faqBgUploadError && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {faqBgUploadError}
                  </p>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {CURATED_COVER_GALLERY.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setFaqBgUploadError(null);
                        setDraftSettings({
                          ...draftSettings,
                          faqBackgroundImage: preset.src,
                        });
                      }}
                      className={`aspect-video rounded-md overflow-hidden bg-stone-100 dark:bg-stone-900 border-2 cursor-pointer ${
                        draftSettings.faqBackgroundImage === preset.src
                          ? 'border-[#1E40AF]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={resolveStaticAssetUrl(preset.src)}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={draftSettings.faqBackgroundImage}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      faqBackgroundImage: e.target.value.slice(
                        0,
                        SITE_SETTINGS_LIMITS.faqBackgroundImageMax,
                      ),
                    })
                  }
                  placeholder="空欄で背景なし（画像URL / パス / media://... を指定可能）"
                  className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                />

                <div className="rounded-lg border border-stone-200/70 dark:border-stone-800/70 bg-stone-50/40 dark:bg-stone-900/30 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-stone-700 dark:text-stone-300">
                      オーバーレイの色調
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'dark', label: 'ダーク' },
                          { id: 'light', label: 'ライト' },
                        ] as const
                      ).map((opt) => {
                        const active = draftSettings.faqBackgroundTone === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setDraftSettings({
                                ...draftSettings,
                                faqBackgroundTone: opt.id,
                              })
                            }
                            className={`px-3 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#1E40AF] bg-[#1E40AF] text-white dark:border-[#93C5FD] dark:bg-[#93C5FD] dark:text-[#111110]'
                                : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:border-stone-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-stone-700 dark:text-stone-300">
                      オーバーレイの濃さ（{draftSettings.faqBackgroundOverlay}%）
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {[0, 20, 40, 50, 60, 70, 80, 90].map((val) => {
                        const active = draftSettings.faqBackgroundOverlay === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() =>
                              setDraftSettings({
                                ...draftSettings,
                                faqBackgroundOverlay: val,
                              })
                            }
                            className={`px-2 py-1 text-[11px] font-mono-tabular font-medium rounded-md border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#1E40AF] bg-[#1E40AF] text-white dark:border-[#93C5FD] dark:bg-[#93C5FD] dark:text-[#111110]'
                                : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:border-stone-400'
                            }`}
                          >
                            {val}%
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      checked={draftSettings.faqBackgroundParallax}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          faqBackgroundParallax: e.target.checked,
                        })
                      }
                      className="rounded border-stone-300 dark:border-stone-600 accent-[#1E40AF]"
                    />
                    <span>スクロール時に奥の背景画像だけ動かす（パララックス）</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80 space-y-3">
              <div>
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  お問い合わせページ（formrun埋め込み）設定
                </span>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                  ブログ下部の「お問い合わせはこちら」から開くお問い合わせページに表示するformrunフォームを設定できます（例: <span className="font-mono-tabular">@kou-...</span> または埋め込みコード）。
                </p>
              </div>

              <div>
                <label
                  htmlFor="setting-contact-form-url"
                  className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                >
                  お問い合わせフォーム（formrun ID または URL）
                </label>
                <input
                  id="setting-contact-form-url"
                  type="text"
                  value={draftSettings.contactFormUrl}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      contactFormUrl: e.target.value.slice(
                        0,
                        SITE_SETTINGS_LIMITS.contactFormUrlMax,
                      ),
                    })
                  }
                  placeholder="@kou-... または https://form.run/@..."
                  className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                />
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

          {/* Google Sites Integration Panel */}
          <div className="mt-8 pt-7 border-t border-stone-200/80 dark:border-stone-800/80">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
              <h3 className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB]">
                Googleサイト（Google Sites）連携用URL
              </h3>
            </div>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              AI StudioのプレビューURL（<span className="font-mono-tabular">ais-pre-...</span> / <span className="font-mono-tabular">ais-dev-...</span>）はGoogle側のセキュリティ制限により他サイトへのiframe埋め込み（「埋め込む」）がブロックされます。Googleサイトからは以下の方法で連携してください。
            </p>

            <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={studioUrl}
                aria-label="管理スタジオURL"
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 text-stone-700 dark:text-stone-200"
              />
              <button
                type="button"
                onClick={handleCopyEmbedUrl}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedEmbedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>コピーしました</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>URLをコピー</span>
                  </>
                )}
              </button>
            </div>

            <ol className="mt-4 space-y-2 text-xs text-stone-600 dark:text-stone-300 list-decimal list-inside leading-relaxed">
              <li>
                <span className="font-semibold">すぐ使う場合（リンク / ボタン連携）:</span> Googleサイトの編集画面で「挿入」→「ボタン」を選び、リンク先にこのURLを設定すると、Googleサイトからワンクリックで管理スタジオを開けます。
              </li>
              <li>
                <span className="font-semibold">画面内に埋め込みたい場合:</span> 右上の「Publish」から独自にアプリを公開（Cloud Run等へデプロイ）した後のURL（<span className="font-mono-tabular">公開URL/admin/</span>）をコピーしてGoogleサイトの「埋め込む」に設定してください。
              </li>
              <li>
                Googleログインは管理者アカウント（<span className="font-mono-tabular">{OWNER_EMAIL}</span>）のみで保護されているため、他者が記事を編集することはありません。
              </li>
            </ol>
          </div>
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
            <BrandLogoLoader
              variant="section"
              logoSrc={siteSettings.headerLogoImage}
              label="記事一覧を読み込んでいます"
              className="min-h-[260px] sm:min-h-[300px] rounded-xl border border-stone-200 dark:border-stone-800"
            />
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
                          <div className="w-28 aspect-video rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800/80 shrink-0 hidden sm:block">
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
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono-tabular text-stone-500 dark:text-stone-400">
                                <Heart className="w-3 h-3" />
                                <span>{likeCounts[article.id] ?? 0}</span>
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

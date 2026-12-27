import { useRef, useState } from 'react';
import {
  BookOpen,
  Eye,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Pencil,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  clearDigitalBookCache,
  createDigitalBookWithPages,
  replaceDigitalBookPages,
  updateDigitalBookMeta,
} from '../lib/digitalBooks';
import { uploadArticleMedia } from '../lib/media';
import {
  ARTICLE_CATEGORIES,
  DIGITAL_BOOK_LIMITS,
  type ArticleCategory,
  type ArticleStatus,
  type DigitalBook,
  type DigitalBookFormInput,
  type DigitalBookReadingDirection,
} from '../types/blog';
import { CoverImage } from './CoverImage';

interface AdminDigitalBooksManagerProps {
  books: DigitalBook[];
  authorId: string;
  isLoading: boolean;
  actionBusyId: string | null;
  onRefreshBooks: () => Promise<void>;
  onToggleStatus: (book: DigitalBook) => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
  onPreviewBook: (book: DigitalBook) => void;
  onNotify: (msg: string) => void;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUploadError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return fallback;

  let detail = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (typeof parsed?.error === 'string' && parsed.error.trim()) {
      detail = parsed.error;
    }
  } catch {
    // Plain error message
  }

  if (detail.includes('Missing or insufficient permissions') || detail.includes('PERMISSION_DENIED')) {
    return '保存権限エラーが発生しました。管理者アカウントで再ログインしてからお試しください。';
  }
  if (detail.includes('Quota exceeded')) {
    return '本日のデータベース書き込み上限に達しました。時間をおいて再度お試しください。';
  }
  if (detail.includes('exceeds the maximum allowed size')) {
    return 'ページ画像のデータサイズが上限を超えました。少し軽いPDFでお試しください。';
  }
  return detail;
}

export function AdminDigitalBooksManager({
  books,
  authorId,
  isLoading,
  actionBusyId,
  onRefreshBooks,
  onToggleStatus,
  onDeleteBook,
  onPreviewBook,
  onNotify,
}: AdminDigitalBooksManagerProps) {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [editingBook, setEditingBook] = useState<DigitalBook | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ArticleCategory>('ガジェット');
  const [readingDirection, setReadingDirection] =
    useState<DigitalBookReadingDirection>('ltr');
  const [status, setStatus] = useState<ArticleStatus>('published');
  const [publishedAt, setPublishedAt] = useState<string>(getTodayIso);
  const [coverImage, setCoverImage] = useState('');
  const [coverIsAuto, setCoverIsAuto] = useState(true);

  const [selectedPdf, setSelectedPdf] = useState<File | null>(null);
  const [isDraggingPdf, setIsDraggingPdf] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{
    label: string;
    current: number;
    total: number;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DigitalBook | null>(null);

  const resetForm = () => {
    setEditingBook(null);
    setTitle('');
    setDescription('');
    setCategory('ガジェット');
    setReadingDirection('ltr');
    setStatus('published');
    setPublishedAt(getTodayIso());
    setCoverImage('');
    setCoverIsAuto(true);
    setSelectedPdf(null);
    setFormError(null);
    setProgress(null);
    if (pdfInputRef.current) pdfInputRef.current.value = '';
    if (coverInputRef.current) coverInputRef.current.value = '';
  };

  const handleStartEdit = (book: DigitalBook) => {
    setEditingBook(book);
    setTitle(book.title);
    setDescription(book.description);
    setCategory(book.category);
    setReadingDirection(book.readingDirection);
    setStatus(book.status);
    setPublishedAt(book.publishedAt || getTodayIso());
    setCoverImage(book.coverImage);
    setCoverIsAuto(book.coverIsAuto);
    setSelectedPdf(null);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const acceptPdfFile = (file: File | undefined | null) => {
    if (!file) return;
    if (
      file.type !== 'application/pdf' &&
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      setFormError('PDFファイル（.pdf）を選択してください。');
      return;
    }
    if (file.size > 60 * 1024 * 1024) {
      setFormError('PDFファイルは60MB以下にしてください。');
      return;
    }
    setFormError(null);
    setSelectedPdf(file);
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.pdf$/i, '').trim();
      setTitle(cleanName.slice(0, DIGITAL_BOOK_LIMITS.titleMax));
    }
  };

  const handleUploadCustomCover = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setFormError(null);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        `${title.trim() || 'デジタル本'} の表紙サムネイル`,
        authorId,
      );
      setCoverImage(uploaded.refUrl);
      setCoverIsAuto(false);
    } catch (err) {
      setFormError(
        formatUploadError(err, '表紙画像のアップロードに失敗しました。'),
      );
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('本のタイトルを入力してください。');
      return;
    }
    if (!editingBook && !selectedPdf) {
      setFormError('アップロードするPDFファイルを選択してください。');
      return;
    }

    setSaving(true);
    try {
      if (selectedPdf) {
        // Dynamic import keeps pdfjs-dist out of the public reader bundle
        const { renderPdfFileToPages } = await import('../lib/pdfRenderer');
        const rendered = await renderPdfFileToPages(
          selectedPdf,
          (current, total, phaseLabel) => {
            setProgress({ label: phaseLabel, current, total });
          },
        );

        let finalCoverImage = coverImage.trim();
        let finalCoverIsAuto = coverIsAuto;

        if (!finalCoverImage || finalCoverIsAuto) {
          setProgress({
            label: '表紙サムネイルを保存中...',
            current: 0,
            total: rendered.pageCount,
          });
          const uploadedCover = await uploadArticleMedia(
            rendered.autoCoverBlob,
            `${cleanTitle} 表紙`,
            authorId,
          );
          finalCoverImage = uploadedCover.refUrl;
          finalCoverIsAuto = true;
        }

        const formInput: DigitalBookFormInput = {
          title: cleanTitle,
          description: description.trim(),
          category,
          coverImage: finalCoverImage,
          coverIsAuto: finalCoverIsAuto,
          readingDirection,
          status,
          publishedAt: publishedAt.trim() || getTodayIso(),
        };

        if (editingBook) {
          clearDigitalBookCache(editingBook.id);
          await replaceDigitalBookPages(
            editingBook.id,
            formInput,
            rendered.pages,
            editingBook.pageCount,
            authorId,
            (saved, total) => {
              setProgress({
                label: `ページ ${saved} / ${total} を保存中...`,
                current: saved,
                total,
              });
            },
          );
          onNotify(`「${cleanTitle}」のPDFと情報を更新しました。`);
        } else {
          await createDigitalBookWithPages(
            formInput,
            rendered.pages,
            authorId,
            (saved, total) => {
              setProgress({
                label: `ページ ${saved} / ${total} を保存中...`,
                current: saved,
                total,
              });
            },
          );
          onNotify(
            status === 'published'
              ? `「${cleanTitle}」（全${rendered.pageCount}ページ）を公開しました。`
              : `「${cleanTitle}」（全${rendered.pageCount}ページ）を下書き保存しました。`,
          );
        }
      } else if (editingBook) {
        const formInput: DigitalBookFormInput = {
          title: cleanTitle,
          description: description.trim(),
          category,
          coverImage: coverImage.trim(),
          coverIsAuto,
          readingDirection,
          status,
          publishedAt: publishedAt.trim() || getTodayIso(),
        };
        await updateDigitalBookMeta(editingBook.id, formInput);
        onNotify(`「${cleanTitle}」の情報を更新しました。`);
      }

      await onRefreshBooks();
      resetForm();
    } catch (err) {
      setFormError(
        formatUploadError(
          err,
          '保存中にエラーが発生しました。PDFサイズや通信状況をご確認ください。',
        ),
      );
      setProgress(null);
    } finally {
      setSaving(false);
    }
  };

  const progressPercent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  return (
    <section className="py-6 space-y-8">
      {/* Upload / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-stone-200/90 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 sm:p-7 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#161614] dark:text-[#F2F0EB]">
              {editingBook ? 'デジタル本を編集' : 'デジタル本を新規アップロード'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
              PDFをアップロードすると自動で各ページ画像に変換され、ホーム画面のYouTube下にサムネイルが並びます。PCでは見開き、スマホでは1ページずつ読めます。
            </p>
          </div>
          {editingBook && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>編集をやめる</span>
            </button>
          )}
        </div>

        {/* PDF Dropzone */}
        <div>
          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-2">
            PDFファイル（最大 {DIGITAL_BOOK_LIMITS.pageCountMax} ページ / 60MB まで）
            {editingBook && (
              <span className="font-normal text-stone-500 dark:text-stone-400 ml-2">
                ※差し替える場合のみ選択してください
              </span>
            )}
          </label>
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => acceptPdfFile(e.target.files?.[0])}
            className="hidden"
          />
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingPdf(true);
            }}
            onDragLeave={() => setIsDraggingPdf(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingPdf(false);
              acceptPdfFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => !saving && pdfInputRef.current?.click()}
            className={`rounded-xl border border-dashed px-5 py-7 text-center transition-colors cursor-pointer ${
              isDraggingPdf
                ? 'border-[#1E40AF] bg-[#1E40AF]/5 dark:border-[#93C5FD]'
                : selectedPdf
                  ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-stone-300 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/40 hover:border-[#1E40AF] dark:hover:border-[#93C5FD]'
            }`}
          >
            {selectedPdf ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-xs">
                <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-center sm:text-left min-w-0">
                  <p className="font-semibold text-[#161614] dark:text-[#F2F0EB] truncate max-w-[360px]">
                    {selectedPdf.name}
                  </p>
                  <p className="text-stone-500 dark:text-stone-400 font-mono-tabular mt-0.5">
                    {formatFileSize(selectedPdf.size)} · クリックして別のPDFに変更
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPdf(null);
                    if (pdfInputRef.current) pdfInputRef.current.value = '';
                  }}
                  className="px-2.5 py-1 rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-800 cursor-pointer"
                >
                  クリア
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Upload className="w-6 h-6 text-stone-400 mx-auto" />
                <p className="text-sm font-medium text-[#161614] dark:text-[#F2F0EB]">
                  ここにPDFをドロップ、またはクリックして選択
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  縦長（書籍・ガイド）も横長（スライド・図録）も自動で美しく整形されます
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="book-title"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
            >
              タイトル *
            </label>
            <input
              id="book-title"
              type="text"
              required
              maxLength={DIGITAL_BOOK_LIMITS.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例：MacBookデスク構築 完全ガイド 2026"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="book-description"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
            >
              概要・説明文（サムネイル下に表示）
            </label>
            <textarea
              id="book-description"
              rows={2}
              maxLength={DIGITAL_BOOK_LIMITS.descriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="この本で読める内容を1〜2文で紹介..."
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <label
              htmlFor="book-category"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
            >
              カテゴリー
            </label>
            <select
              id="book-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ArticleCategory)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            >
              {ARTICLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="book-direction"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
            >
              ページの開き方
            </label>
            <select
              id="book-direction"
              value={readingDirection}
              onChange={(e) =>
                setReadingDirection(e.target.value as DigitalBookReadingDirection)
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            >
              <option value="ltr">左開き（横書き・スライド・ガイド向け）</option>
              <option value="rtl">右開き（縦書き・書籍・雑誌向け）</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="book-date"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
            >
              公開日
            </label>
            <input
              id="book-date"
              type="date"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <label
              htmlFor="book-status"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
            >
              公開ステータス
            </label>
            <select
              id="book-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ArticleStatus)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            >
              <option value="published">公開（ホーム画面に表示）</option>
              <option value="draft">下書き（管理画面のみ）</option>
            </select>
          </div>
        </div>

        {/* Cover Thumbnail Override */}
        <div className="pt-2 border-t border-stone-200/70 dark:border-stone-800/70 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-44 aspect-video shrink-0 overflow-hidden rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 flex items-center justify-center">
            {coverImage ? (
              <CoverImage
                src={coverImage}
                alt={title || 'デジタル本サムネイル'}
                category={category}
              />
            ) : (
              <span className="text-[11px] text-stone-400 px-3 text-center">
                PDFの1ページ目を
                <br />
                自動でサムネ生成
              </span>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              サムネイル画像（記事と同じ16:9サイズ）
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              未設定の場合はPDFの1ページ目から自動で作成されます。独自のサムネイル画像を設定することもできます。
            </p>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleUploadCustomCover}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingCover || saving}
                onClick={() => coverInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#111110] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>
                  {uploadingCover
                    ? 'アップロード中...'
                    : 'カスタムサムネをアップロード'}
                </span>
              </button>
              {!coverIsAuto && (
                <button
                  type="button"
                  onClick={() => {
                    setCoverImage('');
                    setCoverIsAuto(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>自動生成に戻す</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Upload Progress Bar */}
        {progress && (
          <div className="rounded-lg border border-[#1E40AF]/25 bg-[#1E40AF]/5 dark:bg-[#93C5FD]/10 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-[#1E40AF] dark:text-[#93C5FD]">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{progress.label}</span>
              </span>
              <span className="font-mono-tabular">{progressPercent}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-stone-700 overflow-hidden">
              <div
                className="h-full bg-[#1E40AF] dark:bg-[#93C5FD] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300"
          >
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {editingBook && (
            <button
              type="button"
              disabled={saving}
              onClick={resetForm}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              キャンセル
            </button>
          )}
          <button
            type="submit"
            disabled={saving || uploadingCover}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>
              {saving
                ? '処理中...'
                : editingBook
                  ? selectedPdf
                    ? 'PDFを差し替えて保存'
                    : '変更を保存'
                  : 'アップロードして保存'}
            </span>
          </button>
        </div>
      </form>

      {/* Books List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#161614] dark:text-[#F2F0EB]">
            登録済みデジタル本（{books.length}冊）
          </h3>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-xs text-stone-500">
            読み込み中...
          </div>
        ) : books.length === 0 ? (
          <div className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#181816] px-6 py-12 text-center">
            <BookOpen className="w-7 h-7 text-stone-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB]">
              まだデジタル本が登録されていません
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              上のフォームからPDFをアップロードすると、YouTube下に本棚が自動で表示されます。
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {books.map((book) => {
              const isBusy = actionBusyId === book.id;
              return (
                <div
                  key={book.id}
                  className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#181816] p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onPreviewBook(book)}
                    className="relative w-full sm:w-44 aspect-video shrink-0 overflow-hidden rounded-lg border border-stone-200/70 dark:border-stone-700/70 bg-stone-100 dark:bg-stone-900 cursor-pointer group"
                  >
                    <CoverImage
                      src={book.coverImage}
                      alt={book.title}
                      category={book.category}
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                      <span
                        className={`font-semibold ${
                          book.status === 'published'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {book.status === 'published' ? '公開中' : '下書き'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{book.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {book.publishedAt}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {book.pageCount}ページ
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {book.readingDirection === 'rtl' ? '右開き' : '左開き'}
                      </span>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-[#161614] dark:text-[#F2F0EB] leading-snug">
                      {book.title}
                    </h4>

                    {book.description && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                        {book.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreviewBook(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>読む</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onToggleStatus(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>
                        {book.status === 'published' ? '非公開にする' : '公開する'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleStartEdit(book)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>編集</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(book)}
                      aria-label="デジタル本を削除"
                      className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-book-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6">
            <h2
              id="delete-book-modal-title"
              className="font-editorial text-xl font-semibold text-[#161614] dark:text-[#F2F0EB]"
            >
              デジタル本を削除しますか？
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              「{deleteTarget.title}」（全{deleteTarget.pageCount}ページ）とすべてのページデータを完全に削除します。この操作は取り消せません。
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
                  const targetId = deleteTarget.id;
                  setDeleteTarget(null);
                  await onDeleteBook(targetId);
                  if (editingBook?.id === targetId) resetForm();
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                削除を実行
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

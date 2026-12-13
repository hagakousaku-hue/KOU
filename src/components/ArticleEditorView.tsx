import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Bold,
  Code2,
  Columns2,
  Eye,
  Heading2,
  Heading3,
  List,
  PenLine,
  Plus,
  Quote,
  Save,
  Send,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { calculateReadingMinutes, sanitizeSlug } from '../lib/articles';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_LIMITS,
  CURATED_COVER_GALLERY,
  type Article,
  type ArticleCategory,
  type ArticleFormInput,
  type ArticleSpec,
  type ArticleStatus,
} from '../types/blog';
import { CoverImage } from './CoverImage';

interface ArticleEditorViewProps {
  existingArticle: Article | null;
  defaultAuthorName: string;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (input: ArticleFormInput, targetStatus: ArticleStatus) => Promise<void>;
}

type EditorPaneMode = 'split' | 'write' | 'preview';

export function ArticleEditorView({
  existingArticle,
  defaultAuthorName,
  isSaving,
  onCancel,
  onSave,
}: ArticleEditorViewProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [paneMode, setPaneMode] = useState<EditorPaneMode>('split');
  const [title, setTitle] = useState(existingArticle?.title ?? '');
  const [slug, setSlug] = useState(existingArticle?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(existingArticle));
  const [category, setCategory] = useState<ArticleCategory>(
    existingArticle?.category ?? 'Apple製品',
  );
  const [excerpt, setExcerpt] = useState(existingArticle?.excerpt ?? '');
  const [content, setContent] = useState(
    existingArticle?.content ??
      `## 導入：なぜこの製品・テーマを取り上げるのか\n\nここに導入文を書きます。\n\n## 実際に使って感じたポイント\n\n- ポイント1\n- ポイント2\n`,
  );
  const [coverImage, setCoverImage] = useState(
    existingArticle?.coverImage ?? CURATED_COVER_GALLERY[0].src,
  );
  const [coverCaption, setCoverCaption] = useState(
    existingArticle?.coverCaption ?? CURATED_COVER_GALLERY[0].defaultCaption,
  );
  const [isFeatured, setIsFeatured] = useState(existingArticle?.isFeatured ?? false);
  const [authorName, setAuthorName] = useState(
    existingArticle?.authorName ?? defaultAuthorName,
  );
  const [publishedAt, setPublishedAt] = useState(
    existingArticle?.publishedAt ?? new Date().toISOString().slice(0, 10),
  );
  const [tags, setTags] = useState<string[]>(existingArticle?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [specs, setSpecs] = useState<ArticleSpec[]>(existingArticle?.specs ?? []);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const charCount = content.replace(/\s+/g, '').length;
  const estMinutes = calculateReadingMinutes(content);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle.slice(0, ARTICLE_LIMITS.titleMax));
    setIsDirty(true);
    if (!slugTouched) {
      setSlug(sanitizeSlug(nextTitle, 'post'));
    }
  };

  const handleAddTag = () => {
    const clean = tagDraft.trim().slice(0, ARTICLE_LIMITS.tagMaxLength);
    if (!clean) return;
    if (tags.includes(clean) || tags.length >= ARTICLE_LIMITS.tagsMaxCount) {
      setTagDraft('');
      return;
    }
    setTags([...tags, clean]);
    setTagDraft('');
    setIsDirty(true);
  };

  const handleAddSpec = () => {
    if (specs.length >= ARTICLE_LIMITS.specsMaxCount) return;
    setSpecs([...specs, { label: '', value: '' }]);
    setIsDirty(true);
  };

  const handleUpdateSpec = (
    idx: number,
    field: 'label' | 'value',
    val: string,
  ) => {
    const limit =
      field === 'label' ? ARTICLE_LIMITS.specLabelMax : ARTICLE_LIMITS.specValueMax;
    const next = specs.map((item, i) =>
      i === idx ? { ...item, [field]: val.slice(0, limit) } : item,
    );
    setSpecs(next);
    setIsDirty(true);
  };

  const insertMarkdown = (snippet: string, cursorOffsetBack = 0) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n${snippet}`);
      setIsDirty(true);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end);
    const inserted = selected
      ? snippet.replace('テキスト', selected)
      : snippet;
    const next =
      content.slice(0, start) + inserted + content.slice(end);
    setContent(next.slice(0, ARTICLE_LIMITS.contentMax));
    setIsDirty(true);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + inserted.length - cursorOffsetBack;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = async (targetStatus: ArticleStatus) => {
    setValidationError(null);
    if (!title.trim()) {
      setValidationError('記事タイトルを入力してください。');
      return;
    }
    if (!content.trim()) {
      setValidationError('記事の本文を入力してください。');
      return;
    }
    await onSave(
      {
        title,
        slug: slug || sanitizeSlug(title, 'post'),
        excerpt,
        content,
        category,
        coverImage,
        coverCaption,
        status: targetStatus,
        isFeatured,
        tags,
        specs: specs.filter((s) => s.label.trim() && s.value.trim()),
        authorName,
        publishedAt,
      },
      targetStatus,
    );
    setIsDirty(false);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col">
      {/* Editor Command Bar */}
      <div className="sticky top-16 z-20 border-b border-stone-200 dark:border-stone-800 bg-[#F8F7F4]/95 dark:bg-[#111110]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-[#161614] dark:hover:text-[#F2F0EB] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>管理一覧へ</span>
            </button>
            <span className="text-xs text-stone-400 dark:text-stone-500 hidden sm:inline">
              {isDirty ? '未保存の変更あり' : existingArticle ? '編集中' : '新規記事'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Pane Mode Switcher */}
            <div className="hidden lg:flex items-center gap-1 p-1 rounded-lg bg-stone-200/60 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setPaneMode('write')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  paneMode === 'write'
                    ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB]'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>執筆</span>
              </button>
              <button
                type="button"
                onClick={() => setPaneMode('split')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  paneMode === 'split'
                    ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB]'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>分割</span>
              </button>
              <button
                type="button"
                onClick={() => setPaneMode('preview')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  paneMode === 'preview'
                    ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB]'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>プレビュー</span>
              </button>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSubmit('draft')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816] hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? '保存中...' : '下書き保存'}</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSubmit('published')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isSaving
                  ? '保存中...'
                  : existingArticle?.status === 'published'
                    ? '変更を公開更新'
                    : '記事を公開'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {validationError && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="px-4 py-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
            {validationError}
          </div>
        </div>
      )}

      {/* Split / Single Workspace */}
      <div
        className={`max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex-1 grid gap-8 ${
          paneMode === 'split'
            ? 'grid-cols-1 lg:grid-cols-12'
            : 'grid-cols-1 max-w-4xl'
        }`}
      >
        {/* Left: Form & Markdown Editor */}
        {paneMode !== 'preview' && (
          <div
            className={`space-y-6 ${
              paneMode === 'split' ? 'lg:col-span-6' : ''
            }`}
          >
            {/* Title & Slug */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="editor-title"
                    className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    記事タイトル
                  </label>
                  <span className="text-[11px] font-mono-tabular text-stone-400">
                    {title.length}/{ARTICLE_LIMITS.titleMax}
                  </span>
                </div>
                <input
                  id="editor-title"
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="例：MacBook Pro M4 Pro 実用レビュー"
                  className="w-full px-3.5 py-2.5 text-base font-semibold rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="editor-category"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                  >
                    カテゴリー
                  </label>
                  <select
                    id="editor-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as ArticleCategory);
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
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
                    htmlFor="editor-date"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                  >
                    公開日
                  </label>
                  <input
                    id="editor-date"
                    type="date"
                    value={publishedAt}
                    onChange={(e) => {
                      setPublishedAt(e.target.value);
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="editor-slug"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                  >
                    URLスラッグ（半角英数・ハイフン）
                  </label>
                  <input
                    id="editor-slug"
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value.slice(0, ARTICLE_LIMITS.slugMax));
                      setIsDirty(true);
                    }}
                    placeholder="macbook-pro-review"
                    className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="editor-author"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                  >
                    執筆者名
                  </label>
                  <input
                    id="editor-author"
                    type="text"
                    value={authorName}
                    onChange={(e) => {
                      setAuthorName(
                        e.target.value.slice(0, ARTICLE_LIMITS.authorNameMax),
                      );
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="editor-excerpt"
                    className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    リード文（一覧カードに表示される要約）
                  </label>
                  <span className="text-[11px] font-mono-tabular text-stone-400">
                    {excerpt.length}/{ARTICLE_LIMITS.excerptMax}
                  </span>
                </div>
                <textarea
                  id="editor-excerpt"
                  rows={2}
                  value={excerpt}
                  onChange={(e) => {
                    setExcerpt(e.target.value.slice(0, ARTICLE_LIMITS.excerptMax));
                    setIsDirty(true);
                  }}
                  placeholder="記事の要点や対象読者を2〜3行で紹介します（空欄の場合は本文冒頭から自動生成されます）。"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => {
                    setIsFeatured(e.target.checked);
                    setIsDirty(true);
                  }}
                  className="w-4 h-4 accent-[#1E40AF] rounded"
                />
                <span>トップページの注目記事（リードストーリー）として表示する</span>
              </label>
            </div>

            {/* Cover Image Selector */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  カバー写真（ギャラリーから選択またはURL指定）
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {CURATED_COVER_GALLERY.map((preset) => {
                  const selected = coverImage === preset.src;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setCoverImage(preset.src);
                        setCoverCaption(preset.defaultCaption);
                        setIsDirty(true);
                      }}
                      title={preset.label}
                      className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                        selected
                          ? 'border-[#1E40AF] ring-2 ring-[#1E40AF]/25'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.src}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="editor-cover-url"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    画像パス / URL
                  </label>
                  <input
                    id="editor-cover-url"
                    type="text"
                    value={coverImage}
                    onChange={(e) => {
                      setCoverImage(
                        e.target.value.slice(0, ARTICLE_LIMITS.coverImageMax),
                      );
                      setIsDirty(true);
                    }}
                    placeholder="https://... またはギャラリーを選択"
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="editor-cover-caption"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    写真のキャプション
                  </label>
                  <input
                    id="editor-cover-caption"
                    type="text"
                    value={coverCaption}
                    onChange={(e) => {
                      setCoverCaption(
                        e.target.value.slice(0, ARTICLE_LIMITS.coverCaptionMax),
                      );
                      setIsDirty(true);
                    }}
                    placeholder="Fig. 1 — 写真の説明"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                  />
                </div>
              </div>
            </div>

            {/* Markdown Body Composer */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertMarkdown('\n## テキスト\n', 1)}
                    title="H2見出し"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Heading2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">見出し</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown('\n### テキスト\n', 1)}
                    title="H3小見出し"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Heading3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown('**テキスト**', 2)}
                    title="太字"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown('\n> テキスト\n', 1)}
                    title="引用"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertMarkdown('\n- 箇条書き項目1\n- 箇条書き項目2\n')
                    }
                    title="箇条書き"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertMarkdown(
                        '\n```markdown\n# プロンプトやコードをここに記述\nテキスト\n```\n',
                      )
                    }
                    title="コード・プロンプト枠"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">プロンプト枠</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertMarkdown(
                        '\n| 項目 | 従来モデル | 最新モデル |\n| :--- | :--- | :--- |\n| 重量 | 350g | 290g |\n| 価格 | ¥42,000 | ¥44,800 |\n',
                      )
                    }
                    title="比較表を挿入"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">比較表</span>
                  </button>
                </div>

                <span className="text-[11px] font-mono-tabular text-stone-500">
                  {charCount.toLocaleString()}文字 · 約{estMinutes}分
                </span>
              </div>

              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => {
                  setContent(e.target.value.slice(0, ARTICLE_LIMITS.contentMax));
                  setIsDirty(true);
                }}
                rows={18}
                aria-label="記事本文 Markdown"
                placeholder="Markdown形式で記事本文を執筆します..."
                className="w-full p-5 text-sm leading-relaxed font-mono bg-transparent text-[#161614] dark:text-[#F2F0EB] focus:outline-none resize-y"
              />
            </div>

            {/* Product Specs & Tags */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    製品スペック・検証条件（任意・最大8件）
                  </span>
                  <button
                    type="button"
                    onClick={handleAddSpec}
                    disabled={specs.length >= ARTICLE_LIMITS.specsMaxCount}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>項目を追加</span>
                  </button>
                </div>
                {specs.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    ガジェットやApple製品のチップ、重量、価格などを構造化して表示できます。
                  </p>
                ) : (
                  <div className="space-y-2">
                    {specs.map((spec, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={spec.label}
                          onChange={(e) =>
                            handleUpdateSpec(idx, 'label', e.target.value)
                          }
                          placeholder="項目（例: チップ）"
                          className="w-1/3 px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                        />
                        <input
                          type="text"
                          value={spec.value}
                          onChange={(e) =>
                            handleUpdateSpec(idx, 'value', e.target.value)
                          }
                          placeholder="値（例: Apple M4 Pro）"
                          className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSpecs(specs.filter((_, i) => i !== idx));
                            setIsDirty(true);
                          }}
                          aria-label="スペック行を削除"
                          className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-stone-200/80 dark:border-stone-800/80">
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-2">
                  キーワードタグ（最大6件）
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="タグを入力してEnter（例: MacBook）"
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    disabled={tags.length >= ARTICLE_LIMITS.tagsMaxCount}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                  >
                    追加
                  </button>
                </div>

                {tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setTags(tags.filter((t) => t !== tag));
                            setIsDirty(true);
                          }}
                          aria-label={`${tag}を削除`}
                          className="text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Right: Live Editorial Preview */}
        {paneMode !== 'write' && (
          <div
            className={`rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6 sm:p-10 overflow-y-auto ${
              paneMode === 'split' ? 'lg:col-span-6 lg:max-h-[calc(100vh-9rem)] lg:sticky lg:top-32' : ''
            }`}
          >
            <p className="text-[11px] font-medium text-stone-400 mb-4">
              ライブプレビュー
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                {category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{publishedAt}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">約{estMinutes}分</span>
            </div>

            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold leading-snug mt-3 text-balance text-[#161614] dark:text-[#F2F0EB]">
              {title || '記事タイトルがここに表示されます'}
            </h2>

            {excerpt && (
              <p className="mt-3 text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                {excerpt}
              </p>
            )}

            <figure className="my-6">
              <div className="aspect-[16/9] rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800/80">
                <CoverImage
                  src={coverImage}
                  alt={title || 'カバープレビュー'}
                  category={category}
                />
              </div>
              {coverCaption && (
                <figcaption className="mt-2 text-xs font-serif italic text-stone-500 dark:text-stone-400">
                  {coverCaption}
                </figcaption>
              )}
            </figure>

            {specs.some((s) => s.label.trim() && s.value.trim()) && (
              <div className="my-6 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 px-4 py-3">
                <dl className="divide-y divide-stone-200/70 dark:divide-stone-800/70 text-xs">
                  {specs
                    .filter((s) => s.label.trim() && s.value.trim())
                    .map((s, idx) => (
                      <div
                        key={idx}
                        className="py-2 flex items-baseline justify-between gap-4"
                      >
                        <dt className="text-stone-500">{s.label}</dt>
                        <dd className="font-medium font-mono-tabular">{s.value}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            )}

            <div className="editorial-prose text-[#1E1E1B] dark:text-[#E5E2DC]">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {content || '*本文を入力するとここにリアルタイムでプレビューされます。*'}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Code2,
  Columns2,
  Copy,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Link2,
  List,
  ListOrdered,
  PenLine,
  Plus,
  Quote,
  RefreshCw,
  Save,
  Send,
  SeparatorHorizontal,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import { calculateReadingMinutes, sanitizeSlug } from '../lib/articles';
import {
  suggestEditorMetadata,
  suggestEditorWriting,
  type EditorWritingResult,
} from '../lib/geminiStudio';
import {
  fetchRecentMediaAdmin,
  isSafeMediaOrWebUrl,
  resolveStaticAssetUrl,
  uploadArticleMedia,
  type MediaAssetItem,
} from '../lib/media';
import {
  buildYouTubeThumbnailUrl,
  buildYouTubeWatchUrl,
  extractYouTubeVideoId,
} from '../lib/youtube';
import { extractMarkdownHeadings, type TocHeading } from './BlogSidebar';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_LIMITS,
  CURATED_COVER_GALLERY,
  DEFAULT_SITE_SETTINGS,
  type Article,
  type ArticleCategory,
  type ArticleCategoryValue,
  type ArticleCitation,
  type ArticleFormInput,
  type ArticleSpec,
  type ArticleStatus,
  type ArticleStock,
  type ArticleStockFormInput,
  type SiteSettings,
} from '../types/blog';
import { ArticleCitations } from './ArticleCitations';
import { ArticleDetailView } from './ArticleDetailView';
import { CoverImage } from './CoverImage';
import { EditorStockDrawer } from './EditorStockDrawer';
import { Header } from './Header';
import { MarkdownBody } from './MarkdownBody';
import { SiteAnnouncementBar, SiteFooter } from './PublicSiteChrome';

interface ArticleEditorViewProps {
  existingArticle: Article | null;
  initialDraft?: Partial<ArticleFormInput> | null;
  initialStockId?: string | null;
  stocks?: ArticleStock[];
  authorId: string;
  defaultAuthorName: string;
  siteSettings?: SiteSettings;
  allArticles?: Article[];
  isSaving: boolean;
  onCancel: () => void;
  onSave: (input: ArticleFormInput, targetStatus: ArticleStatus) => Promise<void>;
  onSaveStock?: (
    input: ArticleStockFormInput,
    existingId?: string,
  ) => Promise<ArticleStock | void>;
  onDeleteStock?: (id: string) => Promise<void>;
}

type EditorPaneMode = 'split' | 'write' | 'preview';
type ImageModalTab = 'upload' | 'url' | 'library';

export function ArticleEditorView({
  existingArticle,
  initialDraft,
  initialStockId = null,
  stocks = [],
  authorId,
  defaultAuthorName,
  siteSettings = DEFAULT_SITE_SETTINGS,
  allArticles = [],
  isSaving,
  onCancel,
  onSave,
  onSaveStock,
  onDeleteStock,
}: ArticleEditorViewProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inlineFileInputRef = useRef<HTMLInputElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);

  const [paneMode, setPaneMode] = useState<EditorPaneMode>('split');
  const [isStockDrawerOpen, setIsStockDrawerOpen] = useState(false);
  const [activeStockId, setActiveStockId] = useState<string | null>(initialStockId);
  const [title, setTitle] = useState(existingArticle?.title ?? initialDraft?.title ?? '');
  const [subtitle, setSubtitle] = useState(
    existingArticle?.subtitle ?? initialDraft?.subtitle ?? '',
  );
  const [slug, setSlug] = useState(existingArticle?.slug ?? initialDraft?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(
    Boolean(existingArticle || initialDraft?.slug),
  );
  const [category, setCategory] = useState<ArticleCategoryValue>(
    existingArticle?.category ?? initialDraft?.category ?? 'Apple製品',
  );
  const [excerpt, setExcerpt] = useState(
    existingArticle?.excerpt ?? initialDraft?.excerpt ?? '',
  );
  const [content, setContent] = useState(
    existingArticle?.content ??
      initialDraft?.content ??
      `## 導入：なぜこの製品・テーマを取り上げるのか\n\nここに導入文を書きます。\n\n## 実際に使って感じたポイント\n\n- ポイント1\n- ポイント2\n`,
  );
  const [coverImage, setCoverImage] = useState(
    existingArticle?.coverImage ??
      initialDraft?.coverImage ??
      CURATED_COVER_GALLERY[0].src,
  );
  const [coverCaption, setCoverCaption] = useState(
    existingArticle?.coverCaption ??
      initialDraft?.coverCaption ??
      CURATED_COVER_GALLERY[0].defaultCaption,
  );
  const [isFeatured, setIsFeatured] = useState(
    existingArticle?.isFeatured ?? initialDraft?.isFeatured ?? false,
  );
  const [isMonthly, setIsMonthly] = useState(
    existingArticle?.isMonthly ?? initialDraft?.isMonthly ?? false,
  );
  const [authorName, setAuthorName] = useState(
    existingArticle?.authorName ?? initialDraft?.authorName ?? defaultAuthorName,
  );
  const [publishedAt, setPublishedAt] = useState(
    existingArticle?.publishedAt ??
      initialDraft?.publishedAt ??
      new Date().toISOString().slice(0, 10),
  );
  const [tags, setTags] = useState<string[]>(
    existingArticle?.tags ?? initialDraft?.tags ?? [],
  );
  const [tagDraft, setTagDraft] = useState('');
  const [specs, setSpecs] = useState<ArticleSpec[]>(
    existingArticle?.specs ?? initialDraft?.specs ?? [],
  );
  const [citations, setCitations] = useState<ArticleCitation[]>(
    existingArticle?.citations ?? initialDraft?.citations ?? [],
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(Boolean(initialDraft));
  const [isTocOpen, setIsTocOpen] = useState(true);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);

  // Image insertion state
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [imageModalTab, setImageModalTab] = useState<ImageModalTab>('upload');
  const [imageAltDraft, setImageAltDraft] = useState('');
  const [imageUrlDraft, setImageUrlDraft] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [recentMedia, setRecentMedia] = useState<MediaAssetItem[]>([]);
  const [loadingRecentMedia, setLoadingRecentMedia] = useState(false);
  const [isDragOverBody, setIsDragOverBody] = useState(false);

  // YouTube insertion state
  const [isYouTubeModalOpen, setIsYouTubeModalOpen] = useState(false);
  const [youtubeUrlDraft, setYoutubeUrlDraft] = useState('');
  const [youtubeCaptionDraft, setYoutubeCaptionDraft] = useState('');
  const [youtubeError, setYoutubeError] = useState<string | null>(null);

  // Text Link insertion state
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkTextDraft, setLinkTextDraft] = useState('');
  const [linkUrlDraft, setLinkUrlDraft] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [savedSelection, setSavedSelection] = useState<{
    start: number;
    end: number;
  } | null>(null);

  // Copy Box insertion state
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [copyTitleDraft, setCopyTitleDraft] = useState('');
  const [copyBodyDraft, setCopyBodyDraft] = useState('');
  const [copyError, setCopyError] = useState<string | null>(null);

  // Gemini in-editor writing assistant state
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [geminiMetaBusy, setGeminiMetaBusy] = useState(false);
  const [geminiWriteBusy, setGeminiWriteBusy] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [geminiMetaNotice, setGeminiMetaNotice] = useState<string | null>(null);
  const [geminiInstruction, setGeminiInstruction] = useState('');
  const [geminiWritingPreview, setGeminiWritingPreview] =
    useState<EditorWritingResult | null>(null);

  const charCount = content.replace(/\s+/g, '').length;
  const estMinutes = calculateReadingMinutes(content);
  const tocHeadings = useMemo(() => extractMarkdownHeadings(content), [content]);

  const livePreviewArticle = useMemo<Article>(
    () => ({
      id: existingArticle?.id ?? 'draft-preview',
      title: title.trim() || '記事タイトルがここに表示されます',
      subtitle: isMonthly ? subtitle.trim() : '',
      slug: slug.trim() || 'draft-preview',
      excerpt: excerpt.trim(),
      content:
        content || '*本文を入力するとここにリアルタイムでプレビューされます。*',
      category,
      coverImage,
      coverCaption,
      status: existingArticle?.status ?? 'draft',
      isFeatured,
      isMonthly,
      readingMinutes: estMinutes,
      tags,
      specs: specs.filter((s) => s.label.trim() && s.value.trim()),
      citations: citations.filter((c) => c.source.trim()),
      authorId: authorId || 'author',
      authorName: authorName.trim() || defaultAuthorName,
      publishedAt,
    }),
    [
      existingArticle?.id,
      existingArticle?.status,
      title,
      subtitle,
      slug,
      excerpt,
      content,
      category,
      coverImage,
      coverCaption,
      isFeatured,
      isMonthly,
      estMinutes,
      tags,
      specs,
      citations,
      authorId,
      authorName,
      defaultAuthorName,
      publishedAt,
    ],
  );

  const liveRelatedArticles = useMemo(() => {
    const pool = allArticles.filter((a) => a.id !== livePreviewArticle.id);
    const sameCat = pool.filter((a) => a.category === category);
    const others = pool.filter((a) => a.category !== category);
    return [...sameCat, ...others].slice(0, 3);
  }, [allArticles, livePreviewArticle.id, category]);

  const handleJumpToHeading = (heading: TocHeading) => {
    setActiveHeadingId(heading.id);

    const el = textareaRef.current;
    if (el) {
      const style = window.getComputedStyle(el);
      const mirror = document.createElement('div');
      mirror.style.position = 'absolute';
      mirror.style.visibility = 'hidden';
      mirror.style.pointerEvents = 'none';
      mirror.style.top = '0';
      mirror.style.left = '-9999px';
      mirror.style.boxSizing = 'border-box';
      mirror.style.width = `${el.clientWidth}px`;
      mirror.style.paddingTop = style.paddingTop;
      mirror.style.paddingRight = style.paddingRight;
      mirror.style.paddingBottom = '0px';
      mirror.style.paddingLeft = style.paddingLeft;
      mirror.style.fontFamily = style.fontFamily;
      mirror.style.fontSize = style.fontSize;
      mirror.style.fontWeight = style.fontWeight;
      mirror.style.lineHeight = style.lineHeight;
      mirror.style.letterSpacing = style.letterSpacing;
      mirror.style.whiteSpace = 'pre-wrap';
      mirror.style.wordBreak = 'break-word';
      mirror.textContent = content.slice(0, heading.charStart);

      document.body.appendChild(mirror);
      const paddingTop = parseFloat(style.paddingTop) || 0;
      const targetTop = Math.max(0, mirror.scrollHeight - paddingTop - 16);
      document.body.removeChild(mirror);

      el.focus();
      el.setSelectionRange(heading.charStart, heading.charEnd);
      el.scrollTop = targetTop;
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    const previewTarget = document.getElementById(`preview-${heading.id}`);
    if (previewTarget) {
      previewTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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

  const handleAddCitation = () => {
    if (citations.length >= ARTICLE_LIMITS.citationsMaxCount) return;
    setCitations([...citations, { source: '', url: '', quote: '' }]);
    setIsDirty(true);
  };

  const handleUpdateCitation = (
    idx: number,
    field: keyof ArticleCitation,
    val: string,
  ) => {
    const limit =
      field === 'source'
        ? ARTICLE_LIMITS.citationSourceMax
        : field === 'url'
          ? ARTICLE_LIMITS.citationUrlMax
          : ARTICLE_LIMITS.citationQuoteMax;
    const next = citations.map((item, i) =>
      i === idx ? { ...item, [field]: val.slice(0, limit) } : item,
    );
    setCitations(next);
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

  const insertDivider = () => {
    const el = textareaRef.current;
    const dividerSnippet = '\n\n---\n\n';
    if (!el) {
      setContent((prev) => `${prev.trimEnd()}${dividerSnippet}`);
      setIsDirty(true);
      return;
    }
    const end = el.selectionEnd ?? content.length;
    const before = content.slice(0, end).replace(/\n+$/, '');
    const after = content.slice(end).replace(/^\n+/, '');
    const prefix = before.length > 0 ? '\n\n' : '';
    const suffix = '\n\n';
    const next = `${before}${prefix}---${suffix}${after}`;
    setContent(next.slice(0, ARTICLE_LIMITS.contentMax));
    setIsDirty(true);
    requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + prefix.length + 3 + suffix.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const insertImageAtCursor = (src: string, rawCaption: string) => {
    const cleanAlt = rawCaption.replace(/[\[\]\n\r]/g, ' ').trim() || '画像';
    const snippet = `\n![${cleanAlt}](${src.trim()})\n`;
    insertMarkdown(snippet, 0);
  };

  const openImageModal = async (initialTab: ImageModalTab = 'upload') => {
    setImageError(null);
    setImageModalTab(initialTab);
    setIsImageModalOpen(true);
    if (initialTab === 'library' && recentMedia.length === 0) {
      await loadRecentMedia();
    }
  };

  const loadRecentMedia = async () => {
    setLoadingRecentMedia(true);
    try {
      const items = await fetchRecentMediaAdmin();
      setRecentMedia(items);
    } catch {
      // Non-blocking
    } finally {
      setLoadingRecentMedia(false);
    }
  };

  const handleUploadInlineFile = async (file: File, customAlt?: string) => {
    if (!authorId) {
      setImageError('画像をアップロードするにはログインが必要です。');
      return;
    }
    setImageError(null);
    setImageUploading(true);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        customAlt ?? imageAltDraft,
        authorId,
      );
      setRecentMedia((prev) => [uploaded, ...prev]);
      insertImageAtCursor(uploaded.refUrl, uploaded.alt);
      setImageAltDraft('');
      setIsImageModalOpen(false);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : '画像のアップロードに失敗しました。',
      );
    } finally {
      setImageUploading(false);
    }
  };

  const handleUploadCoverFile = async (file: File) => {
    if (!authorId) return;
    setCoverUploading(true);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        coverCaption || title || 'カバー写真',
        authorId,
      );
      setCoverImage(uploaded.refUrl);
      setRecentMedia((prev) => [uploaded, ...prev]);
      setIsDirty(true);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'カバー画像のアップロードに失敗しました。',
      );
    } finally {
      setCoverUploading(false);
    }
  };

  const handleInsertUrlImage = () => {
    const cleanUrl = imageUrlDraft.trim();
    if (!cleanUrl || !isSafeMediaOrWebUrl(cleanUrl)) {
      setImageError('https:// または http:// で始まる有効な画像URLを入力してください。');
      return;
    }
    insertImageAtCursor(cleanUrl, imageAltDraft);
    setImageUrlDraft('');
    setImageAltDraft('');
    setImageError(null);
    setIsImageModalOpen(false);
  };

  const previewYouTubeId = useMemo(
    () => extractYouTubeVideoId(youtubeUrlDraft),
    [youtubeUrlDraft],
  );

  const handleInsertYouTubeVideo = () => {
    const videoId = extractYouTubeVideoId(youtubeUrlDraft);
    if (!videoId) {
      setYoutubeError('有効なYouTubeのURL（youtube.com / youtu.be / Shorts）を入力してください。');
      return;
    }
    const cleanUrl = buildYouTubeWatchUrl(videoId);
    const cleanCaption = youtubeCaptionDraft.replace(/[\[\]\n\r]/g, ' ').trim();
    const snippet = cleanCaption
      ? `\n[${cleanCaption}](${cleanUrl})\n`
      : `\n${cleanUrl}\n`;
    insertMarkdown(snippet, 0);
    setYoutubeUrlDraft('');
    setYoutubeCaptionDraft('');
    setYoutubeError(null);
    setIsYouTubeModalOpen(false);
  };

  const replaceRangeWithText = (
    replacement: string,
    range: { start: number; end: number } | null,
  ) => {
    const el = textareaRef.current;
    const start = range?.start ?? el?.selectionStart ?? content.length;
    const end = range?.end ?? el?.selectionEnd ?? content.length;
    const next = content.slice(0, start) + replacement + content.slice(end);
    setContent(next.slice(0, ARTICLE_LIMITS.contentMax));
    setIsDirty(true);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = start + replacement.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const openLinkModal = () => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? content.length;
    const end = el?.selectionEnd ?? content.length;
    const selected = content.slice(start, end).replace(/[\n\r]+/g, ' ').trim();
    setSavedSelection({ start, end });
    setLinkTextDraft(selected);
    setLinkUrlDraft('');
    setLinkError(null);
    setIsLinkModalOpen(true);
  };

  const handleInsertTextLink = () => {
    const cleanText = linkTextDraft.replace(/[\[\]\n\r]/g, ' ').trim();
    const cleanUrl = linkUrlDraft.trim();
    if (!cleanText) {
      setLinkError('クリックする文字（表示テキスト）を入力してください。');
      return;
    }
    if (
      !cleanUrl ||
      !(
        cleanUrl.startsWith('https://') ||
        cleanUrl.startsWith('http://') ||
        cleanUrl.startsWith('/') ||
        cleanUrl.startsWith('#')
      )
    ) {
      setLinkError('https:// または http:// で始まる有効なURLを入力してください。');
      return;
    }
    replaceRangeWithText(`[${cleanText}](${cleanUrl})`, savedSelection);
    setSavedSelection(null);
    setLinkTextDraft('');
    setLinkUrlDraft('');
    setLinkError(null);
    setIsLinkModalOpen(false);
  };

  const openCopyModal = () => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? content.length;
    const end = el?.selectionEnd ?? content.length;
    const selected = content.slice(start, end).trim();
    setSavedSelection({ start, end });
    setCopyTitleDraft('');
    setCopyBodyDraft(selected);
    setCopyError(null);
    setIsCopyModalOpen(true);
  };

  const handleInsertCopyBox = () => {
    const cleanBody = copyBodyDraft.replace(/\r\n/g, '\n').trim();
    if (!cleanBody) {
      setCopyError('コピペできるようにするテキストを入力してください。');
      return;
    }
    const cleanTitle = copyTitleDraft.replace(/[\n\r]/g, ' ').trim();
    const inner = cleanTitle ? `@title: ${cleanTitle}\n${cleanBody}` : cleanBody;
    const snippet = `\n\`\`\`copy\n${inner}\n\`\`\`\n`;
    replaceRangeWithText(snippet, savedSelection);
    setSavedSelection(null);
    setCopyTitleDraft('');
    setCopyBodyDraft('');
    setCopyError(null);
    setIsCopyModalOpen(false);
  };

  const handleGeminiGenerateMetadata = async () => {
    setGeminiError(null);
    setGeminiMetaNotice(null);
    setGeminiMetaBusy(true);
    try {
      const res = await suggestEditorMetadata({
        title,
        category: category || 'その他',
        excerpt,
        content,
      });
      if (res.excerpt) {
        setExcerpt(res.excerpt.slice(0, ARTICLE_LIMITS.excerptMax));
      }
      if (res.slug && !existingArticle) {
        setSlug(sanitizeSlug(res.slug, 'post'));
        setSlugTouched(true);
      }
      if (Array.isArray(res.tags) && res.tags.length > 0) {
        setTags(
          res.tags
            .map((t) => t.trim().slice(0, ARTICLE_LIMITS.tagMaxLength))
            .filter(Boolean)
            .slice(0, ARTICLE_LIMITS.tagsMaxCount),
        );
      }
      if (Array.isArray(res.specs) && res.specs.length > 0) {
        setSpecs(
          res.specs
            .map((s) => ({
              label: s.label.trim().slice(0, ARTICLE_LIMITS.specLabelMax),
              value: s.value.trim().slice(0, ARTICLE_LIMITS.specValueMax),
            }))
            .filter((s) => s.label && s.value)
            .slice(0, ARTICLE_LIMITS.specsMaxCount),
        );
      }
      setIsDirty(true);
      setGeminiMetaNotice(
        '概要文・タグ・記事情報メモ（新規時はスラッグも）を自動反映しました。',
      );
    } catch (err) {
      setGeminiError(
        err instanceof Error ? err.message : 'メタ情報の自動生成に失敗しました。',
      );
    } finally {
      setGeminiMetaBusy(false);
    }
  };

  const handleGeminiGenerateWriting = async (customPrompt?: string) => {
    const promptToRun = (customPrompt ?? geminiInstruction).trim();
    if (!promptToRun) {
      setGeminiError('Gemini に頼みたい内容を選択または入力してください。');
      return;
    }
    setGeminiError(null);
    setGeminiWriteBusy(true);
    try {
      const res = await suggestEditorWriting({
        title,
        category: category || 'その他',
        content,
        instruction: promptToRun,
      });
      setGeminiWritingPreview(res);
    } catch (err) {
      setGeminiError(
        err instanceof Error ? err.message : '執筆案の生成に失敗しました。',
      );
    } finally {
      setGeminiWriteBusy(false);
    }
  };

  const handleInsertGeminiMarkdown = (mode: 'cursor' | 'append') => {
    if (!geminiWritingPreview?.markdown) return;
    const snippet = `\n${geminiWritingPreview.markdown.trim()}\n`;
    if (mode === 'append') {
      const next = `${content.trimEnd()}\n${snippet}`.slice(
        0,
        ARTICLE_LIMITS.contentMax,
      );
      setContent(next);
      setIsDirty(true);
    } else {
      insertMarkdown(snippet, 0);
    }
    setGeminiWritingPreview(null);
    setIsGeminiModalOpen(false);
  };

  const handleLoadStockIntoEditor = (stock: ArticleStock) => {
    setTitle(stock.title);
    if (!slugTouched) {
      setSlug(sanitizeSlug(stock.title, ''));
    }
    setCategory(stock.category);
    if (stock.content) {
      setContent(stock.content);
    }
    if (stock.tags.length > 0) {
      setTags(stock.tags);
    }
    if (stock.referenceUrl) {
      setCitations((prev) => {
        if (prev.some((c) => c.url === stock.referenceUrl)) return prev;
        return [
          ...prev,
          { source: stock.title, url: stock.referenceUrl, quote: '' },
        ].slice(0, ARTICLE_LIMITS.citationsMaxCount);
      });
    }
    setActiveStockId(stock.id);
    setIsDirty(true);
  };

  const handleInsertStockContent = (
    markdown: string,
    mode: 'cursor' | 'append',
  ) => {
    const snippet = `\n${markdown.trim()}\n`;
    if (mode === 'append') {
      setContent((prev) =>
        `${prev.trimEnd()}\n${snippet}`.slice(0, ARTICLE_LIMITS.contentMax),
      );
      setIsDirty(true);
    } else {
      insertMarkdown(snippet, 0);
    }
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
    const cleanedCitations = citations
      .map((c) => ({
        source: c.source.trim().slice(0, ARTICLE_LIMITS.citationSourceMax),
        url: c.url.trim().slice(0, ARTICLE_LIMITS.citationUrlMax),
        quote: c.quote.trim().slice(0, ARTICLE_LIMITS.citationQuoteMax),
      }))
      .filter((c) => c.source || c.url || c.quote);
    for (const item of cleanedCitations) {
      if (
        item.url &&
        !(item.url.startsWith('https://') || item.url.startsWith('http://'))
      ) {
        setValidationError(
          '引用・参考文献のURLは https:// または http:// で始まるURLを入力してください。',
        );
        return;
      }
    }
    await onSave(
      {
        title,
        subtitle: isMonthly ? subtitle.trim() : '',
        slug: slug || sanitizeSlug(title, 'post'),
        excerpt,
        content,
        category,
        coverImage,
        coverCaption,
        status: targetStatus,
        isFeatured,
        isMonthly,
        tags,
        specs: specs.filter((s) => s.label.trim() && s.value.trim()),
        citations: cleanedCitations,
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

            {onSaveStock && onDeleteStock && (
              <button
                type="button"
                onClick={() => setIsStockDrawerOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeStockId
                    ? 'border-[#1E40AF]/45 bg-[#1E40AF]/10 text-[#1E40AF] dark:border-[#93C5FD]/45 dark:bg-[#93C5FD]/15 dark:text-[#93C5FD] hover:bg-[#1E40AF]/15'
                    : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{activeStockId ? 'ストック編集（連携中）' : 'ストック'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setGeminiError(null);
                setGeminiMetaNotice(null);
                setIsGeminiModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1E40AF]/35 bg-[#1E40AF]/10 text-[#1E40AF] dark:border-[#93C5FD]/35 dark:bg-[#93C5FD]/10 dark:text-[#93C5FD] hover:bg-[#1E40AF]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gemini 執筆サポート</span>
            </button>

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

      {/* Full In-Site Preview vs Split/Write Workspace */}
      {paneMode === 'preview' ? (
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6 flex-1">
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 overflow-hidden bg-white text-[#222222] dark:bg-[#111110] dark:text-[#F2F0EB] shadow-sm flex flex-col">
            <Header
              siteName={siteSettings.siteName}
              activeCategory={category || 'すべて'}
              route={{ view: 'article', articleId: livePreviewArticle.id }}
              isSearchOpen={false}
              onSelectCategory={() => setPaneMode('split')}
              onToggleSearch={() => {}}
              onOpenContact={() => {}}
            />
            <SiteAnnouncementBar siteSettings={siteSettings} />
            <ArticleDetailView
              showScrollProgress={false}
              settings={siteSettings}
              article={livePreviewArticle}
              allArticles={allArticles.length > 0 ? allArticles : [livePreviewArticle]}
              relatedArticles={liveRelatedArticles}
              isBookmarked={false}
              likeCount={0}
              isLiked={false}
              onBack={() => setPaneMode('split')}
              onSelectCategory={() => {}}
              onOpenArticle={() => {}}
              onToggleBookmark={() => {}}
            />
            <SiteFooter
              siteSettings={siteSettings}
              onSelectCategory={() => {}}
              onOpenContact={() => {}}
            />
          </div>
        </div>
      ) : (
      <div
        className={`max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex-1 grid gap-8 ${
          paneMode === 'split'
            ? 'grid-cols-1 lg:grid-cols-12'
            : 'grid-cols-1 max-w-4xl'
        }`}
      >
        {/* Left: Form & Markdown Editor */}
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

              {isMonthly && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="editor-subtitle"
                      className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                    >
                      サブタイトル（月刊記事・任意）
                    </label>
                    <span className="text-[11px] font-mono-tabular text-stone-400">
                      {subtitle.length}/{ARTICLE_LIMITS.subtitleMax}
                    </span>
                  </div>
                  <input
                    id="editor-subtitle"
                    type="text"
                    value={subtitle}
                    onChange={(e) => {
                      setSubtitle(
                        e.target.value.slice(0, ARTICLE_LIMITS.subtitleMax),
                      );
                      setIsDirty(true);
                    }}
                    placeholder="例：2026年12月号・今年買ってよかったもの特集"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="editor-category"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                  >
                    {isMonthly ? 'カテゴリー（月刊のため任意）' : 'カテゴリー'}
                  </label>
                  <select
                    id="editor-category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as ArticleCategoryValue);
                      setIsDirty(true);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                  >
                    {isMonthly && (
                      <option value="">指定なし（幅広いテーマ）</option>
                    )}
                    {ARTICLE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {isMonthly && (
                    <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                      月刊記事はカテゴリーを選ばずに投稿できます。
                    </p>
                  )}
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

              <div className="pt-1 space-y-2.5">
                <label className="flex items-center gap-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => {
                      setIsFeatured(e.target.checked);
                      setIsDirty(true);
                    }}
                    className="w-4 h-4 accent-[#1E40AF] rounded shrink-0"
                  />
                  <span>トップページの注目記事（リードストーリー）として表示する</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isMonthly}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIsMonthly(next);
                      if (next && (!existingArticle || !category)) {
                        setCategory('');
                      } else if (!next && !category) {
                        setCategory('Apple製品');
                      }
                      setIsDirty(true);
                    }}
                    className="w-4 h-4 accent-[#1E40AF] rounded shrink-0"
                  />
                  <span>月刊スペースに掲載する（ホームのデジタル本の下に表示・カテゴリ選択不要）</span>
                </label>
              </div>
            </div>

            {/* Cover Image Selector */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  カバー写真（ギャラリーから選択・アップロード・URL指定）
                </span>
                <div>
                  <input
                    ref={coverFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleUploadCoverFile(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={coverUploading}
                    onClick={() => coverFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{coverUploading ? 'アップロード中...' : '画像をアップロード'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
                      className={`aspect-video rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 border-2 transition-all cursor-pointer ${
                        selected
                          ? 'border-[#1E40AF] ring-2 ring-[#1E40AF]/25'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={resolveStaticAssetUrl(preset.src)}
                        alt={preset.label}
                        className="w-full h-full object-contain"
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
                    onClick={insertDivider}
                    title="カーソル位置に区切り線（---）を挿入"
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-stone-200/70 dark:hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SeparatorHorizontal className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">区切り線</span>
                  </button>
                  <button
                    type="button"
                    onClick={openLinkModal}
                    title="選択した文字やカーソル位置にURLリンクを設定"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>リンク</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCopyModal}
                    title="読者がワンクリックでコピペできる枠を挿入"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>コピペ枠</span>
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
                    <span className="hidden sm:inline">コード枠</span>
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
                  <button
                    type="button"
                    onClick={() => void openImageModal('upload')}
                    title="カーソル位置に画像を挿入"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-[#1E40AF]/10 text-[#1E40AF] dark:bg-[#93C5FD]/15 dark:text-[#93C5FD] hover:bg-[#1E40AF]/20 dark:hover:bg-[#93C5FD]/25 transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>画像を挿入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setYoutubeError(null);
                      setIsYouTubeModalOpen(true);
                    }}
                    title="カーソル位置にYouTube動画を挿入"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    <span>YouTube</span>
                  </button>
                </div>

                <span className="text-[11px] font-mono-tabular text-stone-500">
                  {charCount.toLocaleString()}文字 · 約{estMinutes}分
                </span>
              </div>

              {/* Interactive Editor Table of Contents */}
              <div className="border-b border-stone-200 dark:border-stone-800 bg-stone-50/40 dark:bg-stone-900/30">
                <button
                  type="button"
                  onClick={() => setIsTocOpen((prev) => !prev)}
                  className="w-full px-4 py-2 flex items-center justify-between text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100/70 dark:hover:bg-stone-800/50 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ListOrdered className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
                    <span>目次（小見出しへジャンプ）</span>
                    <span className="font-mono-tabular text-stone-400 dark:text-stone-500">
                      ({tocHeadings.length})
                    </span>
                  </span>
                  {isTocOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-stone-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                  )}
                </button>

                {isTocOpen && (
                  <div className="px-4 pb-3 pt-1">
                    {tocHeadings.length === 0 ? (
                      <p className="text-[11px] text-stone-400 dark:text-stone-500">
                        本文に「## 見出し」や「### 小見出し」を追加すると、ここにクリックして飛べる目次が表示されます。
                      </p>
                    ) : (
                      <nav
                        aria-label="編集中の目次"
                        className="max-h-40 overflow-y-auto space-y-0.5 pr-1"
                      >
                        {tocHeadings.map((h) => {
                          const isActive = activeHeadingId === h.id;
                          return (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() => handleJumpToHeading(h)}
                              className={`w-full text-left py-1 px-2 rounded text-xs transition-colors flex items-baseline gap-2 cursor-pointer ${
                                h.level === 3 ? 'pl-5' : ''
                              } ${
                                isActive
                                  ? 'bg-[#1E40AF]/10 text-[#1E40AF] dark:bg-[#93C5FD]/15 dark:text-[#93C5FD] font-semibold'
                                  : 'text-stone-700 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800/70'
                              }`}
                            >
                              <span className="font-mono-tabular text-[10px] text-stone-400 dark:text-stone-500 shrink-0">
                                {h.level === 2 ? 'H2' : 'H3'}
                              </span>
                              <span className="truncate">{h.text}</span>
                            </button>
                          );
                        })}
                      </nav>
                    )}
                  </div>
                )}
              </div>

              <div
                className={`relative ${
                  isDragOverBody
                    ? 'ring-2 ring-inset ring-[#1E40AF] bg-[#1E40AF]/5'
                    : ''
                }`}
                onDragOver={(e) => {
                  if (e.dataTransfer?.types?.includes('Files')) {
                    e.preventDefault();
                    setIsDragOverBody(true);
                  }
                }}
                onDragLeave={() => setIsDragOverBody(false)}
                onDrop={(e) => {
                  setIsDragOverBody(false);
                  const file = e.dataTransfer?.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    e.preventDefault();
                    void handleUploadInlineFile(file);
                  }
                }}
              >
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value.slice(0, ARTICLE_LIMITS.contentMax));
                    setIsDirty(true);
                  }}
                  onPaste={(e) => {
                    const items = Array.from(e.clipboardData?.items ?? []);
                    const imageItem = items.find((item) =>
                      item.type.startsWith('image/'),
                    );
                    if (imageItem) {
                      const file = imageItem.getAsFile();
                      if (file) {
                        e.preventDefault();
                        void handleUploadInlineFile(file);
                      }
                    }
                  }}
                  rows={18}
                  aria-label="記事本文 Markdown"
                  placeholder="Markdown形式で記事本文を執筆します...（画像の貼り付けやドラッグ＆ドロップにも対応）"
                  className="w-full p-5 text-sm leading-relaxed font-mono bg-transparent text-[#161614] dark:text-[#F2F0EB] focus:outline-none resize-y"
                />
                {imageUploading && (
                  <div className="px-4 py-2 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/70 text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                    画像を圧縮してアップロードしています...
                  </div>
                )}
              </div>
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

            {/* Optional Bottom Citations */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    引用・参考文献（任意・最大{ARTICLE_LIMITS.citationsMaxCount}件）
                  </span>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    入力した項目がある場合のみ、記事ページの一番下に出典・引用欄が表示されます。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddCitation}
                  disabled={citations.length >= ARTICLE_LIMITS.citationsMaxCount}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>引用を追加</span>
                </button>
              </div>

              {citations.length === 0 ? (
                <p className="text-xs text-stone-400">
                  公式サイト、プレスリリース、参考記事、書籍などを必要に応じて登録できます。
                </p>
              ) : (
                <div className="space-y-3">
                  {citations.map((citation, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/50 dark:bg-stone-900/40 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-tabular text-stone-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCitations(citations.filter((_, i) => i !== idx));
                            setIsDirty(true);
                          }}
                          aria-label={`引用 ${idx + 1} を削除`}
                          className="p-1 text-stone-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={citation.source}
                          onChange={(e) =>
                            handleUpdateCitation(idx, 'source', e.target.value)
                          }
                          placeholder="出典・引用元名（例: Apple 公式サイト）"
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                        />
                        <input
                          type="url"
                          value={citation.url}
                          onChange={(e) =>
                            handleUpdateCitation(idx, 'url', e.target.value)
                          }
                          placeholder="引用元URL（任意: https://...）"
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                        />
                      </div>

                      <textarea
                        rows={2}
                        value={citation.quote}
                        onChange={(e) =>
                          handleUpdateCitation(idx, 'quote', e.target.value)
                        }
                        placeholder="引用文や補足メモ（任意）"
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 resize-y"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        {/* Right: Live Editorial Preview */}
        {paneMode === 'split' && (
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6 sm:p-10 overflow-y-auto lg:col-span-6 lg:max-h-[calc(100vh-9rem)] lg:sticky lg:top-32">
            <p className="text-[11px] font-medium text-stone-400 mb-4">
              ライブプレビュー
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                {category || (isMonthly ? '月刊' : 'Apple製品')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{publishedAt}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">約{estMinutes}分</span>
            </div>

            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold leading-snug mt-3 text-balance text-[#161614] dark:text-[#F2F0EB]">
              {title || '記事タイトルがここに表示されます'}
            </h2>

            {isMonthly && subtitle.trim() && (
              <p className="mt-2 text-sm sm:text-base font-medium text-stone-500 dark:text-stone-400">
                {subtitle}
              </p>
            )}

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

            {tocHeadings.length > 0 && (
              <div className="my-6 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 p-4">
                <div className="flex items-center gap-2 pb-2 border-b border-stone-200/70 dark:border-stone-800/70">
                  <ListOrdered className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
                  <span className="text-xs font-bold tracking-wider text-[#161614] dark:text-[#F2F0EB]">
                    目次
                  </span>
                </div>
                <nav aria-label="プレビュー目次" className="mt-2.5 space-y-1">
                  {tocHeadings.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleJumpToHeading(h)}
                      className={`block w-full text-left text-xs leading-relaxed hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer ${
                        h.level === 3
                          ? 'pl-3.5 text-stone-500 dark:text-stone-400'
                          : 'font-medium text-stone-700 dark:text-stone-200'
                      }`}
                    >
                      {h.text}
                    </button>
                  ))}
                </nav>
              </div>
            )}

            <MarkdownBody
              content={
                content || '*本文を入力するとここにリアルタイムでプレビューされます。*'
              }
              headingIdPrefix="preview-sec"
              headingScrollMarginClass="scroll-mt-6"
              withCopyButton
            />
            <ArticleCitations citations={citations} />
          </div>
        )}
      </div>
      )}

      {/* Inline Image Insertion Modal */}
      {isImageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="insert-image-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-xl w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h2
                id="insert-image-modal-title"
                className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]"
              >
                記事の途中に画像を挿入
              </h2>
              <button
                type="button"
                onClick={() => setIsImageModalOpen(false)}
                aria-label="閉じる"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Tabs */}
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    setImageError(null);
                    setImageModalTab('upload');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    imageModalTab === 'upload'
                      ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>ファイルを選択</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImageError(null);
                    setImageModalTab('url');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    imageModalTab === 'url'
                      ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>URLから挿入</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImageError(null);
                    setImageModalTab('library');
                    if (recentMedia.length === 0) {
                      void loadRecentMedia();
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    imageModalTab === 'library'
                      ? 'bg-white dark:bg-stone-800 text-[#161614] dark:text-[#F2F0EB] shadow-xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>保存済み・ギャラリー</span>
                </button>
              </div>

              {/* Optional Caption */}
              {imageModalTab !== 'library' && (
                <div>
                  <label
                    htmlFor="inline-image-alt"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                  >
                    画像の説明・キャプション（任意）
                  </label>
                  <input
                    id="inline-image-alt"
                    type="text"
                    value={imageAltDraft}
                    onChange={(e) => setImageAltDraft(e.target.value.slice(0, 140))}
                    placeholder="例：MacBook Proのポート構成（右側面）"
                    className="w-full px-3.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                  />
                </div>
              )}

              {imageError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {imageError}
                </div>
              )}

              {/* Tab 1: Upload */}
              {imageModalTab === 'upload' && (
                <div className="space-y-3">
                  <input
                    ref={inlineFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleUploadInlineFile(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={imageUploading}
                    onClick={() => inlineFileInputRef.current?.click()}
                    className="w-full py-10 px-6 rounded-xl border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-[#1E40AF] dark:hover:border-[#93C5FD] bg-stone-50/70 dark:bg-stone-900/40 flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-6 h-6 text-[#1E40AF] dark:text-[#93C5FD]" />
                    <span className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB]">
                      {imageUploading
                        ? '画像を圧縮して保存中...'
                        : 'クリックして画像を選択（JPEG / PNG / WebP / GIF）'}
                    </span>
                    <span className="text-xs text-stone-500 dark:text-stone-400">
                      自動でブログ向けに軽量化され、カーソル位置に挿入されます
                    </span>
                  </button>
                </div>
              )}

              {/* Tab 2: URL */}
              {imageModalTab === 'url' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="inline-image-url"
                      className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                    >
                      画像URL
                    </label>
                    <input
                      id="inline-image-url"
                      type="url"
                      value={imageUrlDraft}
                      onChange={(e) => setImageUrlDraft(e.target.value)}
                      placeholder="https://example.com/photo.jpg"
                      className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleInsertUrlImage}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>記事に挿入する</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 3: Library & Gallery */}
              {imageModalTab === 'library' && (
                <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                  {loadingRecentMedia ? (
                    <p className="text-xs text-stone-500 py-4 text-center">
                      アップロード済み画像を読み込み中...
                    </p>
                  ) : (
                    recentMedia.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-stone-600 dark:text-stone-300 mb-2">
                          アップロード済みの画像
                        </p>
                        <div className="grid grid-cols-3 gap-2.5">
                          {recentMedia.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                insertImageAtCursor(
                                  item.refUrl,
                                  imageAltDraft || item.alt,
                                );
                                setImageAltDraft('');
                                setIsImageModalOpen(false);
                              }}
                              className="group text-left rounded-lg overflow-hidden border border-stone-200 dark:border-stone-800 hover:border-[#1E40AF] transition-colors cursor-pointer"
                            >
                              <div className="aspect-video bg-stone-100 dark:bg-stone-900 overflow-hidden">
                                <img
                                  src={item.dataUrl}
                                  alt={item.alt}
                                  className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                                />
                              </div>
                              <p className="p-1.5 text-[11px] truncate text-stone-600 dark:text-stone-300">
                                {item.alt || '画像'}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  )}

                  <div>
                    <p className="text-xs font-semibold text-stone-600 dark:text-stone-300 mb-2">
                      標準ギャラリー
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {CURATED_COVER_GALLERY.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            insertImageAtCursor(
                              preset.src,
                              imageAltDraft || preset.label,
                            );
                            setImageAltDraft('');
                            setIsImageModalOpen(false);
                          }}
                          className="group text-left rounded-lg overflow-hidden border border-stone-200 dark:border-stone-800 hover:border-[#1E40AF] transition-colors cursor-pointer"
                        >
                          <div className="aspect-video bg-stone-100 dark:bg-stone-900 overflow-hidden">
                            <img
                              src={resolveStaticAssetUrl(preset.src)}
                              alt={preset.label}
                              className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                            />
                          </div>
                          <p className="p-1.5 text-[11px] truncate text-stone-600 dark:text-stone-300">
                            {preset.label}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* YouTube Video Insertion Modal */}
      {isYouTubeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="insert-youtube-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h2
                id="insert-youtube-modal-title"
                className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]"
              >
                YouTube動画を記事に挿入
              </h2>
              <button
                type="button"
                onClick={() => setIsYouTubeModalOpen(false)}
                aria-label="閉じる"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                YouTubeのURLを貼ると、ブログの雰囲気に馴染むシンプルな16:9フレーム（クリック再生式）で表示されます。本文にURLをそのまま1行貼るだけでも自動変換されます。
              </p>

              {youtubeError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {youtubeError}
                </div>
              )}

              <div>
                <label
                  htmlFor="inline-youtube-url"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  YouTube動画URL
                </label>
                <input
                  id="inline-youtube-url"
                  type="url"
                  value={youtubeUrlDraft}
                  onChange={(e) => {
                    setYoutubeUrlDraft(e.target.value);
                    setYoutubeError(null);
                  }}
                  placeholder="https://www.youtube.com/watch?v=... または https://youtu.be/..."
                  className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="inline-youtube-caption"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  動画タイトル・キャプション（任意）
                </label>
                <input
                  id="inline-youtube-caption"
                  type="text"
                  value={youtubeCaptionDraft}
                  onChange={(e) => setYoutubeCaptionDraft(e.target.value.slice(0, 120))}
                  placeholder="例：M4 MacBook Proの実際の作業音と使用感"
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                />
              </div>

              {previewYouTubeId && (
                <div className="rounded-lg overflow-hidden border border-stone-200 dark:border-stone-800 aspect-video bg-stone-100 dark:bg-stone-900">
                  <img
                    src={buildYouTubeThumbnailUrl(previewYouTubeId, 'hqdefault')}
                    alt="YouTubeプレビュー"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsYouTubeModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleInsertYouTubeVideo}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  <Youtube className="w-3.5 h-3.5" />
                  <span>記事に挿入する</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Text Link Insertion Modal */}
      {isLinkModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="insert-link-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h2
                id="insert-link-modal-title"
                className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]"
              >
                特定の文字にURLリンクを設定
              </h2>
              <button
                type="button"
                onClick={() => setIsLinkModalOpen(false)}
                aria-label="閉じる"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                読者が指定の文字を押すと、設定したURLに新しいタブで飛べるようになります（本文で文字を選択してから押すと自動入力されます）。
              </p>

              {linkError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {linkError}
                </div>
              )}

              <div>
                <label
                  htmlFor="inline-link-text"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  押せるようにする文字（表示テキスト）
                </label>
                <input
                  id="inline-link-text"
                  type="text"
                  value={linkTextDraft}
                  onChange={(e) => {
                    setLinkTextDraft(e.target.value);
                    setLinkError(null);
                  }}
                  placeholder="例：Amazonで見る / 公式ページはこちら"
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="inline-link-url"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  移動先URL
                </label>
                <input
                  id="inline-link-url"
                  type="url"
                  value={linkUrlDraft}
                  onChange={(e) => {
                    setLinkUrlDraft(e.target.value);
                    setLinkError(null);
                  }}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                />
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLinkModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleInsertTextLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>リンクを挿入する</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1-Click Copy Box Insertion Modal */}
      {isCopyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="insert-copy-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
              <h2
                id="insert-copy-modal-title"
                className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]"
              >
                ワンクリックコピペ枠を挿入
              </h2>
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                aria-label="閉じる"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                読者がボタンを押すだけで即座にコピーできる専用の枠を、記事内の好きな場所に作成します（プロンプト・コマンド・クーポンコード・定型文などに便利です）。
              </p>

              {copyError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {copyError}
                </div>
              )}

              <div>
                <label
                  htmlFor="inline-copy-title"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  枠のラベル（任意）
                </label>
                <input
                  id="inline-copy-title"
                  type="text"
                  value={copyTitleDraft}
                  onChange={(e) => setCopyTitleDraft(e.target.value.slice(0, 60))}
                  placeholder="未入力時は「こちらをコピーしてお使いください」と表示"
                  className="w-full px-3.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                />
              </div>

              <div>
                <label
                  htmlFor="inline-copy-body"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5"
                >
                  コピペしてもらう内容
                </label>
                <textarea
                  id="inline-copy-body"
                  rows={4}
                  value={copyBodyDraft}
                  onChange={(e) => {
                    setCopyBodyDraft(e.target.value);
                    setCopyError(null);
                  }}
                  placeholder="コピーボタンで読者がそのままコピーできる文字や文章を入力..."
                  className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                />
              </div>

              <div className="pt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCopyModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={handleInsertCopyBox}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>コピペ枠を挿入する</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gemini Writing & Metadata Support Modal */}
      {isGeminiModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gemini-editor-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-2xl w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] overflow-hidden shadow-xl max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
                <h2
                  id="gemini-editor-modal-title"
                  className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]"
                >
                  Gemini 執筆サポート
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsGeminiModalOpen(false)}
                aria-label="閉じる"
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto">
              {geminiError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {geminiError}
                </div>
              )}

              {/* Part 1: Auto-fill Metadata */}
              <div className="rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold text-[#161614] dark:text-[#F2F0EB]">
                      1. 概要文・タグ・記事メモを自動生成
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                      現在のタイトルと本文から、リード文・タグ・記事情報メモを一括作成して入力欄へ反映します。
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={geminiMetaBusy || geminiWriteBusy}
                    onClick={handleGeminiGenerateMetadata}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {geminiMetaBusy ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>生成中...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>概要・タグを自動入力</span>
                      </>
                    )}
                  </button>
                </div>

                {geminiMetaNotice && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    {geminiMetaNotice}
                  </p>
                )}
              </div>

              {/* Part 2: Writing & Section Assistance */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-semibold text-[#161614] dark:text-[#F2F0EB]">
                    2. 本文の追記・見出し構成・コピペ枠案を作成
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    目的を選ぶか、やりたいことを自由に入力して本文用のMarkdownを作成できます。
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      label: '見出し構成(H2)を追加',
                      prompt:
                        'この記事のタイトルと流れに合う実用的なH2・H3見出し構成と各セクションの書き出しメモを作成してください。',
                    },
                    {
                      label: 'まとめセクションを作成',
                      prompt:
                        'これまでの本文を踏まえて、読者の行動につながる落ち着いた「まとめ」セクション（## まとめ）を作成してください。',
                    },
                    {
                      label: 'コピペ枠のサンプルを作成',
                      prompt:
                        '記事テーマに合わせて読者がすぐ使えるプロンプト・設定例・コマンドなどを ```copy フェンスのコピペ枠形式で1つ作成してください。',
                    },
                    {
                      label: '比較表を追加',
                      prompt:
                        '記事内容の整理や製品比較に役立つ見やすいMarkdown比較表と短い解説を作成してください。',
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={geminiWriteBusy}
                      onClick={() => {
                        setGeminiInstruction(preset.prompt);
                        void handleGeminiGenerateWriting(preset.prompt);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={geminiInstruction}
                    onChange={(e) => setGeminiInstruction(e.target.value.slice(0, 600))}
                    placeholder="例：M4とM3の選び分けセクションを書いて / メリット・注意点を整理して"
                    className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/60 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                  />
                  <button
                    type="button"
                    disabled={geminiWriteBusy || geminiMetaBusy}
                    onClick={() => void handleGeminiGenerateWriting()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {geminiWriteBusy ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>生成中...</span>
                      </>
                    ) : (
                      <span>文章案を作成</span>
                    )}
                  </button>
                </div>

                {geminiWritingPreview && (
                  <div className="mt-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/50 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-stone-200/80 dark:border-stone-800 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        {geminiWritingPreview.summary || 'Gemini による生成案'}
                      </span>
                    </div>
                    <pre className="p-4 text-xs font-mono-tabular whitespace-pre-wrap break-words max-h-60 overflow-y-auto text-[#161614] dark:text-[#F2F0EB]">
                      {geminiWritingPreview.markdown}
                    </pre>
                    <div className="px-4 py-3 border-t border-stone-200/80 dark:border-stone-800 flex flex-wrap justify-end gap-2 bg-white/70 dark:bg-[#181816]">
                      <button
                        type="button"
                        onClick={() => handleInsertGeminiMarkdown('cursor')}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                      >
                        カーソル位置に挿入
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInsertGeminiMarkdown('append')}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] cursor-pointer"
                      >
                        本文の末尾に追加
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {onSaveStock && onDeleteStock && (
        <EditorStockDrawer
          isOpen={isStockDrawerOpen}
          stocks={stocks}
          activeStockId={activeStockId}
          editorSnapshot={{
            title,
            category: category || 'その他',
            content,
            tags,
            referenceUrl: citations.find((c) => c.url.trim())?.url.trim() ?? '',
          }}
          onClose={() => setIsStockDrawerOpen(false)}
          onChangeActiveStockId={setActiveStockId}
          onSaveStock={onSaveStock}
          onDeleteStock={onDeleteStock}
          onLoadStockIntoEditor={handleLoadStockIntoEditor}
          onInsertStockContent={handleInsertStockContent}
        />
      )}
    </div>
  );
}

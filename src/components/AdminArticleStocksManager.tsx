import { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FilePlus2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  ARTICLE_STOCK_LIMITS,
  ARTICLE_STOCK_STATUS_LABELS,
  type ArticleCategory,
  type ArticleStock,
  type ArticleStockFormInput,
  type ArticleStockStatus,
} from '../types/blog';

interface AdminArticleStocksManagerProps {
  stocks: ArticleStock[];
  isLoading: boolean;
  actionBusyId: string | null;
  onSaveStock: (
    input: ArticleStockFormInput,
    existingId?: string,
  ) => Promise<void>;
  onUpdateStockStatus: (
    id: string,
    status: ArticleStockStatus,
  ) => Promise<void>;
  onDeleteStock: (id: string) => Promise<void>;
  onPromoteToDraft: (stock: ArticleStock) => void;
}

const EMPTY_FORM: ArticleStockFormInput = {
  title: '',
  category: 'ガジェット',
  content: '',
  referenceUrl: '',
  tags: [],
  status: 'idea',
};

const STOCK_STATUS_ORDER: ArticleStockStatus[] = ['idea', 'writing', 'ready'];

function formatDate(ms?: number): string {
  if (!ms) return '';
  try {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

function getStatusBadgeClass(status: ArticleStockStatus): string {
  if (status === 'ready') {
    return 'text-emerald-700 dark:text-emerald-400';
  }
  if (status === 'writing') {
    return 'text-[#1E40AF] dark:text-[#93C5FD]';
  }
  return 'text-amber-700 dark:text-amber-400';
}

export function AdminArticleStocksManager({
  stocks,
  isLoading,
  actionBusyId,
  onSaveStock,
  onUpdateStockStatus,
  onDeleteStock,
  onPromoteToDraft,
}: AdminArticleStocksManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ArticleStockFormInput>(EMPTY_FORM);
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | ArticleStockStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ArticleCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ArticleStock | null>(null);

  const counts = useMemo(() => {
    let idea = 0;
    let writing = 0;
    let ready = 0;
    for (const s of stocks) {
      if (s.status === 'idea') idea += 1;
      else if (s.status === 'writing') writing += 1;
      else if (s.status === 'ready') ready += 1;
    }
    return { idea, writing, ready };
  }, [stocks]);

  const filteredStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stocks.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [stocks, statusFilter, categoryFilter, searchQuery]);

  const parseTags = (raw: string): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const part of raw.split(/[,、]/)) {
      const tag = part.trim().slice(0, ARTICLE_STOCK_LIMITS.tagMaxLength);
      if (!tag || seen.has(tag)) continue;
      seen.add(tag);
      result.push(tag);
      if (result.length >= ARTICLE_STOCK_LIMITS.tagsMaxCount) break;
    }
    return result;
  };

  const handleStartEdit = (item: ArticleStock) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      content: item.content,
      referenceUrl: item.referenceUrl,
      tags: item.tags,
      status: item.status,
    });
    setTagsInput(item.tags.join(', '));
    setFormError(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setTagsInput('');
    setFormError(null);
  };

  const handleCopyContent = async (item: ArticleStock) => {
    const text = item.content || item.title;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const title = form.title.trim();
    if (!title) {
      setFormError('ストックのタイトルを入力してください。');
      return;
    }
    const refUrl = form.referenceUrl.trim();
    if (
      refUrl &&
      !(refUrl.startsWith('https://') || refUrl.startsWith('http://'))
    ) {
      setFormError('参考URLは https:// または http:// から始まるURLを入力してください。');
      return;
    }

    setSaving(true);
    try {
      await onSaveStock(
        {
          title,
          category: form.category,
          content: form.content.trim(),
          referenceUrl: refUrl,
          tags: parseTags(tagsInput),
          status: form.status,
        },
        editingId ?? undefined,
      );
      setEditingId(null);
      setForm(EMPTY_FORM);
      setTagsInput('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'ストックの保存に失敗しました。時間をおいて再度お試しください。',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Compose / Edit Stock Form */}
      <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-stone-200/80 dark:border-stone-800/80">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
            <h2 className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]">
              {editingId ? 'ストックを編集' : '記事内容をストック'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>キャンセル</span>
            </button>
          )}
        </div>

        <p className="mt-3 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
          公開前の記事ネタ・構成案・下書きメモを管理者専用で保存できます。いつでもワンクリックで記事エディタへ下書き作成できます。
        </p>

        {formError && (
          <div className="mt-3 p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="stock-title"
                className="text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                タイトル・ネタ名（必須）
              </label>
              <span className="text-[11px] font-mono-tabular text-stone-400">
                {form.title.length}/{ARTICLE_STOCK_LIMITS.titleMax}
              </span>
            </div>
            <input
              id="stock-title"
              type="text"
              required
              value={form.title}
              onChange={(e) =>
                setForm({
                  ...form,
                  title: e.target.value.slice(0, ARTICLE_STOCK_LIMITS.titleMax),
                })
              }
              placeholder="例：MacBook Air M4 1ヶ月長期レビュー構成案"
              className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="stock-category"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                カテゴリー
              </label>
              <select
                id="stock-category"
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ArticleCategory,
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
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
                htmlFor="stock-status"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                ステータス
              </label>
              <select
                id="stock-status"
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ArticleStockStatus,
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
              >
                {STOCK_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {ARTICLE_STOCK_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="stock-content"
                className="text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                本文メモ・構成案（Markdown対応）
              </label>
              <span className="text-[11px] font-mono-tabular text-stone-400">
                {form.content.length.toLocaleString()}文字
              </span>
            </div>
            <textarea
              id="stock-content"
              rows={9}
              value={form.content}
              onChange={(e) =>
                setForm({
                  ...form,
                  content: e.target.value.slice(
                    0,
                    ARTICLE_STOCK_LIMITS.contentMax,
                  ),
                })
              }
              placeholder={`## 導入\n読者の悩みを簡潔に書く\n\n## ポイント\n- 良かった点\n- 気になった点\n\n## まとめ`}
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] leading-relaxed focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <label
              htmlFor="stock-tags"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
            >
              タグ（カンマ区切り・最大{ARTICLE_STOCK_LIMITS.tagsMaxCount}個）
            </label>
            <input
              id="stock-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="例：MacBook, レビュー, デスク環境"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <label
              htmlFor="stock-reference-url"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
            >
              参考URL（任意）
            </label>
            <input
              id="stock-reference-url"
              type="url"
              value={form.referenceUrl}
              onChange={(e) =>
                setForm({
                  ...form,
                  referenceUrl: e.target.value.slice(
                    0,
                    ARTICLE_STOCK_LIMITS.referenceUrlMax,
                  ),
                })
              }
              placeholder="https://..."
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {editingId ? (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? '更新中...' : 'ストックを更新する'}</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>{saving ? '保存中...' : 'ストックに保存する'}</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Right: Stock List & Filters */}
      <div className="lg:col-span-7 space-y-4">
        {/* Status Summary Strip & Filter Controls */}
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                すべて ({stocks.length})
              </button>
              {STOCK_STATUS_ORDER.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#1E40AF] text-white'
                      : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {ARTICLE_STOCK_STATUS_LABELS[st]} ({counts[st]})
                </button>
              ))}
            </div>

            <select
              aria-label="カテゴリーで絞り込み"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ArticleCategory)
              }
              className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-stone-700 dark:text-stone-200"
            >
              <option value="all">全カテゴリー</option>
              {ARTICLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ストックのタイトル・本文・タグで検索..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>
        </div>

        {/* Stock Items */}
        <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] divide-y divide-stone-200/80 dark:divide-stone-800/80 overflow-hidden">
          {isLoading ? (
            <div className="p-10 text-center text-xs text-stone-500">
              記事ストックを読み込んでいます...
            </div>
          ) : filteredStocks.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Bookmark className="w-6 h-6 text-stone-300 dark:text-stone-600 mx-auto" />
              <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
                {stocks.length === 0
                  ? 'まだストックはありません'
                  : '条件に一致するストックがありません'}
              </p>
              <p className="text-xs text-stone-400 dark:text-stone-500">
                {stocks.length === 0
                  ? '左のフォームから記事ネタや構成案、下書きメモを保存しておけます。'
                  : '検索条件やステータス絞り込みを変更してみてください。'}
              </p>
            </div>
          ) : (
            filteredStocks.map((item) => {
              const isBusy = actionBusyId === item.id;
              const isExpanded = expandedId === item.id;
              const hasLongContent = item.content.length > 140 || item.content.includes('\n');
              const dateLabel = formatDate(item.updatedAtMs ?? item.createdAtMs);

              return (
                <article
                  key={item.id}
                  className="p-4 sm:p-5 space-y-3 hover:bg-stone-50/70 dark:hover:bg-stone-900/40 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className={`font-semibold ${getStatusBadgeClass(item.status)}`}>
                          {ARTICLE_STOCK_STATUS_LABELS[item.status]}
                        </span>
                        <span aria-hidden="true" className="text-stone-300">
                          ·
                        </span>
                        <span className="text-stone-500 dark:text-stone-400">
                          {item.category}
                        </span>
                        {dateLabel && (
                          <>
                            <span aria-hidden="true" className="text-stone-300">
                              ·
                            </span>
                            <span className="font-mono-tabular text-stone-400">
                              {dateLabel}
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB] leading-snug">
                        {item.title}
                      </h3>
                    </div>

                    <select
                      aria-label={`${item.title} のステータス変更`}
                      disabled={isBusy}
                      value={item.status}
                      onChange={(e) =>
                        void onUpdateStockStatus(
                          item.id,
                          e.target.value as ArticleStockStatus,
                        )
                      }
                      className="px-2 py-1 text-[11px] font-medium rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      {STOCK_STATUS_ORDER.map((st) => (
                        <option key={st} value={st}>
                          {ARTICLE_STOCK_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {item.content && (
                    <div className="rounded-lg bg-stone-50/80 dark:bg-stone-900/50 border border-stone-200/70 dark:border-stone-800/70 p-3">
                      <p
                        className={`text-xs text-stone-700 dark:text-stone-300 leading-relaxed whitespace-pre-wrap break-words ${
                          isExpanded ? '' : 'line-clamp-4'
                        }`}
                      >
                        {item.content}
                      </p>
                      {hasLongContent && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId((prev) =>
                              prev === item.id ? null : item.id,
                            )
                          }
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#1E40AF] dark:text-[#93C5FD] hover:underline cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" />
                              <span>折りたたむ</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3" />
                              <span>全文を表示</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {(item.tags.length > 0 || item.referenceUrl) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                      {item.tags.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-stone-500 dark:text-stone-400">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {item.referenceUrl && (
                        <a
                          href={item.referenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1E40AF] dark:text-[#93C5FD] hover:underline font-mono-tabular break-all"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span>参考リンク</span>
                        </a>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onPromoteToDraft(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1E40AF]/10 text-[#1E40AF] dark:bg-[#93C5FD]/15 dark:text-[#93C5FD] hover:bg-[#1E40AF]/20 dark:hover:bg-[#93C5FD]/25 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" />
                      <span>記事エディタへ送る</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyContent(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>コピー済</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>コピー</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStartEdit(item)}
                        aria-label="ストックを編集"
                        className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(item)}
                        aria-label="ストックを削除"
                        className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6">
            <h3 className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]">
              ストックを削除しますか？
            </h3>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              「{deleteTarget.title}」を完全に削除します。この操作は取り消せません。
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  if (editingId === id) {
                    handleCancelEdit();
                  }
                  await onDeleteStock(id);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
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

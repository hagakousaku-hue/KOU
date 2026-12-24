import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  FileInput,
  Link2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Unlink,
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

export interface EditorDraftSnapshot {
  title: string;
  category: ArticleCategory;
  content: string;
  tags: string[];
  referenceUrl: string;
}

interface EditorStockDrawerProps {
  isOpen: boolean;
  stocks: ArticleStock[];
  activeStockId: string | null;
  editorSnapshot: EditorDraftSnapshot;
  onClose: () => void;
  onChangeActiveStockId: (stockId: string | null) => void;
  onSaveStock: (
    input: ArticleStockFormInput,
    existingId?: string,
  ) => Promise<ArticleStock | void>;
  onDeleteStock: (id: string) => Promise<void>;
  onLoadStockIntoEditor: (stock: ArticleStock) => void;
  onInsertStockContent: (markdown: string, mode: 'cursor' | 'append') => void;
}

type DrawerTab = 'save' | 'list';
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
  if (status === 'ready') return 'text-emerald-700 dark:text-emerald-400';
  if (status === 'writing') return 'text-[#1E40AF] dark:text-[#93C5FD]';
  return 'text-amber-700 dark:text-amber-400';
}

function parseTags(raw: string): string[] {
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
}

export function EditorStockDrawer({
  isOpen,
  stocks,
  activeStockId,
  editorSnapshot,
  onClose,
  onChangeActiveStockId,
  onSaveStock,
  onDeleteStock,
  onLoadStockIntoEditor,
  onInsertStockContent,
}: EditorStockDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('save');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Snapshot save form (syncs from live editor whenever drawer opens)
  const [saveTitle, setSaveTitle] = useState('');
  const [saveCategory, setSaveCategory] = useState<ArticleCategory>('ガジェット');
  const [saveStatus, setSaveStatus] = useState<ArticleStockStatus>('writing');
  const [saveReferenceUrl, setSaveReferenceUrl] = useState('');
  const [saveTagsInput, setSaveTagsInput] = useState('');
  const [saveContent, setSaveContent] = useState('');

  // List & inline edit state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ArticleStockStatus>('all');
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<ArticleCategory>('ガジェット');
  const [editStatus, setEditStatus] = useState<ArticleStockStatus>('idea');
  const [editReferenceUrl, setEditReferenceUrl] = useState('');
  const [editTagsInput, setEditTagsInput] = useState('');
  const [editContent, setEditContent] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeStock = useMemo(
    () => (activeStockId ? stocks.find((s) => s.id === activeStockId) ?? null : null),
    [activeStockId, stocks],
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setConfirmDeleteId(null);
    setSaveTitle(editorSnapshot.title.slice(0, ARTICLE_STOCK_LIMITS.titleMax));
    setSaveCategory(editorSnapshot.category);
    setSaveStatus(activeStock?.status ?? 'writing');
    setSaveReferenceUrl(
      editorSnapshot.referenceUrl || activeStock?.referenceUrl || '',
    );
    setSaveTagsInput(editorSnapshot.tags.join(', '));
    setSaveContent(editorSnapshot.content.slice(0, ARTICLE_STOCK_LIMITS.contentMax));
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stocks.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [stocks, statusFilter, searchQuery]);

  if (!isOpen) return null;

  const validateUrl = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) return true;
    return trimmed.startsWith('https://') || trimmed.startsWith('http://');
  };

  const handleSaveFromEditor = async (mode: 'update' | 'create') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanTitle = saveTitle.trim();
    if (!cleanTitle) {
      setErrorMsg('ストックのタイトルを入力してください。');
      return;
    }
    const cleanUrl = saveReferenceUrl.trim();
    if (!validateUrl(cleanUrl)) {
      setErrorMsg('参考URLは https:// または http:// から始まるURLを入力してください。');
      return;
    }

    const payload: ArticleStockFormInput = {
      title: cleanTitle,
      category: saveCategory,
      content: saveContent.trim(),
      referenceUrl: cleanUrl,
      tags: parseTags(saveTagsInput),
      status: saveStatus,
    };

    setBusy(true);
    try {
      if (mode === 'update' && activeStock) {
        await onSaveStock(payload, activeStock.id);
        setSuccessMsg(`「${cleanTitle}」を上書き更新しました。`);
      } else {
        const created = await onSaveStock(payload);
        if (created && created.id) {
          onChangeActiveStockId(created.id);
        }
        setSuccessMsg(`「${cleanTitle}」を新しいストックとして保存しました。`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ストックの保存に失敗しました。時間をおいて再度お試しください。',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStartInlineEdit = (stock: ArticleStock) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setConfirmDeleteId(null);
    setEditingStockId(stock.id);
    setEditTitle(stock.title);
    setEditCategory(stock.category);
    setEditStatus(stock.status);
    setEditReferenceUrl(stock.referenceUrl);
    setEditTagsInput(stock.tags.join(', '));
    setEditContent(stock.content);
  };

  const handleSaveInlineEdit = async (stockId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) {
      setErrorMsg('ストックのタイトルを入力してください。');
      return;
    }
    const cleanUrl = editReferenceUrl.trim();
    if (!validateUrl(cleanUrl)) {
      setErrorMsg('参考URLは https:// または http:// から始まるURLを入力してください。');
      return;
    }

    setBusy(true);
    try {
      await onSaveStock(
        {
          title: cleanTitle,
          category: editCategory,
          content: editContent.trim(),
          referenceUrl: cleanUrl,
          tags: parseTags(editTagsInput),
          status: editStatus,
        },
        stockId,
      );
      setEditingStockId(null);
      setSuccessMsg(`ストック「${cleanTitle}」を更新しました。`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ストックの更新に失敗しました。時間をおいて再度お試しください。',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async (stock: ArticleStock) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await onDeleteStock(stock.id);
      if (editingStockId === stock.id) {
        setEditingStockId(null);
      }
      if (activeStockId === stock.id) {
        onChangeActiveStockId(null);
      }
      setConfirmDeleteId(null);
      setSuccessMsg(`「${stock.title}」を削除しました。`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ストックの削除に失敗しました。',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="記事ストック管理・編集"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-stone-800/80 flex items-center justify-between gap-3 bg-stone-50/70 dark:bg-stone-900/50">
          <div className="flex items-center gap-2 min-w-0">
            <Bookmark className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD] shrink-0" />
            <h2 className="font-editorial text-base sm:text-lg font-semibold text-[#161614] dark:text-[#F2F0EB] truncate">
              記事ストックの保存・編集
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 border-b border-stone-200/80 dark:border-stone-800/80 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('save');
              setErrorMsg(null);
            }}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'save'
                ? 'border-[#1E40AF] text-[#1E40AF] dark:border-[#93C5FD] dark:text-[#93C5FD]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            今の執筆内容をストック
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('list');
              setErrorMsg(null);
            }}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'list'
                ? 'border-[#1E40AF] text-[#1E40AF] dark:border-[#93C5FD] dark:text-[#93C5FD]'
                : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            ストック一覧・直接編集 ({stocks.length})
          </button>
        </div>

        {/* Feedback banners */}
        {(errorMsg || successMsg) && (
          <div className="px-5 pt-3">
            {errorMsg && (
              <div className="px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'save' ? (
            <>
              {activeStock ? (
                <div className="rounded-lg border border-[#1E40AF]/25 bg-[#1E40AF]/5 dark:border-[#93C5FD]/25 dark:bg-[#93C5FD]/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD] shrink-0" />
                    <span className="text-stone-700 dark:text-stone-200 truncate">
                      連携中ストック: <strong>{activeStock.title}</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeActiveStockId(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" />
                    <span>連携解除</span>
                  </button>
                </div>
              ) : (
                <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                  現在執筆中のタイトル・本文・カテゴリー・タグを管理者専用の記事ストックに保存できます（内容を調整してから保存することも可能です）。
                </p>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="drawer-stock-title"
                    className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    ストックタイトル（必須）
                  </label>
                  <span className="text-[11px] font-mono-tabular text-stone-400">
                    {saveTitle.length}/{ARTICLE_STOCK_LIMITS.titleMax}
                  </span>
                </div>
                <input
                  id="drawer-stock-title"
                  type="text"
                  value={saveTitle}
                  onChange={(e) =>
                    setSaveTitle(e.target.value.slice(0, ARTICLE_STOCK_LIMITS.titleMax))
                  }
                  placeholder="記事タイトルまたはメモ名"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="drawer-stock-category"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                  >
                    カテゴリー
                  </label>
                  <select
                    id="drawer-stock-category"
                    value={saveCategory}
                    onChange={(e) =>
                      setSaveCategory(e.target.value as ArticleCategory)
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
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
                    htmlFor="drawer-stock-status"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                  >
                    ステータス
                  </label>
                  <select
                    id="drawer-stock-status"
                    value={saveStatus}
                    onChange={(e) =>
                      setSaveStatus(e.target.value as ArticleStockStatus)
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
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
                    htmlFor="drawer-stock-content"
                    className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    本文・構成メモ（Markdown対応）
                  </label>
                  <span className="text-[11px] font-mono-tabular text-stone-400">
                    {saveContent.length.toLocaleString()}文字
                  </span>
                </div>
                <textarea
                  id="drawer-stock-content"
                  rows={9}
                  value={saveContent}
                  onChange={(e) =>
                    setSaveContent(
                      e.target.value.slice(0, ARTICLE_STOCK_LIMITS.contentMax),
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] leading-relaxed focus:outline-none focus:border-[#1E40AF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="drawer-stock-tags"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                  >
                    タグ（カンマ区切り・最大{ARTICLE_STOCK_LIMITS.tagsMaxCount}個）
                  </label>
                  <input
                    id="drawer-stock-tags"
                    type="text"
                    value={saveTagsInput}
                    onChange={(e) => setSaveTagsInput(e.target.value)}
                    placeholder="MacBook, レビュー"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="drawer-stock-ref"
                    className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                  >
                    参考URL（任意）
                  </label>
                  <input
                    id="drawer-stock-ref"
                    type="url"
                    value={saveReferenceUrl}
                    onChange={(e) =>
                      setSaveReferenceUrl(
                        e.target.value.slice(0, ARTICLE_STOCK_LIMITS.referenceUrlMax),
                      )
                    }
                    placeholder="https://..."
                    className="w-full px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB]"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-stone-200/80 dark:border-stone-800/80">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveFromEditor('create')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-50 transition-colors cursor-pointer ${
                    activeStock
                      ? 'border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700'
                      : 'bg-[#1E40AF] text-white hover:bg-[#1E3A8A]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{busy ? '保存中...' : '新規ストックとして保存'}</span>
                </button>

                {activeStock && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveFromEditor('update')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{busy ? '更新中...' : '連携中のストックを上書き保存'}</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="タイトル・本文・タグで検索..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                  />
                </div>
                <select
                  aria-label="ステータスで絞り込み"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'all' | ArticleStockStatus)
                  }
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
                >
                  <option value="all">全ステータス</option>
                  {STOCK_STATUS_ORDER.map((st) => (
                    <option key={st} value={st}>
                      {ARTICLE_STOCK_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              {filteredStocks.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Bookmark className="w-6 h-6 text-stone-300 dark:text-stone-600 mx-auto" />
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {stocks.length === 0
                      ? 'まだストックはありません。「今の執筆内容をストック」から保存できます。'
                      : '条件に一致するストックがありません。'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-stone-200/80 dark:divide-stone-800/80 rounded-xl border border-stone-200/80 dark:border-stone-800/80 overflow-hidden">
                  {filteredStocks.map((stock) => {
                    const isEditing = editingStockId === stock.id;
                    const isLinked = activeStockId === stock.id;
                    const dateStr = formatDate(stock.updatedAtMs ?? stock.createdAtMs);

                    if (isEditing) {
                      return (
                        <div
                          key={stock.id}
                          className="p-4 bg-stone-50/70 dark:bg-stone-900/40 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                              ストックを直接編集中
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingStockId(null)}
                              className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
                            >
                              キャンセル
                            </button>
                          </div>

                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) =>
                              setEditTitle(
                                e.target.value.slice(0, ARTICLE_STOCK_LIMITS.titleMax),
                              )
                            }
                            placeholder="タイトル"
                            className="w-full px-3 py-1.5 text-sm font-semibold rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816]"
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <select
                              value={editCategory}
                              onChange={(e) =>
                                setEditCategory(e.target.value as ArticleCategory)
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816]"
                            >
                              {ARTICLE_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editStatus}
                              onChange={(e) =>
                                setEditStatus(e.target.value as ArticleStockStatus)
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816]"
                            >
                              {STOCK_STATUS_ORDER.map((st) => (
                                <option key={st} value={st}>
                                  {ARTICLE_STOCK_STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                          </div>

                          <textarea
                            rows={7}
                            value={editContent}
                            onChange={(e) =>
                              setEditContent(
                                e.target.value.slice(0, ARTICLE_STOCK_LIMITS.contentMax),
                              )
                            }
                            className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816] leading-relaxed"
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={editTagsInput}
                              onChange={(e) => setEditTagsInput(e.target.value)}
                              placeholder="タグ（カンマ区切り）"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816]"
                            />
                            <input
                              type="url"
                              value={editReferenceUrl}
                              onChange={(e) =>
                                setEditReferenceUrl(
                                  e.target.value.slice(
                                    0,
                                    ARTICLE_STOCK_LIMITS.referenceUrlMax,
                                  ),
                                )
                              }
                              placeholder="参考URL（https://...）"
                              className="px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816]"
                            />
                          </div>

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingStockId(null)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 cursor-pointer"
                            >
                              キャンセル
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleSaveInlineEdit(stock.id)}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{busy ? '保存中...' : '変更を保存'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={stock.id} className="p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span
                              className={`font-semibold ${getStatusBadgeClass(
                                stock.status,
                              )}`}
                            >
                              {ARTICLE_STOCK_STATUS_LABELS[stock.status]}
                            </span>
                            <span aria-hidden="true" className="text-stone-300">
                              ·
                            </span>
                            <span className="text-stone-500 dark:text-stone-400">
                              {stock.category}
                            </span>
                            {dateStr && (
                              <>
                                <span aria-hidden="true" className="text-stone-300">
                                  ·
                                </span>
                                <span className="font-mono-tabular text-stone-400">
                                  {dateStr}
                                </span>
                              </>
                            )}
                            {isLinked && (
                              <span className="px-1.5 py-0.5 rounded bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#93C5FD] font-semibold">
                                連携中
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB]">
                          {stock.title}
                        </p>

                        {stock.content && (
                          <p className="text-xs text-stone-600 dark:text-stone-300 line-clamp-3 whitespace-pre-wrap leading-relaxed">
                            {stock.content}
                          </p>
                        )}

                        {confirmDeleteId === stock.id ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs">
                            <span className="text-red-700 dark:text-red-300">
                              このストックを削除しますか？
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 cursor-pointer"
                              >
                                やめる
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleConfirmDelete(stock)}
                                className="px-2.5 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                              >
                                削除する
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onLoadStockIntoEditor(stock);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md bg-[#1E40AF]/10 text-[#1E40AF] dark:bg-[#93C5FD]/15 dark:text-[#93C5FD] hover:bg-[#1E40AF]/20 cursor-pointer"
                              >
                                <FileInput className="w-3 h-3" />
                                <span>エディタに読込</span>
                              </button>
                              {stock.content && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onInsertStockContent(stock.content, 'cursor');
                                    onClose();
                                  }}
                                  className="px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                                >
                                  本文へ挿入
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartInlineEdit(stock)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-md border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>編集</span>
                              </button>
                              <button
                                type="button"
                                aria-label="ストックを削除"
                                onClick={() => setConfirmDeleteId(stock.id)}
                                className="p-1.5 rounded-md border border-stone-200 dark:border-stone-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  Bell,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  NOTIFICATION_LIMITS,
  type Article,
  type NotificationFormInput,
  type NotificationItem,
} from '../types/blog';

interface AdminNotificationsManagerProps {
  notifications: NotificationItem[];
  articles: Article[];
  isLoading: boolean;
  actionBusyId: string | null;
  onSaveNotification: (
    input: NotificationFormInput,
    existingId?: string,
  ) => Promise<void>;
  onToggleActive: (item: NotificationItem) => Promise<void>;
  onDeleteNotification: (id: string) => Promise<void>;
}

const EMPTY_FORM: NotificationFormInput = {
  title: '',
  body: '',
  linkUrl: '',
  isActive: true,
};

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

export function AdminNotificationsManager({
  notifications,
  articles,
  isLoading,
  actionBusyId,
  onSaveNotification,
  onToggleActive,
  onDeleteNotification,
}: AdminNotificationsManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<NotificationFormInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NotificationItem | null>(
    null,
  );

  const publishedArticles = articles.filter((a) => a.status === 'published');

  const handleStartEdit = (item: NotificationItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      body: item.body,
      linkUrl: item.linkUrl,
      isActive: item.isActive,
    });
    setFormError(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const title = form.title.trim();
    if (!title) {
      setFormError('通知のタイトルを入力してください。');
      return;
    }
    const link = form.linkUrl.trim();
    if (
      link &&
      !(
        link.startsWith('https://') ||
        link.startsWith('http://') ||
        link.startsWith('/')
      )
    ) {
      setFormError(
        'リンク先URLは https://、http://、または / から始まるパスを入力してください。',
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveNotification(
        {
          title,
          body: form.body.trim(),
          linkUrl: link,
          isActive: form.isActive,
        },
        editingId ?? undefined,
      );
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : '通知の保存に失敗しました。時間をおいて再度お試しください。',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Compose / Edit Form */}
      <div className="lg:col-span-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-stone-200/80 dark:border-stone-800/80">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
            <h2 className="font-editorial text-lg font-semibold text-[#161614] dark:text-[#F2F0EB]">
              {editingId ? '通知を編集' : '新しい通知を配信'}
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
          ここで配信したお知らせは、公開サイト右上のベルマーク（通知バッジ）に届きます。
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
                htmlFor="notice-title"
                className="text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                通知タイトル（必須）
              </label>
              <span className="text-[11px] font-mono-tabular text-stone-400">
                {form.title.length}/{NOTIFICATION_LIMITS.titleMax}
              </span>
            </div>
            <input
              id="notice-title"
              type="text"
              required
              value={form.title}
              onChange={(e) =>
                setForm({
                  ...form,
                  title: e.target.value.slice(0, NOTIFICATION_LIMITS.titleMax),
                })
              }
              placeholder="例：新着記事を公開しました / 会員限定ガイド追加"
              className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="notice-body"
                className="text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                メッセージ本文（任意）
              </label>
              <span className="text-[11px] font-mono-tabular text-stone-400">
                {form.body.length}/{NOTIFICATION_LIMITS.bodyMax}
              </span>
            </div>
            <textarea
              id="notice-body"
              rows={3}
              value={form.body}
              onChange={(e) =>
                setForm({
                  ...form,
                  body: e.target.value.slice(0, NOTIFICATION_LIMITS.bodyMax),
                })
              }
              placeholder="読者へ伝えたい詳細メッセージを入力してください。"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] leading-relaxed focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div>
            <label
              htmlFor="notice-link"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
            >
              リンク先URL（任意・クリックで移動）
            </label>
            <input
              id="notice-link"
              type="text"
              value={form.linkUrl}
              onChange={(e) =>
                setForm({
                  ...form,
                  linkUrl: e.target.value.slice(
                    0,
                    NOTIFICATION_LIMITS.linkUrlMax,
                  ),
                })
              }
              placeholder="/?post=記事ID または https://..."
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
            {publishedArticles.length > 0 && (
              <div className="mt-2">
                <label
                  htmlFor="notice-article-shortcut"
                  className="block text-[11px] text-stone-500 dark:text-stone-400 mb-1"
                >
                  公開中の記事からリンクを選択:
                </label>
                <select
                  id="notice-article-shortcut"
                  value=""
                  onChange={(e) => {
                    const selected = publishedArticles.find(
                      (a) => a.id === e.target.value,
                    );
                    if (!selected) return;
                    setForm((prev) => ({
                      ...prev,
                      linkUrl: `/?post=${selected.id}`,
                      title: prev.title || `新着: ${selected.title}`.slice(0, NOTIFICATION_LIMITS.titleMax),
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200"
                >
                  <option value="">記事を選んでリンクを自動入力...</option>
                  {publishedArticles.map((article) => (
                    <option key={article.id} value={article.id}>
                      {article.requiresLogin ? '[ログイン限定] ' : ''}
                      {article.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="w-4 h-4 accent-[#1E40AF] rounded"
            />
            <span>公開サイトのベルマークに表示する（配信中）</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {editingId ? (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? '更新中...' : '通知を更新する'}</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span>{saving ? '配信中...' : '通知を配信する'}</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Right: Existing Notifications List */}
      <div className="lg:col-span-7 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] divide-y divide-stone-200/80 dark:divide-stone-800/80 overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between gap-2 bg-stone-50/60 dark:bg-stone-900/40">
          <h3 className="text-xs font-bold tracking-wider text-stone-700 dark:text-stone-200">
            配信済み・登録済みの通知 ({notifications.length})
          </h3>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-xs text-stone-500">
            通知を読み込んでいます...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-6 h-6 text-stone-300 dark:text-stone-600 mx-auto" />
            <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
              まだ通知はありません
            </p>
            <p className="text-xs text-stone-400 dark:text-stone-500">
              左のフォームから通知を配信すると、公開サイト右上のベルマークに表示されます。
            </p>
          </div>
        ) : (
          notifications.map((item) => {
            const isBusy = actionBusyId === item.id;
            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-stone-50/70 dark:hover:bg-stone-900/40 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`font-semibold ${
                        item.isActive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-400 dark:text-stone-500'
                      }`}
                    >
                      {item.isActive ? '配信中' : '非表示'}
                    </span>
                    {item.createdAtMs && (
                      <>
                        <span aria-hidden="true" className="text-stone-300">
                          ·
                        </span>
                        <span className="font-mono-tabular text-stone-400">
                          {formatDate(item.createdAtMs)}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB]">
                    {item.title}
                  </p>

                  {item.body && (
                    <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-wrap">
                      {item.body}
                    </p>
                  )}

                  {item.linkUrl && (
                    <p className="text-[11px] font-mono-tabular text-[#1E40AF] dark:text-[#93C5FD] inline-flex items-center gap-1 break-all">
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span>{item.linkUrl}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onToggleActive(item)}
                    title={item.isActive ? '非表示にする' : '配信を再開する'}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                  >
                    {item.isActive ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>停止</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>配信</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStartEdit(item)}
                    aria-label="通知を編集"
                    className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDeleteTarget(item)}
                    aria-label="通知を削除"
                    className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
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
              通知を削除しますか？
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
                  await onDeleteNotification(id);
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

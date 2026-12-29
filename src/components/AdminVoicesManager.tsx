import { useRef, useState } from 'react';
import {
  ExternalLink,
  Eye,
  EyeOff,
  MessageSquareQuote,
  Pencil,
  Plus,
  Save,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { uploadArticleMedia } from '../lib/media';
import {
  VOICE_LIMITS,
  type VoiceFormInput,
  type VoiceItem,
} from '../types/blog';

interface AdminVoicesManagerProps {
  voices: VoiceItem[];
  isLoading: boolean;
  actionBusyId: string | null;
  authorId: string;
  onSaveVoice: (input: VoiceFormInput, existingId?: string) => Promise<void>;
  onToggleActive: (item: VoiceItem) => Promise<void>;
  onDeleteVoice: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const EMPTY_FORM: VoiceFormInput = {
  name: '',
  role: '',
  subText: '',
  comment: '',
  avatarImage: '',
  socialUrl: '',
  tags: [],
  isActive: true,
};

function parseTagsInput(raw: string): string[] {
  return raw
    .split(/[、,，]/)
    .map((s) => s.trim().slice(0, VOICE_LIMITS.tagMaxLength))
    .filter(Boolean)
    .filter((tag, idx, arr) => arr.indexOf(tag) === idx)
    .slice(0, VOICE_LIMITS.tagsMaxCount);
}

export function AdminVoicesManager({
  voices,
  isLoading,
  actionBusyId,
  authorId,
  onSaveVoice,
  onToggleActive,
  onDeleteVoice,
  onNotify,
}: AdminVoicesManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VoiceFormInput>(EMPTY_FORM);
  const [tagsRaw, setTagsRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<VoiceItem | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const handleStartEdit = (item: VoiceItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name,
      role: item.role,
      subText: item.subText,
      comment: item.comment,
      avatarImage: item.avatarImage,
      socialUrl: item.socialUrl,
      tags: item.tags,
      isActive: item.isActive,
    });
    setTagsRaw(item.tags.join(', '));
    setFormError(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setTagsRaw('');
    setFormError(null);
  };

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    setFormError(null);
    try {
      const uploaded = await uploadArticleMedia(
        file,
        form.name.trim() || '読者の声アバター',
        authorId,
      );
      setForm((prev) => ({ ...prev, avatarImage: uploaded.refUrl }));
      onNotify('アバター画像をアップロードしました。');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'アバター画像のアップロードに失敗しました。',
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const name = form.name.trim();
    const comment = form.comment.trim();
    if (!name) {
      setFormError('お名前を入力してください。');
      return;
    }
    if (!comment) {
      setFormError('コメント本文を入力してください。');
      return;
    }
    const socialUrl = form.socialUrl.trim();
    if (
      socialUrl &&
      !(socialUrl.startsWith('https://') || socialUrl.startsWith('http://'))
    ) {
      setFormError(
        'SNS / リンクURLは https:// または http:// から始まるURLを入力してください。',
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveVoice(
        {
          name: name.slice(0, VOICE_LIMITS.nameMax),
          role: form.role.trim().slice(0, VOICE_LIMITS.roleMax),
          subText: form.subText.trim().slice(0, VOICE_LIMITS.subTextMax),
          comment: comment.slice(0, VOICE_LIMITS.commentMax),
          avatarImage: form.avatarImage.trim().slice(0, VOICE_LIMITS.avatarImageMax),
          socialUrl: socialUrl.slice(0, VOICE_LIMITS.socialUrlMax),
          tags: parseTagsInput(tagsRaw),
          isActive: form.isActive,
        },
        editingId ?? undefined,
      );
      handleCancelEdit();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : '保存中にエラーが発生しました。',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquareQuote className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
            <h3 className="text-sm font-bold text-[#161614] dark:text-[#F2F0EB]">
              {editingId ? '読者の声を編集' : '新しい読者の声を追加'}
            </h3>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-[#161614] dark:hover:text-[#F2F0EB] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>キャンセル</span>
            </button>
          )}
        </div>

        <p className="text-xs text-stone-500 dark:text-stone-400">
          ここで公開設定にした感想カードが、ホーム画面（Q&amp;Aの下）とお問い合わせページに2列の自動縦スクロールで表示されます。
        </p>

        {formError && (
          <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/60 rounded-lg px-3 py-2">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="voice-name"
              className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
            >
              お名前 <span className="text-red-500">*</span>
            </label>
            <input
              id="voice-name"
              type="text"
              maxLength={VOICE_LIMITS.nameMax}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="例：山田 太郎"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
            />
          </div>
          <div>
            <label
              htmlFor="voice-role"
              className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
            >
              肩書き・職業（任意）
            </label>
            <input
              id="voice-role"
              type="text"
              maxLength={VOICE_LIMITS.roleMax}
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              placeholder="例：デザイナー / ガジェット好き"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
            />
          </div>
          <div>
            <label
              htmlFor="voice-subtext"
              className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
            >
              補足テキスト（任意）
            </label>
            <input
              id="voice-subtext"
              type="text"
              maxLength={VOICE_LIMITS.subTextMax}
              value={form.subText}
              onChange={(e) => setForm({ ...form, subText: e.target.value })}
              placeholder="例：読者歴1年 / YouTube登録者"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
            />
          </div>
          <div>
            <label
              htmlFor="voice-social-url"
              className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
            >
              SNS / サイトリンク URL（任意）
            </label>
            <input
              id="voice-social-url"
              type="url"
              maxLength={VOICE_LIMITS.socialUrlMax}
              value={form.socialUrl}
              onChange={(e) => setForm({ ...form, socialUrl: e.target.value })}
              placeholder="https://x.com/..."
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="voice-avatar"
            className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            アバター画像（任意・空欄の場合は頭文字アイコン）
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="voice-avatar"
              type="text"
              maxLength={VOICE_LIMITS.avatarImageMax}
              value={form.avatarImage}
              onChange={(e) => setForm({ ...form, avatarImage: e.target.value })}
              placeholder="画像URL または media://..."
              className="flex-1 min-w-[200px] px-3 py-2 text-xs font-mono-tabular rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
            />
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleAvatarUpload(file);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#181816] hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingAvatar ? '送信中...' : '画像をアップロード'}</span>
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="voice-comment"
            className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            コメント本文 <span className="text-red-500">*</span>
          </label>
          <textarea
            id="voice-comment"
            rows={4}
            maxLength={VOICE_LIMITS.commentMax}
            value={form.comment}
            onChange={(e) => setForm({ ...form, comment: e.target.value })}
            placeholder="ブログ記事や紹介ガジェットについての感想を入力..."
            className="w-full px-3 py-2 text-xs sm:text-sm leading-relaxed rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 resize-y"
          />
          <p className="mt-1 text-right text-[11px] font-mono-tabular text-stone-400">
            {form.comment.length} / {VOICE_LIMITS.commentMax}
          </p>
        </div>

        <div>
          <label
            htmlFor="voice-tags"
            className="block text-[11px] font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            下部タグ（カンマ区切り・最大{VOICE_LIMITS.tagsMaxCount}個・任意）
          </label>
          <input
            id="voice-tags"
            type="text"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="例：Apple製品, iPad活用, デスク環境"
            className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="rounded border-stone-300 text-[#1E40AF] focus:ring-[#1E40AF]"
            />
            <span>公開表示にする</span>
          </label>

          <button
            type="submit"
            disabled={saving || uploadingAvatar}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#161614] dark:bg-[#F2F0EB] text-white dark:text-[#161614] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
          >
            {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{saving ? '保存中...' : editingId ? '変更を保存' : '読者の声を追加'}</span>
          </button>
        </div>
      </form>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            登録済みの読者の声 ({voices.length})
          </h3>
        </div>

        {isLoading ? (
          <div className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-8 text-center text-xs text-stone-500">
            読み込み中...
          </div>
        ) : voices.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 dark:border-stone-700 p-8 text-center text-xs text-stone-500 dark:text-stone-400">
            まだ登録されていません。上のフォームから追加すると、ホーム画面とお問い合わせページに表示されます。
          </div>
        ) : (
          <div className="space-y-3">
            {voices.map((item) => {
              const busy = actionBusyId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#161614] dark:text-[#F2F0EB]">
                          {item.name}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                            item.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                          }`}
                        >
                          {item.isActive ? '公開中' : '非公開'}
                        </span>
                      </div>
                      {(item.role || item.subText) && (
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                          {[item.role, item.subText].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.socialUrl && (
                        <a
                          href={item.socialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="リンクを開く"
                          className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onToggleActive(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                      >
                        {item.isActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>非公開</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>公開</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleStartEdit(item)}
                        aria-label="編集"
                        className="p-2 rounded-lg text-stone-500 hover:text-[#161614] dark:hover:text-[#F2F0EB] hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(item)}
                        aria-label="削除"
                        className="p-2 rounded-lg text-stone-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs sm:text-[13px] leading-relaxed text-stone-700 dark:text-stone-300 whitespace-pre-line">
                    {item.comment}
                  </p>

                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-2 py-0.5 text-[11px] text-stone-600 dark:text-stone-300"
                        >
                          <Tag className="w-3 h-3 text-stone-400" />
                          <span>{tag}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {deleteTarget?.id === item.id && (
                    <div className="pt-3 border-t border-stone-200/80 dark:border-stone-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-red-700 dark:text-red-300">
                        「{item.name}」のコメントを削除しますか？
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(null)}
                          className="px-3 py-1 rounded-lg border border-stone-200 dark:border-stone-700 cursor-pointer"
                        >
                          キャンセル
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            await onDeleteVoice(item.id);
                            setDeleteTarget(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                        >
                          削除する
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

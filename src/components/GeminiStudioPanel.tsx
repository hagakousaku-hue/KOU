import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileEdit,
  Lightbulb,
  Megaphone,
  RefreshCw,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import {
  generateArticleDraftFromProposal,
  runStudioAudit,
  suggestNewArticleTopics,
  type AuditArticleAction,
  type StudioAuditResult,
  type TopicProposal,
  type TopicSuggestionsResult,
} from '../lib/geminiStudio';
import { sanitizeSlug } from '../lib/articles';
import {
  ARTICLE_CATEGORIES,
  CURATED_COVER_GALLERY,
  type Article,
  type ArticleCategory,
  type ArticleFormInput,
  type SiteSettings,
} from '../types/blog';

interface GeminiStudioPanelProps {
  articles: Article[];
  siteSettings: SiteSettings;
  actionBusyId: string | null;
  onEditArticle: (articleId: string) => void;
  onToggleStatus: (article: Article) => Promise<void>;
  onToggleFeatured: (article: Article) => Promise<void>;
  onApplyAnnouncement: (announcementText: string) => Promise<void>;
  onOpenGeneratedDraft: (draft: Partial<ArticleFormInput>) => void;
}

const ACTION_LABEL_MAP: Record<AuditArticleAction['actionType'], string> = {
  publish_draft: '公開をおすすめ',
  feature: 'ピックアップ候補',
  refresh_meta: '概要・タグ整備',
  expand_content: '内容の補強',
};

const PRIORITY_STYLE_MAP: Record<AuditArticleAction['priority'], string> = {
  high: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  medium:
    'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60',
  low: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
};

const PRIORITY_TEXT_MAP: Record<AuditArticleAction['priority'], string> = {
  high: '優先度：高',
  medium: '優先度：中',
  low: '参考',
};

export function GeminiStudioPanel({
  articles,
  siteSettings,
  actionBusyId,
  onEditArticle,
  onToggleStatus,
  onToggleFeatured,
  onApplyAnnouncement,
  onOpenGeneratedDraft,
}: GeminiStudioPanelProps) {
  // Topic suggestions state
  const [focusTopic, setFocusTopic] = useState('');
  const [preferredCategory, setPreferredCategory] = useState<'auto' | ArticleCategory>('auto');
  const [suggestingTopics, setSuggestingTopics] = useState(false);
  const [topicError, setTopicError] = useState<string | null>(null);
  const [topicResult, setTopicResult] = useState<TopicSuggestionsResult | null>(null);
  const [draftingIndex, setDraftingIndex] = useState<number | null>(null);

  // Management audit state
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<StudioAuditResult | null>(null);
  const [applyingAnnouncement, setApplyingAnnouncement] = useState(false);

  const articlesById = useMemo(() => {
    const map = new Map<string, Article>();
    for (const a of articles) map.set(a.id, a);
    return map;
  }, [articles]);

  const handleSuggestTopics = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setTopicError(null);
    setSuggestingTopics(true);
    try {
      const res = await suggestNewArticleTopics({
        articles,
        focusTopic,
        preferredCategory,
      });
      setTopicResult(res);
    } catch (err) {
      setTopicError(
        err instanceof Error ? err.message : '記事企画の取得に失敗しました。',
      );
    } finally {
      setSuggestingTopics(false);
    }
  };

  const handleDraftFromProposal = async (proposal: TopicProposal, index: number) => {
    setTopicError(null);
    setDraftingIndex(index);
    try {
      const drafted = await generateArticleDraftFromProposal(proposal);
      const matchedCover =
        CURATED_COVER_GALLERY.find((preset) => preset.category === drafted.category) ??
        CURATED_COVER_GALLERY[0];

      onOpenGeneratedDraft({
        title: drafted.title,
        slug: sanitizeSlug(drafted.slug || drafted.title, 'post'),
        category: drafted.category,
        excerpt: drafted.excerpt,
        tags: drafted.tags,
        specs: drafted.specs,
        content: drafted.content,
        coverImage: matchedCover.src,
        coverCaption: matchedCover.defaultCaption,
      });
    } catch (err) {
      setTopicError(
        err instanceof Error ? err.message : '記事下書きの生成に失敗しました。',
      );
    } finally {
      setDraftingIndex(null);
    }
  };

  const handleRunAudit = async () => {
    setAuditError(null);
    setAuditing(true);
    try {
      const res = await runStudioAudit(articles, siteSettings);
      setAuditResult(res);
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : '記事管理分析に失敗しました。',
      );
    } finally {
      setAuditing(false);
    }
  };

  const handleApplyAnnouncement = async (text: string) => {
    setApplyingAnnouncement(true);
    try {
      await onApplyAnnouncement(text);
    } finally {
      setApplyingAnnouncement(false);
    }
  };

  return (
    <div className="mt-6 space-y-8">
      {/* Section 1: New Article Suggestions */}
      <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
              <Lightbulb className="w-4 h-4" />
              <span>新しい記事の企画提案</span>
            </div>
            <h2 className="font-editorial text-xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
              Gemini に次の記事テーマを提案してもらう
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
              現在の掲載記事と被らない切り口をGeminiが分析し、構成案付きの企画を提案します。気に入った企画はそのまま下書き生成して執筆画面へ移れます。
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSuggestTopics}
          className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-6">
            <label
              htmlFor="gemini-focus-topic"
              className="block text-[11px] font-semibold text-stone-600 dark:text-stone-300 mb-1.5"
            >
              書きたいテーマ・気になる製品・キーワード（空欄でも可）
            </label>
            <input
              id="gemini-focus-topic"
              type="text"
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value.slice(0, 200))}
              placeholder="例：M4 Mac mini、Claude Code実践、デスク配線整理..."
              className="w-full px-3.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            />
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="gemini-category-pref"
              className="block text-[11px] font-semibold text-stone-600 dark:text-stone-300 mb-1.5"
            >
              カテゴリーの希望
            </label>
            <select
              id="gemini-category-pref"
              value={preferredCategory}
              onChange={(e) =>
                setPreferredCategory(e.target.value as 'auto' | ArticleCategory)
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50/50 dark:bg-stone-900/50 text-[#161614] dark:text-[#F2F0EB] focus:outline-none focus:border-[#1E40AF]"
            >
              <option value="auto">おまかせ（不足領域を補う）</option>
              {ARTICLE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={suggestingTopics || draftingIndex !== null}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {suggestingTopics ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>企画を考え中...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>新しい記事を提案</span>
                </>
              )}
            </button>
          </div>
        </form>

        {topicError && (
          <div className="mt-4 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {topicError}
          </div>
        )}

        {topicResult && (
          <div className="mt-6 space-y-4">
            {topicResult.editorialNote && (
              <div className="px-4 py-3 rounded-lg border border-stone-200/80 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900/50 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                {topicResult.editorialNote}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topicResult.proposals.map((proposal, idx) => {
                const isDrafting = draftingIndex === idx;
                return (
                  <article
                    key={`${proposal.title}-${idx}`}
                    className="rounded-xl border border-stone-200/90 dark:border-stone-800 bg-stone-50/40 dark:bg-stone-900/30 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
                          {proposal.category}
                        </span>
                        {proposal.tags.length > 0 && (
                          <span className="text-[11px] text-stone-400 dark:text-stone-500 truncate">
                            {proposal.tags.map((t) => `#${t}`).join(' ')}
                          </span>
                        )}
                      </div>

                      <h3 className="font-editorial text-base font-semibold text-[#161614] dark:text-[#F2F0EB] leading-snug">
                        {proposal.title}
                      </h3>

                      <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                        {proposal.angle}
                      </p>

                      <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                        提案理由: {proposal.reason}
                      </p>

                      {proposal.outline.length > 0 && (
                        <div className="pt-2 border-t border-stone-200/70 dark:border-stone-800/80">
                          <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
                            想定見出し構成
                          </p>
                          <ul className="space-y-1 text-xs text-stone-600 dark:text-stone-300 list-disc list-inside">
                            {proposal.outline.map((heading, hIdx) => (
                              <li key={hIdx}>{heading}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={draftingIndex !== null || suggestingTopics}
                      onClick={() => handleDraftFromProposal(proposal, idx)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816] text-[#161614] dark:text-[#F2F0EB] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {isDrafting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>下書きを生成してエディタを開いています...</span>
                        </>
                      ) : (
                        <>
                          <FileEdit className="w-3.5 h-3.5" />
                          <span>この企画で記事下書きを生成して執筆へ</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Portfolio & Article Management Audit */}
      <section className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD]">
              <TrendingUp className="w-4 h-4" />
              <span>記事管理・運用診断</span>
            </div>
            <h2 className="font-editorial text-xl font-semibold mt-1 text-[#161614] dark:text-[#F2F0EB]">
              記事の管理状況と改善アクションをチェック
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
              下書きのままの記事、注目記事の配分、カテゴリー偏り、お知らせバーの活用アイデアなどをGeminiが整理して提案します。
            </p>
          </div>

          <button
            type="button"
            disabled={auditing}
            onClick={handleRunAudit}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            {auditing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>分析中...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>記事と運営状況を分析する</span>
              </>
            )}
          </button>
        </div>

        {auditError && (
          <div className="mt-4 p-3.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
            {auditError}
          </div>
        )}

        {auditResult && (
          <div className="mt-6 space-y-6">
            <div className="p-4 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40">
              <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
                全体の所見
              </p>
              <p className="text-sm text-[#161614] dark:text-[#F2F0EB] leading-relaxed">
                {auditResult.overview}
              </p>
            </div>

            {auditResult.balanceNotes.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {auditResult.balanceNotes.map((note, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-stone-200/80 dark:border-stone-800 p-4 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#161614] dark:text-[#F2F0EB]">
                      {note.status === 'good' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : note.status === 'attention' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : (
                        <Lightbulb className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD] shrink-0" />
                      )}
                      <span>{note.area}</span>
                    </div>
                    <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                      {note.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {auditResult.articleActions.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                  記事ごとの推奨管理アクション
                </h3>
                <div className="divide-y divide-stone-200/80 dark:divide-stone-800/80 rounded-xl border border-stone-200/80 dark:border-stone-800 overflow-hidden">
                  {auditResult.articleActions.map((action, idx) => {
                    const targetArticle = articlesById.get(action.articleId);
                    const isBusy = actionBusyId === action.articleId;
                    return (
                      <div
                        key={`${action.articleId}-${idx}`}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#181816]"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${PRIORITY_STYLE_MAP[action.priority] || PRIORITY_STYLE_MAP.medium}`}
                            >
                              {PRIORITY_TEXT_MAP[action.priority] || '推奨'}
                            </span>
                            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                              {ACTION_LABEL_MAP[action.actionType] || '編集推奨'}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#161614] dark:text-[#F2F0EB] truncate">
                            {action.articleTitle}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                            {action.reason}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {targetArticle &&
                            action.actionType === 'publish_draft' &&
                            targetArticle.status === 'draft' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onToggleStatus(targetArticle)}
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1E40AF] text-white hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                公開する
                              </button>
                            )}
                          {targetArticle &&
                            action.actionType === 'feature' &&
                            !targetArticle.isFeatured && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => onToggleFeatured(targetArticle)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1E40AF]/40 bg-[#1E40AF]/10 text-[#1E40AF] dark:text-[#93C5FD] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                              >
                                <Star className="w-3.5 h-3.5" />
                                <span>注目にする</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => onEditArticle(action.articleId)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer whitespace-nowrap"
                          >
                            エディタで開く
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {auditResult.announcementIdea?.text && (
              <div className="p-4 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
                    <Megaphone className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
                    <span>上部お知らせバーの提案</span>
                  </div>
                  <p className="text-sm font-medium text-[#161614] dark:text-[#F2F0EB]">
                    ＼ {auditResult.announcementIdea.text} ／
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {auditResult.announcementIdea.reason}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={applyingAnnouncement}
                  onClick={() =>
                    handleApplyAnnouncement(auditResult.announcementIdea.text)
                  }
                  className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181816] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {applyingAnnouncement ? '反映中...' : 'お知らせバーに設定する'}
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

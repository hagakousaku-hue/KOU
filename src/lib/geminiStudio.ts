import { auth } from './firebase';
import {
  ARTICLE_CATEGORIES,
  type Article,
  type ArticleCategory,
  type ArticleSpec,
  type SiteSettings,
} from '../types/blog';

export interface AuditBalanceNote {
  area: string;
  status: 'good' | 'attention' | 'opportunity';
  detail: string;
}

export interface AuditArticleAction {
  articleId: string;
  articleTitle: string;
  priority: 'high' | 'medium' | 'low';
  actionType: 'publish_draft' | 'feature' | 'refresh_meta' | 'expand_content';
  reason: string;
}

export interface StudioAuditResult {
  overview: string;
  balanceNotes: AuditBalanceNote[];
  articleActions: AuditArticleAction[];
  announcementIdea: {
    text: string;
    reason: string;
  };
}

export interface TopicProposal {
  title: string;
  category: ArticleCategory;
  angle: string;
  reason: string;
  outline: string[];
  tags: string[];
}

export interface TopicSuggestionsResult {
  editorialNote: string;
  proposals: TopicProposal[];
}

export interface DraftedArticleResult {
  title: string;
  slug: string;
  category: ArticleCategory;
  excerpt: string;
  tags: string[];
  specs: ArticleSpec[];
  content: string;
}

export interface EditorMetadataResult {
  excerpt: string;
  slug: string;
  tags: string[];
  specs: ArticleSpec[];
}

export interface EditorWritingResult {
  summary: string;
  markdown: string;
}

function summarizeArticlesForGemini(articles: Article[]) {
  return articles.slice(0, 60).map((a) => ({
    id: a.id,
    title: a.title,
    category: a.category,
    status: a.status,
    isFeatured: a.isFeatured,
    readingMinutes: a.readingMinutes,
    publishedAt: a.publishedAt,
    tags: a.tags,
    excerpt: a.excerpt.slice(0, 200),
    specsCount: a.specs.length,
    charCount: a.content.replace(/\s+/g, '').length,
  }));
}

async function postGeminiApi<T>(endpoint: string, body: unknown): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('管理者アカウントでログインしてから実行してください。');
  }
  const idToken = await currentUser.getIdToken();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(
      payload?.error || `Gemini API への接続に失敗しました (${res.status})`,
    );
  }
  return payload;
}

function normalizeCategory(cat: string): ArticleCategory {
  if ((ARTICLE_CATEGORIES as string[]).includes(cat)) {
    return cat as ArticleCategory;
  }
  return 'ガジェット';
}

export async function runStudioAudit(
  articles: Article[],
  siteSettings: SiteSettings,
): Promise<StudioAuditResult> {
  return postGeminiApi<StudioAuditResult>('/api/gemini/audit', {
    articles: summarizeArticlesForGemini(articles),
    siteSettings: {
      siteName: siteSettings.siteName,
      announcementText: siteSettings.announcementText,
      youtubeCount: siteSettings.youtubeVideos.length,
    },
  });
}

export async function suggestNewArticleTopics(params: {
  articles: Article[];
  focusTopic?: string;
  preferredCategory?: 'auto' | ArticleCategory;
}): Promise<TopicSuggestionsResult> {
  const res = await postGeminiApi<TopicSuggestionsResult>(
    '/api/gemini/suggest-topics',
    {
      articles: summarizeArticlesForGemini(params.articles),
      focusTopic: params.focusTopic?.trim() || '',
      preferredCategory:
        params.preferredCategory && params.preferredCategory !== 'auto'
          ? params.preferredCategory
          : '',
    },
  );
  return {
    editorialNote: res.editorialNote || '',
    proposals: (res.proposals || []).map((p) => ({
      ...p,
      category: normalizeCategory(p.category),
      outline: Array.isArray(p.outline) ? p.outline : [],
      tags: Array.isArray(p.tags) ? p.tags : [],
    })),
  };
}

export async function generateArticleDraftFromProposal(
  proposal: TopicProposal,
): Promise<DraftedArticleResult> {
  const res = await postGeminiApi<DraftedArticleResult>(
    '/api/gemini/draft-article',
    { proposal },
  );
  return {
    ...res,
    category: normalizeCategory(res.category),
    tags: Array.isArray(res.tags) ? res.tags : [],
    specs: Array.isArray(res.specs) ? res.specs : [],
  };
}

export async function suggestEditorMetadata(params: {
  title: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
}): Promise<EditorMetadataResult> {
  return postGeminiApi<EditorMetadataResult>('/api/gemini/editor-assist', {
    mode: 'metadata',
    ...params,
  });
}

export async function suggestEditorWriting(params: {
  title: string;
  category: ArticleCategory;
  content: string;
  instruction: string;
}): Promise<EditorWritingResult> {
  return postGeminiApi<EditorWritingResult>('/api/gemini/editor-assist', {
    mode: 'writing',
    ...params,
  });
}

import { useMemo } from 'react';
import { ListOrdered, Lock } from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  type Article,
  type ArticleCategory,
  type SiteSettings,
} from '../types/blog';
import { CoverImage } from './CoverImage';
import { SocialLinks } from './SocialLinks';

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
  charStart: number;
  charEnd: number;
}

export function extractMarkdownHeadings(markdown: string): TocHeading[] {
  const lines = markdown.split('\n');
  const headings: TocHeading[] = [];
  let inCodeBlock = false;
  let counter = 0;
  let offset = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const lineStart = offset;
    const lineEnd = offset + rawLine.length;
    offset += rawLine.length + 1;

    if (line.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    if (line.startsWith('## ')) {
      counter += 1;
      const text = line.replace(/^##\s+/, '').replace(/[*_`]/g, '').trim();
      if (text) {
        headings.push({
          id: `sec-${counter}`,
          text,
          level: 2,
          charStart: lineStart,
          charEnd: lineEnd,
        });
      }
    } else if (line.startsWith('### ')) {
      counter += 1;
      const text = line.replace(/^###\s+/, '').replace(/[*_`]/g, '').trim();
      if (text) {
        headings.push({
          id: `sec-${counter}`,
          text,
          level: 3,
          charStart: lineStart,
          charEnd: lineEnd,
        });
      }
    }
  }
  return headings;
}

interface BlogSidebarProps {
  settings: SiteSettings;
  articles: Article[];
  activeCategory: ArticleCategory | 'すべて';
  tocHeadings?: TocHeading[];
  onSelectCategory: (cat: ArticleCategory | 'すべて') => void;
  onOpenArticle: (articleId: string) => void;
}

export function BlogSidebar({
  settings,
  articles,
  activeCategory,
  tocHeadings,
  onSelectCategory,
  onOpenArticle,
}: BlogSidebarProps) {
  const categoryCounts = useMemo(() => {
    const map = new Map<ArticleCategory, number>();
    for (const cat of ARTICLE_CATEGORIES) {
      map.set(cat, 0);
    }
    for (const article of articles) {
      map.set(article.category, (map.get(article.category) ?? 0) + 1);
    }
    return map;
  }, [articles]);

  const popularArticles = useMemo(() => {
    const featured = articles.filter((a) => a.isFeatured);
    const rest = articles.filter((a) => !a.isFeatured);
    return [...featured, ...rest].slice(0, 4);
  }, [articles]);

  const initialLetter = settings.authorName.trim().charAt(0).toUpperCase() || 'K';

  return (
    <aside className="space-y-6 lg:sticky lg:top-24 self-start">
      {tocHeadings && tocHeadings.length > 0 && (
        <section
          aria-label="記事の目次"
          className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-stone-200/70 dark:border-stone-800/70">
            <ListOrdered className="w-4 h-4 text-[#1E40AF] dark:text-[#93C5FD]" />
            <h2 className="text-xs font-bold tracking-wider text-[#161614] dark:text-[#F2F0EB]">
              目次
            </h2>
          </div>
          <nav className="mt-3 space-y-2 max-h-72 overflow-y-auto pr-1">
            {tocHeadings.map((h) => (
              <a
                key={h.id}
                href={`#${h.id}`}
                className={`block text-xs leading-relaxed transition-colors hover:text-[#1E40AF] dark:hover:text-[#93C5FD] ${
                  h.level === 3
                    ? 'pl-3.5 text-stone-500 dark:text-stone-400'
                    : 'font-medium text-stone-700 dark:text-stone-200'
                }`}
              >
                {h.text}
              </a>
            ))}
          </nav>
        </section>
      )}

      {/* Author Profile Card */}
      <section
        aria-label="運営者プロフィール"
        className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] overflow-hidden"
      >
        <div className="h-24 bg-stone-200 dark:bg-stone-900 overflow-hidden relative">
          <CoverImage
            src={settings.profileCoverImage}
            alt="プロフィールカバー"
            category="その他"
            fit="cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent"
          />
        </div>

        <div className="px-5 pb-5">
          <div className="-mt-7 mb-3 relative z-10 flex items-end">
            <div className="w-14 h-14 rounded-full border-2 border-white dark:border-[#181816] bg-[#161614] dark:bg-stone-100 text-white dark:text-[#161614] flex items-center justify-center text-xl font-semibold shadow-xs">
              {initialLetter}
            </div>
          </div>

          <h2 className="text-base font-semibold text-[#161614] dark:text-[#F2F0EB]">
            {settings.authorName}
          </h2>
          <p className="text-xs text-[#1E40AF] dark:text-[#93C5FD] font-medium mt-0.5">
            {settings.authorRole}
          </p>

          <p className="mt-3 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
            {settings.authorBio}
          </p>

          <div className="mt-4 pt-3.5 border-t border-stone-200/70 dark:border-stone-800/70">
            <SocialLinks settings={settings} />
          </div>
        </div>
      </section>

      {/* Popular / Recommended Ranking */}
      {popularArticles.length > 0 && (
        <section
          aria-label="おすすめ・人気記事"
          className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5"
        >
          <h2 className="text-xs font-bold tracking-wider text-[#161614] dark:text-[#F2F0EB] pb-3 border-b border-stone-200/70 dark:border-stone-800/70">
            おすすめ・人気記事
          </h2>
          <ol className="mt-3 divide-y divide-stone-200/70 dark:divide-stone-800/70">
            {popularArticles.map((article, index) => (
              <li key={article.id} className="py-3 first:pt-1 last:pb-0">
                <button
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="w-full flex items-start gap-3 text-left group cursor-pointer"
                >
                  <span className="font-mono-tabular text-xs font-semibold text-stone-400 dark:text-stone-500 pt-0.5 shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="relative w-24 aspect-video rounded-md overflow-hidden bg-stone-100 dark:bg-stone-900 shrink-0 border border-stone-200/70 dark:border-stone-800/70">
                    <CoverImage
                      src={article.coverImage}
                      alt={article.title}
                      category={article.category}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium leading-snug text-[#161614] dark:text-[#F2F0EB] group-hover:text-[#1E40AF] dark:group-hover:text-[#93C5FD] transition-colors line-clamp-2">
                      {article.title}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-stone-400 dark:text-stone-500 mt-1 flex items-center gap-1.5">
                      <span>{article.category} · {article.publishedAt}</span>
                      {article.requiresLogin && (
                        <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" aria-label="会員限定" />
                      )}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Categories Directory */}
      <section
        aria-label="カテゴリー一覧"
        className="rounded-xl border border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#181816] p-5"
      >
        <h2 className="text-xs font-bold tracking-wider text-[#161614] dark:text-[#F2F0EB] pb-3 border-b border-stone-200/70 dark:border-stone-800/70">
          カテゴリー
        </h2>
        <ul className="mt-2 divide-y divide-stone-200/60 dark:divide-stone-800/60">
          <li>
            <button
              type="button"
              onClick={() => onSelectCategory('すべて')}
              className={`w-full py-2.5 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                activeCategory === 'すべて'
                  ? 'font-semibold text-[#1E40AF] dark:text-[#93C5FD]'
                  : 'text-stone-600 dark:text-stone-300 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
              }`}
            >
              <span>すべての記事</span>
              <span className="font-mono-tabular text-stone-400">
                {articles.length}
              </span>
            </button>
          </li>
          {ARTICLE_CATEGORIES.map((cat) => (
            <li key={cat}>
              <button
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`w-full py-2.5 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? 'font-semibold text-[#1E40AF] dark:text-[#93C5FD]'
                    : 'text-stone-600 dark:text-stone-300 hover:text-[#161614] dark:hover:text-[#F2F0EB]'
                }`}
              >
                <span>{cat}</span>
                <span className="font-mono-tabular text-stone-400">
                  {categoryCounts.get(cat) ?? 0}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

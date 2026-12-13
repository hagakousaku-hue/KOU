import { Search } from 'lucide-react';
import type { ArticleCategory } from '../types/blog';

export type PublicRoute =
  | { view: 'storefront' }
  | { view: 'article'; articleId: string };

interface HeaderProps {
  siteName: string;
  activeCategory: ArticleCategory | 'すべて';
  route: PublicRoute;
  isSearchOpen: boolean;
  onSelectCategory: (category: ArticleCategory | 'すべて') => void;
  onToggleSearch: () => void;
}

const NAV_ITEMS: Array<{ label: string; value: ArticleCategory | 'すべて' }> = [
  { label: 'すべて', value: 'すべて' },
  { label: 'Apple製品', value: 'Apple製品' },
  { label: 'ガジェット', value: 'ガジェット' },
  { label: 'AI活用', value: 'AI活用' },
  { label: 'デスク環境', value: 'デスク環境' },
];

export function Header({
  siteName,
  activeCategory,
  route,
  isSearchOpen,
  onSelectCategory,
  onToggleSearch,
}: HeaderProps) {
  const isStorefrontLike = route.view === 'storefront' || route.view === 'article';

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/70 dark:border-stone-800/80 bg-white/95 dark:bg-[#141413]/95 backdrop-blur-md shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand logo image */}
        <button
          type="button"
          onClick={() => onSelectCategory('すべて')}
          aria-label={`${siteName || 'KOU Gadget'} ホームへ`}
          className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E40AF]"
        >
          <img
            src="/assets/aistudio/______________5___1__f4990815.png"
            alt={siteName || 'KOU Gadget'}
            className="h-10 w-auto object-contain dark:brightness-125"
          />
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="カテゴリーナビゲーション"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-400"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = isStorefrontLike && activeCategory === item.value && !isSearchOpen;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSelectCategory(item.value)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E40AF] ${
                  isActive
                    ? 'text-[#161614] dark:text-[#F2F0EB] underline decoration-[#1E40AF] decoration-2 underline-offset-8'
                    : 'hover:text-[#161614] dark:hover:text-[#F2F0EB] hover:underline hover:decoration-stone-300 hover:underline-offset-8'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 reader action (Search) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleSearch}
            aria-expanded={isSearchOpen}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
              isSearchOpen
                ? 'border-[#222222] bg-[#222222] text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-400 dark:hover:border-stone-500'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>検索</span>
          </button>
        </div>
      </div>
    </header>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ExternalLink, Mail, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ArticleCategory, NotificationItem } from '../types/blog';
import { SiteLogoImage } from './SiteLogoImage';

export type PublicRoute =
  | { view: 'storefront' }
  | { view: 'article'; articleId: string }
  | { view: 'contact' };

interface HeaderProps {
  siteName: string;
  logoSrc?: string;
  activeCategory: ArticleCategory | 'すべて';
  route: PublicRoute;
  isSearchOpen: boolean;
  onSelectCategory: (category: ArticleCategory | 'すべて') => void;
  onToggleSearch: () => void;
  onOpenContact: () => void;
  notifications?: NotificationItem[];
  unreadNotificationCount?: number;
  readNotificationIds?: string[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onOpenNotificationLink?: (linkUrl: string) => void;
}

const NAV_ITEMS: Array<{ label: string; value: ArticleCategory | 'すべて' }> = [
  { label: 'すべて', value: 'すべて' },
  { label: 'Apple製品', value: 'Apple製品' },
  { label: 'ガジェット', value: 'ガジェット' },
  { label: 'AI活用', value: 'AI活用' },
  { label: 'その他', value: 'その他' },
];

function formatNotificationDate(ms?: number): string {
  if (!ms) return '';
  try {
    const d = new Date(ms);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  } catch {
    return '';
  }
}

export function Header({
  siteName,
  logoSrc,
  activeCategory,
  route,
  isSearchOpen,
  onSelectCategory,
  onToggleSearch,
  onOpenContact,
  notifications = [],
  unreadNotificationCount = 0,
  readNotificationIds = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenNotificationLink,
}: HeaderProps) {
  const isStorefrontLike = route.view === 'storefront' || route.view === 'article';
  const [hoveredItem, setHoveredItem] = useState<ArticleCategory | 'すべて' | null>(null);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isNotifOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setIsNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotifOpen]);

  const handleNotificationItemClick = (item: NotificationItem) => {
    onMarkNotificationRead?.(item.id);
    if (!item.linkUrl) return;
    setIsNotifOpen(false);
    if (onOpenNotificationLink) {
      onOpenNotificationLink(item.linkUrl);
      return;
    }
    if (
      item.linkUrl.startsWith('https://') ||
      item.linkUrl.startsWith('http://') ||
      item.linkUrl.startsWith('/')
    ) {
      window.location.assign(item.linkUrl);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/70 dark:border-stone-800/80 bg-white/95 dark:bg-[#141413]/95 backdrop-blur-md shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 sm:gap-8">
        {/* Zone 1: Brand logo image */}
        <motion.button
          type="button"
          onClick={() => onSelectCategory('すべて')}
          aria-label={`${siteName || 'KOU Gadget'} ホームへ`}
          whileHover={{ opacity: 0.84 }}
          whileTap={{ scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E40AF]"
        >
          <SiteLogoImage
            src={logoSrc}
            alt={siteName || 'KOU Gadget'}
            className="h-8 md:h-10 w-auto max-w-[144px] md:max-w-[180px] object-contain dark:brightness-125"
          />
        </motion.button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="カテゴリーナビゲーション"
          onMouseLeave={() => setHoveredItem(null)}
          className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600 dark:text-stone-400"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = isStorefrontLike && activeCategory === item.value && !isSearchOpen;
            const isHovered = hoveredItem === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSelectCategory(item.value)}
                onMouseEnter={() => setHoveredItem(item.value)}
                className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E40AF] ${
                  isActive
                    ? 'text-[#161614] dark:text-[#F2F0EB]'
                    : 'hover:text-[#161614] dark:hover:text-[#F2F0EB]'
                }`}
              >
                <span>{item.label}</span>
                {isHovered && !isActive && (
                  <motion.span
                    layoutId="headerHoverPill"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-stone-300 dark:bg-stone-600"
                  />
                )}
                {isActive && (
                  <motion.span
                    layoutId="headerActiveUnderline"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#1E40AF] dark:bg-[#93C5FD]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Reader actions (Contact + Search + Notification Bell) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <motion.button
            type="button"
            onClick={onOpenContact}
            aria-label="お問い合わせ"
            aria-current={route.view === 'contact' ? 'page' : undefined}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className={`inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
              route.view === 'contact'
                ? 'border-[#1E40AF] bg-[#1E40AF] text-white dark:border-[#93C5FD] dark:bg-[#93C5FD] dark:text-[#111110]'
                : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD]'
            }`}
          >
            <Mail className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">お問い合わせ</span>
          </motion.button>

          <motion.button
            type="button"
            onClick={onToggleSearch}
            aria-label="検索"
            aria-expanded={isSearchOpen}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className={`inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
              isSearchOpen
                ? 'border-[#222222] bg-[#222222] text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900'
                : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-400 dark:hover:border-stone-500'
            }`}
          >
            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">検索</span>
          </motion.button>

          {/* Top-Right Notification Bell */}
          <div ref={notifContainerRef} className="relative">
            <motion.button
              type="button"
              onClick={() => setIsNotifOpen((prev) => !prev)}
              aria-label={
                unreadNotificationCount > 0
                  ? `お知らせ通知（未読 ${unreadNotificationCount}件）`
                  : 'お知らせ通知'
              }
              aria-expanded={isNotifOpen}
              aria-haspopup="dialog"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.14 }}
              className={`relative inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
                isNotifOpen
                  ? 'bg-stone-100 text-[#161614] dark:bg-stone-800 dark:text-[#F2F0EB]'
                  : 'text-[#161614] dark:text-[#F2F0EB] hover:bg-stone-100/70 dark:hover:bg-stone-800/70'
              }`}
            >
              <Bell className="w-[18px] h-[18px] stroke-[2]" />
              {unreadNotificationCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 sm:-top-1.5 sm:-right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold font-mono-tabular leading-none flex items-center justify-center ring-2 ring-white dark:ring-[#141413]"
                >
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </motion.button>

            <AnimatePresence>
              {isNotifOpen && (
                <motion.div
                  role="dialog"
                  aria-label="お知らせ一覧"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute right-0 mt-2.5 w-[min(calc(100vw-2rem),360px)] sm:w-[360px] rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181816] shadow-xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-stone-200/80 dark:border-stone-800/80 flex items-center justify-between gap-2 bg-stone-50/70 dark:bg-stone-900/50">
                    <div className="flex items-center gap-2">
                      <Bell className="w-3.5 h-3.5 text-[#1E40AF] dark:text-[#93C5FD]" />
                      <span className="text-xs font-bold text-[#161614] dark:text-[#F2F0EB]">
                        お知らせ
                      </span>
                      {unreadNotificationCount > 0 && (
                        <span className="text-[11px] font-mono-tabular text-[#DC2626] font-semibold">
                          未読 {unreadNotificationCount}件
                        </span>
                      )}
                    </div>
                    {unreadNotificationCount > 0 && onMarkAllNotificationsRead && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E40AF] dark:text-[#93C5FD] hover:underline cursor-pointer"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span>すべて既読</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-[380px] overflow-y-auto divide-y divide-stone-200/70 dark:divide-stone-800/70">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-stone-500 dark:text-stone-400">
                        現在新しいお知らせはありません。
                      </div>
                    ) : (
                      notifications.map((item) => {
                        const isRead = readNotificationIds.includes(item.id);
                        const dateStr = formatNotificationDate(
                          item.createdAtMs ?? item.updatedAtMs,
                        );
                        return (
                          <div
                            key={item.id}
                            onClick={() => handleNotificationItemClick(item)}
                            className={`px-4 py-3.5 transition-colors ${
                              item.linkUrl
                                ? 'cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-900/50'
                                : 'cursor-pointer hover:bg-stone-50/60 dark:hover:bg-stone-900/30'
                            } ${
                              !isRead
                                ? 'bg-[#1E40AF]/[0.03] dark:bg-[#93C5FD]/[0.04]'
                                : ''
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                  isRead
                                    ? 'bg-transparent'
                                    : 'bg-[#DC2626]'
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-[#161614] dark:text-[#F2F0EB] leading-snug">
                                    {item.title}
                                  </p>
                                  {dateStr && (
                                    <span className="text-[10px] font-mono-tabular text-stone-400 dark:text-stone-500 shrink-0">
                                      {dateStr}
                                    </span>
                                  )}
                                </div>
                                {item.body && (
                                  <p className="mt-1 text-xs text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-wrap">
                                    {item.body}
                                  </p>
                                )}
                                {item.linkUrl && (
                                  <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#1E40AF] dark:text-[#93C5FD]">
                                    <span>詳しく見る</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mobile-only scrollable category navigation strip */}
      <nav
        aria-label="モバイルカテゴリーナビゲーション"
        className="md:hidden border-t border-stone-200/60 dark:border-stone-800/60"
      >
        <div className="h-10 px-4 overflow-x-auto no-scrollbar flex items-center">
          <div className="flex items-center gap-5 h-full mx-auto">
            {NAV_ITEMS.map((item) => {
              const isActive =
                isStorefrontLike && activeCategory === item.value && !isSearchOpen;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onSelectCategory(item.value)}
                  className={`relative h-full inline-flex items-center text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E40AF] ${
                    isActive
                      ? 'text-[#161614] dark:text-[#F2F0EB] font-semibold'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#1E40AF] dark:bg-[#93C5FD]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </header>
  );
}

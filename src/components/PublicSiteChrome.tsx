import { motion } from 'motion/react';
import {
  ARTICLE_CATEGORIES,
  type ArticleCategory,
  type SiteSettings,
} from '../types/blog';
import { SiteLogoImage } from './SiteLogoImage';
import { SocialLinks } from './SocialLinks';

export function SiteAnnouncementBar({
  siteSettings,
}: {
  siteSettings: SiteSettings;
}) {
  const raw = siteSettings.announcementText.trim();
  if (!raw) return null;

  const formatted =
    raw.startsWith('＼') || raw.endsWith('／') ? raw : `＼ ${raw} ／`;
  const link = siteSettings.announcementUrl.trim();
  const isExternal = link.startsWith('https://') || link.startsWith('http://');
  const isSafeLink = isExternal || link.startsWith('/');

  return (
    <div
      role="region"
      aria-label="お知らせ"
      className="w-full bg-[#55575B] dark:bg-[#272725] text-white text-center text-[11px] sm:text-[13px] font-medium tracking-wide leading-snug"
    >
      {isSafeLink ? (
        <a
          href={link}
          {...(isExternal
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
          className="block w-full py-2 px-3 sm:px-4 hover:bg-[#484A4E] dark:hover:bg-[#323230] transition-colors"
        >
          {formatted}
        </a>
      ) : (
        <p className="py-2 px-3 sm:px-4">{formatted}</p>
      )}
    </div>
  );
}

export function SiteFooter({
  siteSettings,
  onSelectCategory,
  onOpenContact,
}: {
  siteSettings: SiteSettings;
  onSelectCategory: (cat: ArticleCategory) => void;
  onOpenContact: () => void;
}) {
  return (
    <footer className="border-t border-stone-200/80 dark:border-stone-800/80 bg-white dark:bg-[#141413]">
      <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <SiteLogoImage
            src={siteSettings.headerLogoImage}
            alt={siteSettings.siteName}
            className="h-8 w-auto max-w-[160px] object-contain dark:brightness-125"
          />
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-2 leading-relaxed">
            {siteSettings.siteSubtitle}
          </p>
        </div>

        <div className="w-full sm:w-auto flex flex-col items-center sm:items-end gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-2.5 sm:gap-5 text-xs text-stone-600 dark:text-stone-400">
            {ARTICLE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className="py-1 sm:py-0 hover:text-[#161614] dark:hover:text-[#F2F0EB] transition-colors cursor-pointer"
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="w-full sm:w-auto flex flex-col items-center sm:flex-row sm:flex-wrap sm:items-center gap-4 sm:gap-5">
            <SocialLinks
              settings={siteSettings}
              className="justify-center sm:justify-start"
            />
            <motion.button
              type="button"
              onClick={onOpenContact}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 sm:px-3.5 py-2 text-xs font-semibold rounded-lg border border-stone-200 dark:border-stone-700 text-[#161614] dark:text-[#F2F0EB] hover:border-[#1E40AF] hover:text-[#1E40AF] dark:hover:text-[#93C5FD] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>お問い合わせはこちら</span>
            </motion.button>
          </div>
        </div>
      </div>
      <div className="border-t border-stone-200/70 dark:border-stone-800/70">
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 py-4 text-center">
          <p className="text-[11px] text-stone-500 dark:text-stone-400 tracking-wide">
            ©kou gadget blog
          </p>
        </div>
      </div>
    </footer>
  );
}

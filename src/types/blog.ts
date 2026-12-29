import heroMacbookCover from '../assets/images/hero_apple_macbook_1797143465852.jpg';
import ipadTravertineCover from '../assets/images/card_ipad_creative_1797143467473.jpg';
import mechanicalKeyboardCover from '../assets/images/card_mechanical_keyboard_1797143468187.jpg';
import aiWorkstationCover from '../assets/images/card_ai_workflow_1797143469957.jpg';
import iphoneCameraCover from '../assets/images/card_iphone_camera_1797143470159.jpg';
import deskArchitectureCover from '../assets/images/card_desk_architecture_1797143470755.jpg';

export type ArticleCategory = 'Apple製品' | 'ガジェット' | 'AI活用' | 'その他';

export type ArticleCategoryValue = ArticleCategory | '';

export type ArticleStatus = 'draft' | 'published';

export interface ArticleSpec {
  label: string;
  value: string;
}

export interface ArticleCitation {
  source: string;
  url: string;
  quote: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle?: string;
  slug: string;
  excerpt: string;
  content: string;
  category: ArticleCategoryValue;
  coverImage: string;
  coverCaption: string;
  status: ArticleStatus;
  isFeatured: boolean;
  isMonthly?: boolean;
  readingMinutes: number;
  tags: string[];
  specs: ArticleSpec[];
  citations?: ArticleCitation[];
  authorId: string;
  authorName: string;
  publishedAt: string;
  createdAtMs?: number;
  updatedAtMs?: number;
  isStarterPreview?: boolean;
}

export interface ArticleFormInput {
  title: string;
  subtitle?: string;
  slug: string;
  excerpt: string;
  content: string;
  category: ArticleCategoryValue;
  coverImage: string;
  coverCaption: string;
  status: ArticleStatus;
  isFeatured: boolean;
  isMonthly?: boolean;
  tags: string[];
  specs: ArticleSpec[];
  citations?: ArticleCitation[];
  authorName: string;
  publishedAt: string;
}

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'Apple製品',
  'ガジェット',
  'AI活用',
  'その他',
];

export const OWNER_EMAIL = 'hagakousaku@gmail.com';

export interface GalleryPreset {
  id: string;
  label: string;
  category: ArticleCategory;
  src: string;
  defaultCaption: string;
}

export const CURATED_COVER_GALLERY: GalleryPreset[] = [
  {
    id: 'macbook-studio',
    label: 'MacBook Pro & Studio',
    category: 'Apple製品',
    src: heroMacbookCover,
    defaultCaption: 'Fig. 1 — 自然光が入るオーク材のワークデスクに置かれたMacBook Proと外部ディスプレイ。',
  },
  {
    id: 'ipad-travertine',
    label: 'iPad Pro & Pencil',
    category: 'Apple製品',
    src: ipadTravertineCover,
    defaultCaption: 'Fig. 1 — トラバーチン石の上に置かれた極薄アルミニウム筐体のiPad Proとスタイラス。',
  },
  {
    id: 'mechanical-keyboard',
    label: 'キーボード & オーディオ',
    category: 'ガジェット',
    src: mechanicalKeyboardCover,
    defaultCaption: 'Fig. 1 — ウールフェルトマット上に配置されたコンパクトメカニカルキーボードと周辺機器。',
  },
  {
    id: 'ai-workstation',
    label: 'AI活用 & 夜間書斎',
    category: 'AI活用',
    src: aiWorkstationCover,
    defaultCaption: 'Fig. 1 — 夕暮れの書斎で構造化プロンプトを検証するワークスペース。',
  },
  {
    id: 'iphone-camera',
    label: 'iPhone & コンパクトカメラ',
    category: 'ガジェット',
    src: iphoneCameraCover,
    defaultCaption: 'Fig. 1 — チタニウム製スマートフォンとリネン装丁ノート、単焦点コンパクトカメラ。',
  },
  {
    id: 'claude-code-guide',
    label: 'Claude Code 実践ガイド (16:9)',
    category: 'AI活用',
    src: '/assets/aistudio/_________4fcf6f6c.png',
    defaultCaption: 'Fig. 1 — Claude Codeの正しい使い方を解説する特集サムネイル。',
  },
  {
    id: 'desk-architecture',
    label: '建築的デスク環境',
    category: 'その他',
    src: deskArchitectureCover,
    defaultCaption: 'Fig. 1 — ウォールナット製モニターシェルフと真鍮小物を配した静謐なデスク環境。',
  },
];

export const ARTICLE_LIMITS = {
  titleMax: 160,
  subtitleMax: 120,
  slugMax: 160,
  excerptMax: 400,
  contentMax: 60000,
  coverImageMax: 1000,
  coverCaptionMax: 240,
  authorNameMax: 100,
  publishedAtMax: 40,
  tagsMaxCount: 6,
  tagMaxLength: 30,
  specsMaxCount: 8,
  specLabelMax: 60,
  specValueMax: 160,
  citationsMaxCount: 10,
  citationSourceMax: 160,
  citationUrlMax: 500,
  citationQuoteMax: 400,
} as const;

export interface YouTubeVideoItem {
  title: string;
  url: string;
}

export interface FaqItem {
  question: string;
  answer: string;
  hasContactLink: boolean;
}

export const DEFAULT_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'このブログではどのような記事を扱っていますか？',
    answer:
      'Mac・iPhone・iPadなどのApple製品を中心に、デスク環境を整えるガジェットや、日常・仕事を効率化するAI活用術を実体験ベースで分かりやすく紹介しています。',
    hasContactLink: false,
  },
  {
    question: 'レビュー記事の製品選びや評価の基準を教えてください。',
    answer:
      '実際に使って良かった点だけでなく、気になった点や向いている人・向いていない人も率直にまとめるようにしています。長く使える実用性を重視して紹介しています。',
    hasContactLink: false,
  },
  {
    question: '気になる記事を検索したり、後から見返すことはできますか？',
    answer:
      '画面右上の「検索」からキーワードや製品名で記事を探せるほか、各カテゴリーのナビゲーションからテーマ別に一覧表示できます。',
    hasContactLink: false,
  },
  {
    question: 'YouTube動画と記事はどのように使い分ければいいですか？',
    answer:
      '記事でスペックやポイントを手早く確認し、YouTube動画では実際のサイズ感や使い勝手を映像でチェックしていただけます。',
    hasContactLink: false,
  },
  {
    question: 'レビュー依頼や記事に関する問い合わせはどこから送れますか？',
    answer:
      '製品レビューのご相談や記事内容に関するご質問、ご意見などは、お問い合わせページよりお気軽にご連絡ください。',
    hasContactLink: true,
  },
];

export interface SiteSettings {
  siteName: string;
  siteSubtitle: string;
  authorName: string;
  authorRole: string;
  authorBio: string;
  profileCoverImage: string;
  profileAvatarImage: string;
  headerLogoImage: string;
  socialX: string;
  socialInstagram: string;
  socialTiktok: string;
  socialYoutube: string;
  socialLine: string;
  announcementText: string;
  announcementUrl: string;
  contactSiteUrl: string;
  contactFormUrl: string;
  youtubeVideos: YouTubeVideoItem[];
  youtubeSliderIntervalSec: number;
  faqItems: FaqItem[];
  sitePaused: boolean;
}

export const SITE_SETTINGS_LIMITS = {
  siteNameMax: 60,
  siteSubtitleMax: 160,
  authorNameMax: 60,
  authorRoleMax: 80,
  authorBioMax: 400,
  profileCoverImageMax: 1000,
  profileAvatarImageMax: 1000,
  headerLogoImageMax: 1000,
  socialUrlMax: 300,
  announcementTextMax: 120,
  announcementUrlMax: 300,
  contactSiteUrlMax: 500,
  contactFormUrlMax: 500,
  youtubeVideosMaxCount: 6,
  youtubeVideoTitleMax: 120,
  youtubeVideoUrlMax: 300,
  youtubeSliderIntervalMinSec: 0,
  youtubeSliderIntervalMaxSec: 60,
  faqItemsMaxCount: 15,
  faqQuestionMax: 160,
  faqAnswerMax: 800,
} as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'KOU Gadget',
  siteSubtitle: '日常が少し楽しく、豊かになるApple製品・ガジェット・AI活用の記録',
  authorName: 'KOU',
  authorRole: 'Apple製品・ガジェット・AI実践ログ',
  authorBio:
    'iPadとMacBookを軸に、日々の作業が心地よくなるApple製品やデスク周りのガジェット、実践的なAIの使い方を実体験ベースで綴っています。',
  profileCoverImage: '/src/assets/images/card_desk_architecture_1797143470755.jpg',
  profileAvatarImage: '',
  headerLogoImage: '',
  socialX: 'https://x.com/',
  socialInstagram: 'https://www.instagram.com/',
  socialTiktok: 'https://www.tiktok.com/',
  socialYoutube: 'https://www.youtube.com/',
  socialLine: '',
  announcementText: 'Apple製品・ガジェット・AI活用の最新レビューを公開中！',
  announcementUrl: '',
  contactSiteUrl: 'https://sites.google.com/view/kou-gadget/',
  contactFormUrl: '@kou-g8t43j6TvS3W4Hqb7JtP',
  youtubeVideos: [],
  youtubeSliderIntervalSec: 5,
  faqItems: DEFAULT_FAQ_ITEMS,
  sitePaused: false,
};

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  linkUrl: string;
  isActive: boolean;
  authorId: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface NotificationFormInput {
  title: string;
  body: string;
  linkUrl: string;
  isActive: boolean;
}

export const NOTIFICATION_LIMITS = {
  titleMax: 120,
  bodyMax: 500,
  linkUrlMax: 300,
} as const;

export interface VoiceItem {
  id: string;
  name: string;
  role: string;
  subText: string;
  comment: string;
  avatarImage: string;
  socialUrl: string;
  tags: string[];
  isActive: boolean;
  authorId: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface VoiceFormInput {
  name: string;
  role: string;
  subText: string;
  comment: string;
  avatarImage: string;
  socialUrl: string;
  tags: string[];
  isActive: boolean;
}

export const VOICE_LIMITS = {
  nameMax: 60,
  roleMax: 80,
  subTextMax: 60,
  commentMax: 800,
  avatarImageMax: 1000,
  socialUrlMax: 300,
  tagsMaxCount: 4,
  tagMaxLength: 30,
} as const;

export type ArticleStockStatus = 'idea' | 'writing' | 'ready';

export const ARTICLE_STOCK_STATUS_LABELS: Record<ArticleStockStatus, string> = {
  idea: 'ネタ',
  writing: '作成中',
  ready: '執筆準備OK',
};

export interface ArticleStock {
  id: string;
  title: string;
  category: ArticleCategory;
  content: string;
  referenceUrl: string;
  tags: string[];
  status: ArticleStockStatus;
  authorId: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ArticleStockFormInput {
  title: string;
  category: ArticleCategory;
  content: string;
  referenceUrl: string;
  tags: string[];
  status: ArticleStockStatus;
}

export const ARTICLE_STOCK_LIMITS = {
  titleMax: 160,
  contentMax: 60000,
  referenceUrlMax: 500,
  tagsMaxCount: 6,
  tagMaxLength: 30,
} as const;

export type DigitalBookReadingDirection = 'ltr' | 'rtl';

export interface DigitalBook {
  id: string;
  title: string;
  description: string;
  category: ArticleCategory;
  coverImage: string;
  coverIsAuto: boolean;
  pageCount: number;
  readingDirection: DigitalBookReadingDirection;
  status: ArticleStatus;
  publishedAt: string;
  authorId: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface DigitalBookPage {
  id: string;
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface DigitalBookFormInput {
  title: string;
  description: string;
  category: ArticleCategory;
  coverImage: string;
  coverIsAuto: boolean;
  readingDirection: DigitalBookReadingDirection;
  status: ArticleStatus;
  publishedAt: string;
}

export const DIGITAL_BOOK_LIMITS = {
  titleMax: 120,
  descriptionMax: 400,
  coverImageMax: 1000,
  pageCountMax: 80,
  publishedAtMax: 40,
  pageDataUrlMax: 660000,
} as const;

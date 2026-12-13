export type ArticleCategory = 'Apple製品' | 'ガジェット' | 'AI活用' | 'デスク環境';

export type ArticleStatus = 'draft' | 'published';

export interface ArticleSpec {
  label: string;
  value: string;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: ArticleCategory;
  coverImage: string;
  coverCaption: string;
  status: ArticleStatus;
  isFeatured: boolean;
  readingMinutes: number;
  tags: string[];
  specs: ArticleSpec[];
  authorId: string;
  authorName: string;
  publishedAt: string;
  createdAtMs?: number;
  updatedAtMs?: number;
  isStarterPreview?: boolean;
}

export interface ArticleFormInput {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: ArticleCategory;
  coverImage: string;
  coverCaption: string;
  status: ArticleStatus;
  isFeatured: boolean;
  tags: string[];
  specs: ArticleSpec[];
  authorName: string;
  publishedAt: string;
}

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'Apple製品',
  'ガジェット',
  'AI活用',
  'デスク環境',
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
    src: '/src/assets/images/hero_apple_macbook_1797143465852.jpg',
    defaultCaption: 'Fig. 1 — 自然光が入るオーク材のワークデスクに置かれたMacBook Proと外部ディスプレイ。',
  },
  {
    id: 'ipad-travertine',
    label: 'iPad Pro & Pencil',
    category: 'Apple製品',
    src: '/src/assets/images/card_ipad_creative_1797143467473.jpg',
    defaultCaption: 'Fig. 1 — トラバーチン石の上に置かれた極薄アルミニウム筐体のiPad Proとスタイラス。',
  },
  {
    id: 'mechanical-keyboard',
    label: 'キーボード & オーディオ',
    category: 'ガジェット',
    src: '/src/assets/images/card_mechanical_keyboard_1797143468187.jpg',
    defaultCaption: 'Fig. 1 — ウールフェルトマット上に配置されたコンパクトメカニカルキーボードと周辺機器。',
  },
  {
    id: 'ai-workstation',
    label: 'AI活用 & 夜間書斎',
    category: 'AI活用',
    src: '/src/assets/images/card_ai_workflow_1797143469957.jpg',
    defaultCaption: 'Fig. 1 — 夕暮れの書斎で構造化プロンプトを検証するワークスペース。',
  },
  {
    id: 'iphone-camera',
    label: 'iPhone & コンパクトカメラ',
    category: 'ガジェット',
    src: '/src/assets/images/card_iphone_camera_1797143470159.jpg',
    defaultCaption: 'Fig. 1 — チタニウム製スマートフォンとリネン装丁ノート、単焦点コンパクトカメラ。',
  },
  {
    id: 'desk-architecture',
    label: '建築的デスク環境',
    category: 'デスク環境',
    src: '/src/assets/images/card_desk_architecture_1797143470755.jpg',
    defaultCaption: 'Fig. 1 — ウォールナット製モニターシェルフと真鍮小物を配した静謐なデスク環境。',
  },
];

export const ARTICLE_LIMITS = {
  titleMax: 160,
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
} as const;

export interface SiteSettings {
  siteName: string;
  siteSubtitle: string;
  authorName: string;
  authorRole: string;
  authorBio: string;
  profileCoverImage: string;
  socialX: string;
  socialInstagram: string;
  socialTiktok: string;
  socialYoutube: string;
}

export const SITE_SETTINGS_LIMITS = {
  siteNameMax: 60,
  siteSubtitleMax: 160,
  authorNameMax: 60,
  authorRoleMax: 80,
  authorBioMax: 400,
  profileCoverImageMax: 1000,
  socialUrlMax: 300,
} as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'KOU Gadget',
  siteSubtitle: '日常が少し楽しく、豊かになるApple製品・ガジェット・AI活用の記録',
  authorName: 'KOU',
  authorRole: 'Apple製品・ガジェット・AI実践ログ',
  authorBio:
    'iPadとMacBookを軸に、日々の作業が心地よくなるApple製品やデスク周りのガジェット、実践的なAIの使い方を実体験ベースで綴っています。',
  profileCoverImage: '/src/assets/images/card_desk_architecture_1797143470755.jpg',
  socialX: 'https://x.com/',
  socialInstagram: 'https://www.instagram.com/',
  socialTiktok: 'https://www.tiktok.com/',
  socialYoutube: 'https://www.youtube.com/',
};


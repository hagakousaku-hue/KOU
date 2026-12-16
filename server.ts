import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const GEMINI_MODEL = 'gemini-4-hydrogen';
const OWNER_EMAIL = 'hagakousaku@gmail.com';
const VALID_CATEGORIES = ['Apple製品', 'ガジェット', 'AI活用', 'その他'] as const;

interface FirebaseClientConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseClientConfig {
  const configPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseClientConfig;
}

const firebaseConfig = loadFirebaseConfig();

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface AuthedUser {
  uid: string;
  email: string;
}

interface AuthedRequest extends Request {
  authedUser?: AuthedUser;
}

// Cached Google SecureToken public x509 certificates for verifying Firebase ID tokens
let cachedCerts: { keys: Record<string, string>; expiresAtMs: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now) {
    return cachedCerts.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!res.ok) {
    throw new ApiError(503, '認証証明書の取得に失敗しました。');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  const keys = (await res.json()) as Record<string, string>;
  cachedCerts = { keys, expiresAtMs: now + maxAgeSec * 1000 };
  return keys;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<AuthedUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new ApiError(401, '認証トークンの形式が正しくありません。');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  try {
    header = JSON.parse(decodeBase64Url(headerB64).toString('utf8'));
    payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8'));
  } catch {
    throw new ApiError(401, '認証トークンを解析できませんでした。');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new ApiError(401, '未対応の認証署名方式です。');
  }

  let certs = await getFirebasePublicCerts();
  let certPem = certs[header.kid];
  if (!certPem) {
    // Key rotation: force refresh once
    cachedCerts = null;
    certs = await getFirebasePublicCerts();
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new ApiError(401, '認証鍵が見つかりません。再度ログインしてください。');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isSignatureValid = verifier.verify(certPem, decodeBase64Url(sigB64));
  if (!isSignatureValid) {
    throw new ApiError(401, '認証トークンの署名検証に失敗しました。');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (
    payload.aud !== firebaseConfig.projectId ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw new ApiError(401, '認証セッションの有効期限が切れています。再ログインしてください。');
  }

  const email = typeof payload.email === 'string' ? payload.email : '';
  if (!payload.email_verified || !email) {
    throw new ApiError(403, 'メール確認済みのGoogleアカウントが必要です。');
  }

  if (email !== OWNER_EMAIL) {
    const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId,
    )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(payload.sub)}`;
    const adminCheck = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!adminCheck.ok) {
      throw new ApiError(403, '管理者権限がありません。');
    }
  }

  return { uid: payload.sub, email };
}

async function requireAdminAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: '管理者ログインが必要です。' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length > 8192) {
      res.status(401).json({ error: '認証トークンが無効です。' });
      return;
    }
    req.authedUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    res.status(401).json({ error: '認証の確認に失敗しました。' });
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ApiError(
      503,
      'Gemini API キーが未設定です。AI Studio の Settings > Secrets パネルで GEMINI_API_KEY を設定してください。',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 500;

  if (
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    statusCode === 403
  ) {
    return new ApiError(
      403,
      'Gemini API キーが無効か権限がありません。Settings > Secrets パネルの API キーをご確認ください。',
    );
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
    return new ApiError(
      429,
      'Gemini API の利用上限に達しました。しばらく待ってから再試行するか、Settings > Secrets でキーをご確認ください。',
    );
  }
  if (rawMessage.includes('NOT_FOUND') || statusCode === 404) {
    return new ApiError(
      404,
      'Gemini モデルへの接続に失敗しました。少し時間をおいて再度お試しください。',
    );
  }
  return new ApiError(
    502,
    'Gemini からの応答取得に失敗しました。時間を置いてもう一度お試しください。',
  );
}

async function generateJsonWithRetry<T>(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
): Promise<T> {
  const maxAttempts = 3;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await ai.models.generateContent(params);
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new ApiError(502, 'Gemini から空の応答が返されました。');
      }
      return JSON.parse(text) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxAttempts) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw mapGeminiError(lastError);
}

interface ArticleSummaryInput {
  id: string;
  title: string;
  category: string;
  status: string;
  isFeatured: boolean;
  readingMinutes: number;
  publishedAt: string;
  tags: string[];
  excerpt: string;
  specsCount: number;
  charCount: number;
}

function sanitizeArticleSummaries(raw: unknown): ArticleSummaryInput[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 60).map((item) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      id: String(obj.id ?? '').slice(0, 120),
      title: String(obj.title ?? '').slice(0, 180),
      category: String(obj.category ?? '').slice(0, 40),
      status: obj.status === 'published' ? 'published' : 'draft',
      isFeatured: Boolean(obj.isFeatured),
      readingMinutes: Number(obj.readingMinutes) || 1,
      publishedAt: String(obj.publishedAt ?? '').slice(0, 40),
      tags: Array.isArray(obj.tags)
        ? obj.tags.slice(0, 8).map((t) => String(t).slice(0, 32))
        : [],
      excerpt: String(obj.excerpt ?? '').slice(0, 220),
      specsCount: Number(obj.specsCount) || 0,
      charCount: Number(obj.charCount) || 0,
    };
  });
}

function clampStr(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

const app = express();
app.set('trust proxy', 1);

app.use(express.json({ limit: '256kb' }));

// Redirect /admin -> /admin/ so relative assets resolve cleanly
app.use((req, res, next) => {
  if (req.path === '/admin') {
    const queryIndex = req.originalUrl.indexOf('?');
    const query = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
    res.redirect(302, `/admin/${query}`);
    return;
  }
  next();
});

// 1. Portfolio & Management Audit
app.post(
  '/api/gemini/audit',
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const articles = sanitizeArticleSummaries(body.articles);
      const settingsObj = (
        body.siteSettings && typeof body.siteSettings === 'object' ? body.siteSettings : {}
      ) as Record<string, unknown>;

      const ai = getGeminiClient();
      const prompt = [
        'あなたはApple製品・ガジェット・AI活用などを扱う日本のブログ「KOU Gadget」の専属編集長兼メディア運用アドバイザーです。',
        '以下の現在の記事一覧とサイト設定を分析し、記事管理やサイト運営を良くするための具体的かつ実行可能な提案を日本語で返してください。',
        '',
        '【重要なルール】',
        '- articleActions の articleId と articleTitle は、必ず入力データ内に実在する記事から選んでそのまま一致させてください。',
        '- 存在しない記事IDを作らないでください。記事が0件の場合は articleActions を空配列にしてください。',
        '- 褒めるだけでなく、下書きの公開推進、ピックアップ記事のバランス、タグ・リード文・スペック表の不足、カテゴリー偏りの改善を具体的に指摘してください。',
        '',
        `【サイト設定】\n${JSON.stringify({
          siteName: clampStr(settingsObj.siteName, 80),
          announcementText: clampStr(settingsObj.announcementText, 120),
          youtubeCount: Number(settingsObj.youtubeCount) || 0,
        })}`,
        '',
        `【記事一覧 (${articles.length}件)】\n${JSON.stringify(articles)}`,
      ].join('\n');

      const result = await generateJsonWithRetry<{
        overview: string;
        balanceNotes: Array<{
          area: string;
          status: 'good' | 'attention' | 'opportunity';
          detail: string;
        }>;
        articleActions: Array<{
          articleId: string;
          articleTitle: string;
          priority: 'high' | 'medium' | 'low';
          actionType: 'publish_draft' | 'feature' | 'refresh_meta' | 'expand_content';
          reason: string;
        }>;
        announcementIdea: { text: string; reason: string };
      }>(ai, {
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            '簡潔で誠実な編集者のトーンで、具体的・実践的な運用アドバイスをJSON形式で返してください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: {
                type: Type.STRING,
                description: 'ブログ全体の現状分析と編集方針サマリー（140〜240文字程度）',
              },
              balanceNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    area: { type: Type.STRING, description: '分析項目（例：カテゴリー配分、下書き消化、トップ演出）' },
                    status: {
                      type: Type.STRING,
                      description: 'good / attention / opportunity のいずれか',
                    },
                    detail: { type: Type.STRING, description: '具体的な所見と改善ヒント' },
                  },
                },
              },
              articleActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    articleId: { type: Type.STRING },
                    articleTitle: { type: Type.STRING },
                    priority: {
                      type: Type.STRING,
                      description: 'high / medium / low のいずれか',
                    },
                    actionType: {
                      type: Type.STRING,
                      description:
                        'publish_draft / feature / refresh_meta / expand_content のいずれか',
                    },
                    reason: { type: Type.STRING, description: '推奨する理由と具体アクション' },
                  },
                },
              },
              announcementIdea: {
                type: Type.OBJECT,
                properties: {
                  text: {
                    type: Type.STRING,
                    description: '上部お知らせバー向けの短いキャッチ文（45文字以内）',
                  },
                  reason: { type: Type.STRING, description: 'このお知らせ案をおすすめする理由' },
                },
              },
            },
          },
        },
      });

      const validIds = new Set(articles.map((a) => a.id));
      result.articleActions = (result.articleActions || [])
        .filter((item) => validIds.has(item.articleId))
        .slice(0, 6);

      res.json(result);
    } catch (err) {
      const apiErr = mapGeminiError(err);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  },
);

// 2. Suggest New Article Topics
app.post(
  '/api/gemini/suggest-topics',
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const articles = sanitizeArticleSummaries(body.articles);
      const focusTopic = clampStr(body.focusTopic, 200);
      const preferredCategory = clampStr(body.preferredCategory, 40);

      const ai = getGeminiClient();
      const prompt = [
        'あなたは「KOU Gadget」（Apple製品・ガジェット・AI活用・その他を扱うエディトリアルブログ）の企画編集者です。',
        '既存記事と内容が重複しないように考慮しながら、読者の保存率・満足度が高く、今書くべき新しい記事企画を4本提案してください。',
        '',
        `【既存記事タイトル・カテゴリー一覧】\n${JSON.stringify(
          articles.map((a) => ({ title: a.title, category: a.category, status: a.status })),
        )}`,
        focusTopic ? `【今回フォーカスしたいテーマ・キーワード】\n${focusTopic}` : '',
        preferredCategory &&
        (VALID_CATEGORIES as readonly string[]).includes(preferredCategory)
          ? `【優先したいカテゴリー】\n${preferredCategory}`
          : `【利用可能なカテゴリー】\n${VALID_CATEGORIES.join(' / ')}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const result = await generateJsonWithRetry<{
        editorialNote: string;
        proposals: Array<{
          title: string;
          category: string;
          angle: string;
          reason: string;
          outline: string[];
          tags: string[];
        }>;
      }>(ai, {
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            '落ち着きがあり実体験ベースのレビュー・解説記事を得意とする「KOU Gadget」向けに、読まれる記事企画をJSONで提案してください。categoryは必ず「Apple製品」「ガジェット」「AI活用」「その他」のいずれかにしてください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              editorialNote: {
                type: Type.STRING,
                description: '今回の企画ラインナップ全体の方針コメント（100字程度）',
              },
              proposals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: '読者がクリックしたくなる落ち着いた記事タイトル' },
                    category: {
                      type: Type.STRING,
                      description: 'Apple製品 / ガジェット / AI活用 / その他 のいずれか',
                    },
                    angle: { type: Type.STRING, description: '記事の切り口・読者に届く価値' },
                    reason: { type: Type.STRING, description: '既存記事との補完関係や今書く理由' },
                    outline: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: 'H2見出し構成案（3〜5項目）',
                    },
                    tags: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '記事タグ（2〜4個）',
                    },
                  },
                },
              },
            },
          },
        },
      });

      result.proposals = (result.proposals || []).slice(0, 4).map((p) => ({
        ...p,
        category: (VALID_CATEGORIES as readonly string[]).includes(p.category)
          ? p.category
          : 'ガジェット',
        outline: Array.isArray(p.outline) ? p.outline.slice(0, 6) : [],
        tags: Array.isArray(p.tags) ? p.tags.slice(0, 5) : [],
      }));

      res.json(result);
    } catch (err) {
      const apiErr = mapGeminiError(err);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  },
);

// 3. Draft Full Article from a Proposal
app.post(
  '/api/gemini/draft-article',
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const proposalObj = (
        body.proposal && typeof body.proposal === 'object' ? body.proposal : {}
      ) as Record<string, unknown>;
      const title = clampStr(proposalObj.title, 160);
      if (!title) {
        res.status(400).json({ error: '記事タイトルが指定されていません。' });
        return;
      }
      const category = clampStr(proposalObj.category, 40) || 'ガジェット';
      const angle = clampStr(proposalObj.angle, 300);
      const outline = Array.isArray(proposalObj.outline)
        ? proposalObj.outline.slice(0, 6).map((x) => clampStr(x, 120))
        : [];
      const tags = Array.isArray(proposalObj.tags)
        ? proposalObj.tags.slice(0, 5).map((x) => clampStr(x, 30))
        : [];

      const ai = getGeminiClient();
      const prompt = [
        '以下の企画をもとに、「KOU Gadget」用の日本語ブログ記事の下書きを作成してください。',
        '【トーン＆構成ルール】',
        '- 過度に煽らず、誠実で読みやすい「です・ます」調のエディトリアル文体にする。',
        '- H1(#)は使わず、見出しは ## と ### を使って目次が綺麗に生成されるようにする。',
        '- 必要に応じてMarkdownの比較表や箇条書きを活用する。',
        '- AI活用や設定コマンド・プロンプト例など読者がそのままコピーして使える箇所がある場合は、```copy\\n@title: 見出し\\n本文\\n``` の専用コピペ枠を使って1〜2箇所作成する。',
        '- 著者が後から実体験の感想や写真を差し込めるよう、自然な構成（導入・ポイント・実践・まとめ）で1,400〜2,400文字程度のしっかりした下書きにする。',
        '',
        `タイトル案: ${title}`,
        `カテゴリー: ${category}`,
        angle ? `切り口: ${angle}` : '',
        outline.length > 0 ? `見出し案:\n- ${outline.join('\n- ')}` : '',
        tags.length > 0 ? `タグ候補: ${tags.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const result = await generateJsonWithRetry<{
        title: string;
        slug: string;
        category: string;
        excerpt: string;
        tags: string[];
        specs: Array<{ label: string; value: string }>;
        content: string;
      }>(ai, {
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            'KOU Gadgetの編集アシスタントとして、公開水準に近い構成の日本語Markdown記事下書きをJSONで出力してください。slugは半角英数字とハイフンのみで構成してください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              slug: { type: Type.STRING, description: '例: m4-mac-mini-desk-review' },
              category: { type: Type.STRING },
              excerpt: { type: Type.STRING, description: '80〜160字の記事概要文' },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              specs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                },
                description: '記事冒頭に載せる比較・製品メモ（2〜4件）',
              },
              content: { type: Type.STRING, description: 'Markdown形式の記事本文' },
            },
          },
        },
      });

      result.category = (VALID_CATEGORIES as readonly string[]).includes(result.category)
        ? result.category
        : (VALID_CATEGORIES as readonly string[]).includes(category)
          ? category
          : 'ガジェット';
      result.tags = Array.isArray(result.tags) ? result.tags.slice(0, 6) : tags;
      result.specs = Array.isArray(result.specs) ? result.specs.slice(0, 6) : [];

      res.json(result);
    } catch (err) {
      const apiErr = mapGeminiError(err);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  },
);

// 4. In-Editor Writing & Metadata Support
app.post(
  '/api/gemini/editor-assist',
  requireAdminAuth,
  async (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;
      const mode = body.mode === 'metadata' ? 'metadata' : 'writing';
      const title = clampStr(body.title, 180);
      const category = clampStr(body.category, 40) || 'ガジェット';
      const excerpt = clampStr(body.excerpt, 400);
      const content = clampStr(body.content, 24000);
      const instruction = clampStr(body.instruction, 600);

      if (!title && !content) {
        res.status(400).json({ error: '記事タイトルまたは本文を入力してから実行してください。' });
        return;
      }

      const ai = getGeminiClient();

      if (mode === 'metadata') {
        const result = await generateJsonWithRetry<{
          excerpt: string;
          slug: string;
          tags: string[];
          specs: Array<{ label: string; value: string }>;
        }>(ai, {
          model: GEMINI_MODEL,
          contents: [
            '以下の記事タイトルと本文から、ブログに最適な概要文（リード文）・URLスラッグ・タグ・記事情報メモ（specs）を提案してください。',
            `タイトル: ${title}`,
            `カテゴリー: ${category}`,
            `現在の概要: ${excerpt || '（未入力）'}`,
            `本文:\n${content}`,
          ].join('\n\n'),
          config: {
            systemInstruction:
              '概要文は80〜150字の自然な日本語、slugは英小文字とハイフンのみ、tagsは最大5個、specsは読者の理解を助ける要点を2〜4個生成してください。',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                excerpt: { type: Type.STRING },
                slug: { type: Type.STRING },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                specs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      value: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        });
        res.json(result);
        return;
      }

      const result = await generateJsonWithRetry<{
        summary: string;
        markdown: string;
      }>(ai, {
        model: GEMINI_MODEL,
        contents: [
          '以下の執筆中の記事について、編集者のリクエストに応じたMarkdownテキストを作成してください。',
          `リクエスト: ${instruction || '本文の流れに合わせて自然な追記セクション（見出し＋本文）を作成してください。'}`,
          `タイトル: ${title || '（未入力）'}`,
          `カテゴリー: ${category}`,
          `現在の本文:\n${content}`,
        ].join('\n\n'),
        config: {
          systemInstruction:
            'KOU Gadgetの落ち着いた文体（「です・ます」調）で、そのまま本文へ挿入できる高品質なMarkdownを返してください。読者がコピーできる箇所を作る場合は ```copy フェンスを活用してください。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: '提案内容の短い説明（60字以内）' },
              markdown: { type: Type.STRING, description: '本文へ挿入するMarkdownテキスト' },
            },
          },
        },
      });
      res.json(result);
    } catch (err) {
      const apiErr = mapGeminiError(err);
      res.status(apiErr.status).json({ error: apiErr.message });
    }
  },
);

// Return JSON 404 for unmatched /api/* endpoints
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);

    // MPA fallback: route /admin/* to admin/index.html, others to index.html
    app.use((req, res, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      const targetHtml = req.path.startsWith('/admin')
        ? path.join(ROOT_DIR, 'admin', 'index.html')
        : path.join(ROOT_DIR, 'index.html');
      try {
        const rawHtml = fs.readFileSync(targetHtml, 'utf8');
        vite
          .transformIndexHtml(req.originalUrl, rawHtml)
          .then((html) => {
            res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
          })
          .catch(next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));

    app.get('/admin/*', (_req, res) => {
      res.sendFile(path.join(distDir, 'admin', 'index.html'));
    });

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

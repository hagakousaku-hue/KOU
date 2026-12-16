const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let candidate: string | null = null;

  if (host === 'youtu.be') {
    candidate = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    if (parsed.pathname === '/watch') {
      candidate = parsed.searchParams.get('v');
    } else {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'embed' ||
          segments[0] === 'shorts' ||
          segments[0] === 'live' ||
          segments[0] === 'v')
      ) {
        candidate = segments[1];
      }
    }
  }

  if (candidate && YOUTUBE_ID_REGEX.test(candidate)) {
    return candidate;
  }
  return null;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
}

export function buildYouTubeThumbnailUrl(
  videoId: string,
  quality: 'maxresdefault' | 'hqdefault' = 'maxresdefault',
): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${quality}.jpg`;
}

export interface ArticleYouTubeVideo {
  videoId: string;
  title: string;
  articleId: string;
}

const YOUTUBE_URL_IN_TEXT_REGEX =
  /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/[^\s)\]"'<>]+|youtu\.be\/[^\s)\]"'<>]+)/g;
const MARKDOWN_LINK_REGEX = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;

export function extractYouTubeVideosFromArticles(
  articles: Array<{ id: string; title: string; content: string }>,
  maxCount = 6,
): ArticleYouTubeVideo[] {
  const seen = new Set<string>();
  const results: ArticleYouTubeVideo[] = [];

  for (const article of articles) {
    // Prefer Markdown link captions when present
    const linkMatches = article.content.matchAll(MARKDOWN_LINK_REGEX);
    for (const match of linkMatches) {
      const caption = match[1]?.trim() ?? '';
      const rawUrl = match[2]?.trim() ?? '';
      const videoId = extractYouTubeVideoId(rawUrl);
      if (videoId && !seen.has(videoId)) {
        seen.add(videoId);
        results.push({
          videoId,
          title: caption && caption !== rawUrl ? caption : article.title,
          articleId: article.id,
        });
        if (results.length >= maxCount) return results;
      }
    }

    // Fallback to bare YouTube URLs inside article markdown
    const urlMatches = article.content.matchAll(YOUTUBE_URL_IN_TEXT_REGEX);
    for (const match of urlMatches) {
      const videoId = extractYouTubeVideoId(match[0]);
      if (videoId && !seen.has(videoId)) {
        seen.add(videoId);
        results.push({
          videoId,
          title: article.title,
          articleId: article.id,
        });
        if (results.length >= maxCount) return results;
      }
    }
  }

  return results;
}

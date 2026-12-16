import { useRef, useState, type ReactNode } from 'react';
import { Play } from 'lucide-react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
} from '../lib/youtube';

interface YouTubeEmbedProps {
  videoId: string;
  caption?: string;
  variant?: 'article' | 'card';
  action?: ReactNode;
  onPlayStart?: () => void;
}

export function YouTubeEmbed({
  videoId,
  caption,
  variant = 'article',
  action,
  onPlayStart,
}: YouTubeEmbedProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [useFallbackThumb, setUseFallbackThumb] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const frameRef = useRef<HTMLButtonElement | null>(null);

  const rawBtnX = useMotionValue(0);
  const rawBtnY = useMotionValue(0);
  const btnX = useSpring(rawBtnX, { stiffness: 220, damping: 20 });
  const btnY = useSpring(rawBtnY, { stiffness: 220, damping: 20 });

  const rawImgX = useMotionValue(0);
  const rawImgY = useMotionValue(0);
  const imgX = useSpring(rawImgX, { stiffness: 180, damping: 22 });
  const imgY = useSpring(rawImgY, { stiffness: 180, damping: 22 });

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion || (e.pointerType && e.pointerType !== 'mouse')) return;
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawBtnX.set(nx * 24);
    rawBtnY.set(ny * 24);
    rawImgX.set(nx * -10);
    rawImgY.set(ny * -10);
  };

  const handlePointerLeave = () => {
    rawBtnX.set(0);
    rawBtnY.set(0);
    rawImgX.set(0);
    rawImgY.set(0);
  };

  const thumbnailSrc = buildYouTubeThumbnailUrl(
    videoId,
    useFallbackThumb ? 'hqdefault' : 'maxresdefault',
  );
  const displayLabel = caption?.trim() || 'YouTube動画を再生';

  const playerFrame = (
    <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-stone-200/80 dark:border-stone-800/80 bg-stone-100 dark:bg-stone-900">
      {isPlaying ? (
        <iframe
          src={buildYouTubeEmbedUrl(videoId)}
          title={displayLabel}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="w-full h-full border-0"
        />
      ) : (
        <button
          ref={frameRef}
          type="button"
          onClick={() => {
            setIsPlaying(true);
            onPlayStart?.();
          }}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          aria-label={`${displayLabel}を再生`}
          className="group relative block w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
        >
          <motion.img
            src={thumbnailSrc}
            alt={displayLabel}
            loading="lazy"
            referrerPolicy="no-referrer"
            style={prefersReducedMotion ? undefined : { x: imgX, y: imgY }}
            onLoad={(e) => {
              // YouTube returns a 120x90 placeholder image if maxresdefault is unavailable
              if (!useFallbackThumb && e.currentTarget.naturalWidth === 120) {
                setUseFallbackThumb(true);
              }
            }}
            onError={() => {
              if (!useFallbackThumb) {
                setUseFallbackThumb(true);
              }
            }}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-black/10 group-hover:bg-black/20 transition-colors"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center"
          >
            <motion.span
              style={prefersReducedMotion ? undefined : { x: btnX, y: btnY }}
              className="w-14 h-14 rounded-full bg-white/95 dark:bg-[#181816]/95 text-[#161614] dark:text-[#F2F0EB] border border-stone-200/80 dark:border-stone-700/80 shadow-md flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
            >
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </motion.span>
          </span>
        </button>
      )}
    </div>
  );

  if (variant === 'card') {
    return (
      <div>
        {playerFrame}
        {(caption?.trim() || action) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            {caption?.trim() ? (
              <h3 className="text-sm font-bold leading-snug text-[#222222] dark:text-[#F2F0EB] line-clamp-2 min-w-0">
                {caption.trim()}
              </h3>
            ) : (
              <span />
            )}
            {action && <div className="shrink-0">{action}</div>}
          </div>
        )}
      </div>
    );
  }

  return (
    <span className="block my-7">
      {playerFrame}
      {caption?.trim() && (
        <span className="block mt-2 text-xs text-stone-500 dark:text-stone-400 text-center">
          {caption.trim()}
        </span>
      )}
    </span>
  );
}

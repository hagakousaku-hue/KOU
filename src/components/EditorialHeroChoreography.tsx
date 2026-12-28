import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useResolvedMediaSrc } from '../lib/media';
import type { Article, ArticleCategory, DigitalBook } from '../types/blog';

interface ChoreoItem {
  key: string;
  articleId?: string;
  book?: DigitalBook;
  title: string;
  category: ArticleCategory;
  coverImage: string;
  index: number;
}

interface EditorialHeroChoreographyProps {
  articles: Article[];
  digitalBooks?: DigitalBook[];
  onOpenArticle: (articleId: string) => void;
  onOpenDigitalBook?: (book: DigitalBook) => void;
  onExploreClick?: () => void;
}

const CARD_COUNT = 16;
const CYCLE_MS = 11600;

// Deterministic editorial drift scatter coordinates (normalized to ~1080px reference width)
const DRIFT_POSES: Array<{
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  s: number;
}> = [
  { x: -395, y: -128, z: -40, rx: 14, ry: 22, rz: -12, s: 0.78 },
  { x: -245, y: -158, z: 60, rx: -8, ry: -18, rz: 8, s: 0.66 },
  { x: -72, y: -136, z: -110, rx: 18, ry: 12, rz: -5, s: 0.62 },
  { x: 112, y: -152, z: 85, rx: -10, ry: -24, rz: 11, s: 0.72 },
  { x: 288, y: -124, z: -30, rx: 12, ry: -16, rz: 6, s: 0.76 },
  { x: 422, y: -52, z: 45, rx: -14, ry: -26, rz: -10, s: 0.8 },
  { x: -420, y: 12, z: 35, rx: -12, ry: 26, rz: 9, s: 0.76 },
  { x: -262, y: 92, z: 95, rx: 16, ry: 18, rz: -8, s: 0.88 },
  { x: -102, y: 118, z: -20, rx: -6, ry: -14, rz: 5, s: 0.84 },
  { x: 78, y: 108, z: 110, rx: 12, ry: -20, rz: -11, s: 0.9 },
  { x: 248, y: 84, z: -55, rx: -14, ry: 16, rz: 12, s: 0.78 },
  { x: 392, y: 126, z: 30, rx: 10, ry: -22, rz: -6, s: 0.74 },
  { x: -335, y: 158, z: -85, rx: -8, ry: 20, rz: 14, s: 0.64 },
  { x: -182, y: -12, z: -135, rx: 6, ry: -10, rz: -14, s: 0.56 },
  { x: 185, y: -22, z: -125, rx: -10, ry: 18, rz: 10, s: 0.58 },
  { x: 342, y: -162, z: -70, rx: 8, ry: -20, rz: -9, s: 0.62 },
];

const FALLBACK_PALETTES = [
  'linear-gradient(145deg, #161614 0%, #2C2B28 60%, #1E40AF 100%)',
  'linear-gradient(145deg, #1E3A8A 0%, #1E40AF 55%, #0F172A 100%)',
  'linear-gradient(145deg, #E7E5E0 0%, #D6D3CD 100%)',
  'linear-gradient(145deg, #292524 0%, #57534E 100%)',
  'linear-gradient(145deg, #0F172A 0%, #334155 100%)',
];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Rotates a point (x, y, z) by Euler XYZ (degrees) so all 16 wall cards lie flush on one tilted 3D plane
function rotatePointEuler(
  x: number,
  y: number,
  z: number,
  rxDeg: number,
  ryDeg: number,
  rzDeg: number,
): [number, number, number] {
  const rx = (rxDeg * Math.PI) / 180;
  const ry = (ryDeg * Math.PI) / 180;
  const rz = (rzDeg * Math.PI) / 180;

  // Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x1 = x * cz - y * sz;
  const y1 = x * sz + y * cz;
  const z1 = z;

  // X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const x2 = x1;
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;

  // Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x3 = x2 * cy + z2 * sy;
  const y3 = y2;
  const z3 = -x2 * sy + z2 * cy;

  return [x3, y3, z3];
}

function ChoreoCardSurface({
  item,
}: {
  item: ChoreoItem;
}) {
  const { resolvedSrc, isLoading, hasError } = useResolvedMediaSrc(item.coverImage);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedSrc]);

  const showImg = Boolean(item.coverImage && resolvedSrc && !hasError && !imgFailed);
  const palette = FALLBACK_PALETTES[item.index % FALLBACK_PALETTES.length];
  const isLightFallback = item.index % FALLBACK_PALETTES.length === 2;

  if (showImg) {
    return (
      <img
        src={resolvedSrc}
        alt={item.title}
        loading="eager"
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-contain select-none pointer-events-none"
      />
    );
  }

  return (
    <div
      style={{ background: palette }}
      className={`w-full h-full p-2.5 flex flex-col justify-between select-none ${
        isLightFallback ? 'text-[#161614]' : 'text-[#F8F7F4]'
      }`}
    >
      <span className="text-[8px] font-mono uppercase tracking-wider opacity-70 truncate">
        {isLoading ? 'LOADING' : item.category}
      </span>
      <span className="text-[10px] font-bold leading-tight line-clamp-3">
        {item.title}
      </span>
    </div>
  );
}

export function EditorialHeroChoreography({
  articles,
  digitalBooks = [],
  onOpenArticle,
  onOpenDigitalBook,
  onExploreClick,
}: EditorialHeroChoreographyProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const wallTextRef = useRef<HTMLDivElement | null>(null);
  const ringCaptionRef = useRef<HTMLDivElement | null>(null);

  const progressRef = useRef<number>(prefersReducedMotion ? 0.49 : 0.02);
  const ringSpinRef = useRef(0);
  const ptrXRef = useRef(0);
  const ptrYRef = useRef(0);
  const smoothPtrXRef = useRef(0);
  const smoothPtrYRef = useRef(0);
  const stageWidthRef = useRef(1080);

  const items = useMemo<ChoreoItem[]>(() => {
    const pool: Array<Omit<ChoreoItem, 'index'>> = [];

    for (const a of articles) {
      pool.push({
        key: `art-${a.id}`,
        articleId: a.id,
        title: a.title,
        category: a.category,
        coverImage: a.coverImage,
      });
    }

    for (const b of digitalBooks) {
      pool.push({
        key: `book-${b.id}`,
        book: b,
        title: b.title,
        category: b.category,
        coverImage: b.coverImage,
      });
    }

    if (pool.length === 0) {
      return [];
    }

    const result: ChoreoItem[] = [];
    for (let i = 0; i < CARD_COUNT; i += 1) {
      const src = pool[i % pool.length];
      result.push({
        ...src,
        key: `${src.key}-${i}`,
        index: i,
      });
    }
    return result;
  }, [articles, digitalBooks]);

  // Wall precomputed 4x4 isometric coordinates
  const wallCoords = useMemo(() => {
    const coords: Array<{ x: number; y: number; z: number }> = [];
    const rx = 20;
    const ry = 26;
    const rz = -14;
    for (let i = 0; i < CARD_COUNT; i += 1) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const gx = (col - 1.5) * 162;
      const gy = (row - 1.5) * 102;
      const [wx, wy, wz] = rotatePointEuler(gx, gy, 0, rx, ry, rz);
      coords.push({ x: wx, y: wy, z: wz });
    }
    return { coords, rx, ry, rz };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || items.length === 0) return;

    const updateSize = () => {
      stageWidthRef.current = Math.max(320, stage.clientWidth || 1080);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(stage);

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      ptrXRef.current = clamp((e.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
      ptrYRef.current = clamp((e.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);
    };

    const handlePointerLeave = () => {
      ptrXRef.current = 0;
      ptrYRef.current = 0;
    };

    stage.addEventListener('pointermove', handlePointerMove, { passive: true });
    stage.addEventListener('pointerleave', handlePointerLeave);

    let rafId = 0;
    let lastTime = performance.now();
    let floatClock = 0;

    const applyFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!document.hidden) {
        if (!prefersReducedMotion) {
          floatClock += dt;
          ringSpinRef.current += dt * 0.42;
          progressRef.current = (progressRef.current + (dt * 1000) / CYCLE_MS) % 1;
        }

        // Smooth pointer parallax
        const ptrLerp = 1 - Math.exp(-7 * dt);
        smoothPtrXRef.current += (ptrXRef.current - smoothPtrXRef.current) * ptrLerp;
        smoothPtrYRef.current += (ptrYRef.current - smoothPtrYRef.current) * ptrLerp;

        const p = progressRef.current;
        const w = stageWidthRef.current;
        const isNarrow = w < 640;
        const s = clamp(w / 1080, 0.5, 1.14);

        // Compute blending weights across Drift -> Ring -> Wall -> Drift
        let wDrift = 0;
        let wRing = 0;
        let wWall = 0;

        if (p < 0.24) {
          wDrift = 1;
        } else if (p < 0.36) {
          const t = easeInOutCubic((p - 0.24) / 0.12);
          wDrift = 1 - t;
          wRing = t;
        } else if (p < 0.62) {
          wRing = 1;
        } else if (p < 0.74) {
          const t = easeInOutCubic((p - 0.62) / 0.12);
          wRing = 1 - t;
          wWall = t;
        } else if (p < 0.91) {
          wWall = 1;
        } else {
          const t = easeInOutCubic((p - 0.91) / 0.09);
          wWall = 1 - t;
          wDrift = t;
        }

        const ringRadius = (isNarrow ? 146 : 268) * s;
        const wallOffsetX = isNarrow ? 0 : -210 * s;
        const wallOffsetY = isNarrow ? -44 : 8 * s;
        const camX = smoothPtrXRef.current * 24;
        const camY = smoothPtrYRef.current * 14;
        const tiltYaw = smoothPtrXRef.current * 9;
        const tiltPitch = -smoothPtrYRef.current * 6;

        for (let i = 0; i < CARD_COUNT; i += 1) {
          const el = cardRefs.current[i];
          if (!el) continue;

          // Pose 1: Drift
          const dp = DRIFT_POSES[i % DRIFT_POSES.length];
          const bobY = prefersReducedMotion ? 0 : Math.sin(floatClock * 0.95 + i * 0.8) * 9;
          const bobX = prefersReducedMotion ? 0 : Math.cos(floatClock * 0.6 + i * 1.1) * 6;
          const dx = (dp.x + bobX) * s * (isNarrow ? 0.92 : 1);
          const dy = (dp.y + bobY) * s * (isNarrow ? 1.05 : 1);
          const dz = dp.z * s;

          // Pose 2: Fanned Cylindrical 3D Ring (matching 00:03-00:04 in video)
          const theta = (i / CARD_COUNT) * Math.PI * 2 + ringSpinRef.current;
          const rX = Math.sin(theta) * ringRadius;
          const rZ = Math.cos(theta) * ringRadius;
          const rY = (isNarrow ? 6 : 12) + Math.cos(theta) * 18 * s;
          const rRotY = (theta * 180) / Math.PI + 52;
          const rRotX = -10;
          const rRotZ = 0;
          const rScale = isNarrow ? 0.78 : 0.98;

          // Pose 3: Angled Isometric 4x4 Wall on left (matching 00:06-00:07 in video)
          const wc = wallCoords.coords[i];
          const wX = wallOffsetX + wc.x * s * (isNarrow ? 0.68 : 0.86);
          const wY = wallOffsetY + wc.y * s * (isNarrow ? 0.68 : 0.86);
          const wZ = wc.z * s * (isNarrow ? 0.55 : 0.86);
          const wScale = isNarrow ? 0.62 : 0.86;

          // Weighted blend
          const x = dx * wDrift + rX * wRing + wX * wWall + camX * (wDrift * 0.9 + wRing * 0.45 + wWall * 0.35);
          const y = dy * wDrift + rY * wRing + wY * wWall + camY * (wDrift * 0.9 + wRing * 0.45 + wWall * 0.35);
          const z = dz * wDrift + rZ * wRing + wZ * wWall;
          const rx = dp.rx * wDrift + rRotX * wRing + wallCoords.rx * wWall + tiltPitch;
          const ry = dp.ry * wDrift + rRotY * wRing + wallCoords.ry * wWall + tiltYaw;
          const rz = dp.rz * wDrift + rRotZ * wRing + wallCoords.rz * wWall;
          const sc = dp.s * wDrift + rScale * wRing + wScale * wWall;

          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          el.style.opacity = '1';
        }

        // Sync minimal editorial typographic layers cleanly with zero React state churn
        if (ringCaptionRef.current) {
          const o = clamp(wRing * 1.2 - 0.2, 0, 1);
          ringCaptionRef.current.style.opacity = o.toFixed(3);
          ringCaptionRef.current.style.transform = `translate3d(0, ${((1 - o) * 10).toFixed(1)}px, 0)`;
        }

        if (wallTextRef.current) {
          const o = clamp(wWall * 1.15 - 0.1, 0, 1);
          wallTextRef.current.style.opacity = o.toFixed(3);
          wallTextRef.current.style.transform = `translate3d(${((1 - o) * 18).toFixed(1)}px, 0, 0)`;
          wallTextRef.current.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
        }
      }

      rafId = requestAnimationFrame(applyFrame);
    };

    rafId = requestAnimationFrame(applyFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      stage.removeEventListener('pointermove', handlePointerMove);
      stage.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [items, prefersReducedMotion, wallCoords]);

  if (items.length === 0) return null;

  return (
    <section
      aria-label="KOU Gadget 3D記事ギャラリー"
      className="relative w-full overflow-hidden border-b border-stone-200/70 dark:border-stone-800/70 bg-white dark:bg-[#111110]"
    >
      <div
        ref={stageRef}
        className="relative max-w-[1440px] mx-auto h-[420px] sm:h-[520px] lg:h-[600px] flex items-center justify-center overflow-hidden"
        style={{ perspective: '1350px' }}
      >
        {/* Phase 2 Minimal Caption below Ring */}
        <div
          ref={ringCaptionRef}
          className="pointer-events-none absolute inset-x-0 bottom-6 sm:bottom-8 z-0 text-center select-none"
          style={{ opacity: 0 }}
        >
          <p className="text-xs sm:text-sm font-mono tracking-[0.16em] uppercase text-stone-500 dark:text-stone-400">
            KOU Gadget Archive · {articles.length} Articles
          </p>
        </div>

        {/* Phase 3 Headline: Right-side Minimal CTA matching video 00:06-00:07 */}
        <div
          ref={wallTextRef}
          className="absolute inset-x-4 bottom-8 text-center sm:inset-x-auto sm:right-12 lg:right-16 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 sm:text-right z-20 sm:max-w-[340px]"
          style={{ opacity: 0, pointerEvents: 'none' }}
        >
          <p className="text-lg sm:text-4xl lg:text-[42px] font-medium tracking-[-0.03em] leading-[1.08] text-[#161614] dark:text-[#F2F0EB]">
            記事ウォールから
            <br className="hidden sm:block" />
            <span className="text-stone-400 dark:text-stone-500"> さがす。</span>
          </p>
          {onExploreClick && (
            <button
              type="button"
              onClick={onExploreClick}
              className="mt-2.5 sm:mt-5 inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full border border-[#161614]/80 dark:border-[#F2F0EB]/70 bg-white/95 dark:bg-[#181816]/95 text-xs font-semibold text-[#161614] dark:text-[#F2F0EB] hover:bg-[#1E40AF] hover:border-[#1E40AF] hover:text-white dark:hover:bg-[#93C5FD] dark:hover:border-[#93C5FD] dark:hover:text-[#111110] transition-colors cursor-pointer"
            >
              <span>新着記事を見る</span>
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 3D Choreographed Card Stage */}
        <div
          className="relative w-full h-full flex items-center justify-center z-10 pointer-events-none"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {items.map((item, i) => (
            <button
              key={item.key}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              type="button"
              title={item.title}
              aria-label={`${item.title}を開く`}
              onClick={() => {
                if (item.book && onOpenDigitalBook) {
                  onOpenDigitalBook(item.book);
                } else if (item.articleId) {
                  onOpenArticle(item.articleId);
                }
              }}
              className="pointer-events-auto absolute w-[126px] sm:w-[162px] lg:w-[186px] aspect-video rounded-[4px] overflow-hidden border border-stone-200/80 dark:border-stone-700/80 bg-white dark:bg-[#181816] shadow-[0_14px_30px_-14px_rgba(22,22,20,0.28)] dark:shadow-[0_16px_34px_-14px_rgba(0,0,0,0.72)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] transition-shadow hover:shadow-[0_18px_38px_-12px_rgba(30,64,175,0.34)]"
              style={{
                backfaceVisibility: 'visible',
                transform: 'translate3d(0px, 0px, 0px)',
                opacity: 0,
              }}
            >
              <ChoreoCardSurface item={item} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

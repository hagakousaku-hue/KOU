import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';

function useFinePointerEnabled(): boolean {
  const prefersReducedMotion = useReducedMotion();
  const [hasFinePointer, setHasFinePointer] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setHasFinePointer(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return hasFinePointer && !prefersReducedMotion;
}

/**
 * Disabled continuous full-screen pointer glow to avoid repainting a 640x640
 * GPU layer on every mouse move while keeping the clean editorial canvas.
 */
export function AmbientPointerLight() {
  return null;
}

/**
 * Lightweight static 3D architectural glass frames in wide desktop margins (xl+).
 * Pure CSS transforms with zero scroll/pointer JS listeners or heavy shadow blurs.
 */
export function AmbientSpatialFrames() {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      style={{ perspective: '1200px' }}
      className="hidden xl:block fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      {/* Left upper glass plane */}
      <div
        style={{
          transform: 'rotateY(24deg) rotateX(6deg) rotateZ(-6deg)',
          transformStyle: 'preserve-3d',
        }}
        className="absolute -left-14 top-[22%] w-36 h-52 rounded-[8px] border border-stone-300/55 dark:border-stone-700/55 bg-gradient-to-br from-white/45 via-stone-100/15 to-[#1E40AF]/[0.03] dark:from-white/[0.045] dark:via-stone-700/[0.02] dark:to-[#93C5FD]/[0.04]"
      >
        <div
          style={{ transform: 'translateZ(20px)' }}
          className="absolute inset-3.5 rounded-[5px] border border-[#1E40AF]/20 dark:border-[#93C5FD]/20"
        />
      </div>

      {/* Right mid isometric frame */}
      <div
        style={{
          transform: 'rotateY(-26deg) rotateX(-6deg) rotateZ(7deg)',
          transformStyle: 'preserve-3d',
        }}
        className="absolute -right-12 top-[42%] w-40 h-40 rounded-[8px] border border-[#1E40AF]/20 dark:border-[#93C5FD]/20 bg-gradient-to-bl from-[#1E40AF]/[0.06] via-stone-100/15 to-transparent dark:from-[#93C5FD]/[0.08] dark:via-stone-700/[0.02] dark:to-transparent"
      >
        <div
          style={{ transform: 'translateZ(24px)' }}
          className="absolute inset-4 rounded-[5px] border border-[#1E40AF]/25 dark:border-[#93C5FD]/25"
        />
        <div
          style={{ transform: 'translateZ(10px)' }}
          className="absolute inset-10 rounded-full border border-stone-400/30 dark:border-stone-600/30"
        />
      </div>

      {/* Left lower accent plane */}
      <div
        style={{
          transform: 'rotateY(28deg) rotateX(12deg) rotateZ(-12deg)',
          transformStyle: 'preserve-3d',
        }}
        className="absolute left-5 bottom-[12%] w-24 h-24 rounded-[7px] border border-stone-300/50 dark:border-stone-700/50 bg-gradient-to-tr from-white/35 via-transparent to-[#1E40AF]/[0.04] dark:from-white/[0.04] dark:to-[#93C5FD]/[0.05]"
      >
        <div
          style={{ transform: 'translateZ(16px)' }}
          className="absolute inset-3 border border-[#1E40AF]/20 dark:border-[#93C5FD]/20 rounded-[4px]"
        />
      </div>
    </div>
  );
}

interface PointerCardContextValue {
  mediaRef: React.MutableRefObject<HTMLDivElement | null>;
}

const PointerCardContext = createContext<PointerCardContextValue | null>(null);

interface EditorialPointerCardProps {
  children: ReactNode;
  className?: string;
  /** Maximum pixel shift for nested media frame */
  parallaxRange?: number;
  /** Maximum tilt in degrees around X/Y axes */
  tiltRange?: number;
}

/**
 * Ultra-snappy 3D pointer card using rAF-throttled direct DOM transforms.
 * Zero React re-renders, zero Framer Motion spring loops, zero idle GPU bloat.
 */
export function EditorialPointerCard({
  children,
  className = '',
  parallaxRange = 10,
  tiltRange = 5.5,
}: EditorialPointerCardProps) {
  const enabled = useFinePointerEnabled();
  const cardRef = useRef<HTMLElement | null>(null);
  const mediaRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || (e.pointerType && e.pointerType !== 'mouse')) return;
    const card = cardRef.current;
    if (!card) return;

    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    rafRef.current = requestAnimationFrame(() => {
      const rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
      const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
      const rotY = nx * tiltRange * 2;
      const rotX = -ny * tiltRange * 2;
      card.style.transition = 'transform 90ms ease-out';
      card.style.transform = `perspective(950px) translate3d(0,-5px,0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;

      const media = mediaRef.current;
      if (media) {
        const px = nx * parallaxRange * 2;
        const py = ny * parallaxRange * 2;
        media.style.transition = 'transform 110ms ease-out';
        media.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(1.05)`;
      }
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const card = cardRef.current;
    if (card) {
      card.style.transition = 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)';
      card.style.transform = '';
    }
    const media = mediaRef.current;
    if (media) {
      media.style.transition = 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)';
      media.style.transform = '';
    }
  };

  return (
    <PointerCardContext.Provider value={{ mediaRef }}>
      <article
        ref={cardRef}
        onPointerMove={enabled ? handlePointerMove : undefined}
        onPointerLeave={enabled ? handlePointerLeave : undefined}
        style={enabled ? { transformStyle: 'preserve-3d' } : undefined}
        className={`relative z-0 ${className}`}
      >
        {children}
      </article>
    </PointerCardContext.Provider>
  );
}

interface EditorialParallaxFrameProps {
  children: ReactNode;
  className?: string;
}

/**
 * Lightweight media wrapper driven directly by EditorialPointerCard via ref.
 */
export function EditorialParallaxFrame({
  children,
  className = '',
}: EditorialParallaxFrameProps) {
  const ctx = useContext(PointerCardContext);
  const enabled = useFinePointerEnabled();

  if (!ctx || !enabled) {
    return <div className={`absolute inset-0 w-full h-full ${className}`}>{children}</div>;
  }

  return (
    <div
      ref={ctx.mediaRef}
      className={`absolute inset-0 w-full h-full ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Raises corner badges subtly in Z-space inside a preserve-3d card container.
 */
export function EditorialFloatBadge({
  children,
  className = '',
  depth = 20,
}: {
  children: ReactNode;
  className?: string;
  depth?: number;
}) {
  const enabled = useFinePointerEnabled();
  return (
    <span
      style={
        enabled
          ? {
              transform: `translateZ(${depth}px)`,
            }
          : undefined
      }
      className={`pointer-events-none ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * Fast, snappy section entrance without heavy 3D layout thrash.
 */
export function EditorialDepthReveal({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

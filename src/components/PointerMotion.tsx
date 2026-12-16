import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';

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
 * Editorial pointer light:
 * Soft ambient gallery light gliding across the canvas on desktop fine-pointer devices.
 * Uses only GPU-composited translate3d + opacity.
 */
export function AmbientPointerLight() {
  const enabled = useFinePointerEnabled();
  const [visible, setVisible] = useState(false);

  const rawGlowX = useMotionValue(-700);
  const rawGlowY = useMotionValue(-700);
  const glowX = useSpring(rawGlowX, { stiffness: 110, damping: 22, mass: 0.55 });
  const glowY = useSpring(rawGlowY, { stiffness: 110, damping: 22, mass: 0.55 });

  useEffect(() => {
    if (!enabled) {
      setVisible(false);
      return;
    }

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      rawGlowX.set(e.clientX - 320);
      rawGlowY.set(e.clientY - 320);
      setVisible((prev) => (prev ? prev : true));
    };

    const handleLeave = () => {
      setVisible(false);
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', handleLeave);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      document.documentElement.removeEventListener('mouseleave', handleLeave);
    };
  }, [enabled, rawGlowX, rawGlowY]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    >
      <motion.div
        style={{ x: glowX, y: glowY }}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        className="w-[640px] h-[640px] rounded-full will-change-transform bg-[radial-gradient(circle,rgba(30,64,175,0.085)_0%,rgba(120,113,108,0.04)_40%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(147,197,253,0.11)_0%,rgba(168,162,158,0.045)_42%,transparent_70%)]"
      />
    </div>
  );
}

interface PointerCardContextValue {
  parallaxX: MotionValue<number>;
  parallaxY: MotionValue<number>;
  isHovered: boolean;
}

const PointerCardContext = createContext<PointerCardContextValue | null>(null);

interface EditorialPointerCardProps {
  children: ReactNode;
  className?: string;
  /** Maximum subtle pixel shift for nested media frame (default 9px) */
  parallaxRange?: number;
  /** Maximum tilt in degrees around X/Y axes (default 3.2deg) */
  tiltRange?: number;
}

/**
 * Tactile editorial card container with pointer-driven 3D micro-tilt, elevation,
 * cursor-tracking light sheen, and smooth parallax coordinates for child media.
 */
export function EditorialPointerCard({
  children,
  className = '',
  parallaxRange = 9,
  tiltRange = 3.2,
}: EditorialPointerCardProps) {
  const enabled = useFinePointerEnabled();
  const cardRef = useRef<HTMLElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const normX = useMotionValue(0);
  const normY = useMotionValue(0);
  const smoothX = useSpring(normX, { stiffness: 210, damping: 22, mass: 0.45 });
  const smoothY = useSpring(normY, { stiffness: 210, damping: 22, mass: 0.45 });

  const parallaxX = useTransform(smoothX, [-0.5, 0.5], [-parallaxRange, parallaxRange]);
  const parallaxY = useTransform(smoothY, [-0.5, 0.5], [-parallaxRange, parallaxRange]);

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-tiltRange, tiltRange]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [tiltRange, -tiltRange]);

  const sheenX = useTransform(smoothX, [-0.5, 0.5], [-90, 90]);
  const sheenY = useTransform(smoothY, [-0.5, 0.5], [-60, 60]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || (e.pointerType && e.pointerType !== 'mouse')) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    normX.set(Math.max(-0.5, Math.min(0.5, nx)));
    normY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || (e.pointerType && e.pointerType !== 'mouse')) return;
    setIsHovered(true);
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    normX.set(0);
    normY.set(0);
  };

  return (
    <PointerCardContext.Provider value={{ parallaxX, parallaxY, isHovered }}>
      <motion.article
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={
          enabled
            ? {
                rotateX,
                rotateY,
                transformPerspective: 1000,
              }
            : undefined
        }
        whileHover={enabled ? { y: -5 } : undefined}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-0 will-change-transform ${className}`}
      >
        {enabled && (
          <motion.div
            aria-hidden="true"
            style={{ x: sheenX, y: sheenY }}
            animate={{ opacity: isHovered ? 1 : 0 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-none absolute -inset-3 -z-10 rounded-xl bg-[radial-gradient(circle_at_center,rgba(30,64,175,0.10)_0%,rgba(30,64,175,0.03)_45%,transparent_70%)] dark:bg-[radial-gradient(circle_at_center,rgba(147,197,253,0.12)_0%,rgba(147,197,253,0.04)_45%,transparent_70%)]"
          />
        )}
        {children}
      </motion.article>
    </PointerCardContext.Provider>
  );
}

interface EditorialParallaxFrameProps {
  children: ReactNode;
  className?: string;
}

/**
 * Wraps the image/media inside EditorialPointerCard to apply smooth cursor parallax + subtle zoom.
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
    <motion.div
      style={{ x: ctx.parallaxX, y: ctx.parallaxY }}
      animate={{ scale: ctx.isHovered ? 1.055 : 1 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={`absolute inset-0 w-full h-full will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
}

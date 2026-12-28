import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * Disabled ambient pointer glow.
 */
export function AmbientPointerLight() {
  return null;
}

/**
 * Disabled 3D margin spatial frames.
 */
export function AmbientSpatialFrames() {
  return null;
}

interface EditorialPointerCardProps {
  children: ReactNode;
  className?: string;
  parallaxRange?: number;
  tiltRange?: number;
}

/**
 * Clean flat editorial card container without 3D tilt or perspective transforms.
 */
export function EditorialPointerCard({
  children,
  className = '',
}: EditorialPointerCardProps) {
  return <article className={`relative z-0 ${className}`}>{children}</article>;
}

interface EditorialParallaxFrameProps {
  children: ReactNode;
  className?: string;
}

/**
 * Clean flat media wrapper with subtle 2D hover zoom via CSS.
 */
export function EditorialParallaxFrame({
  children,
  className = '',
}: EditorialParallaxFrameProps) {
  return (
    <div
      className={`absolute inset-0 w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.03] ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Clean flat badge container without Z-space transform.
 */
export function EditorialFloatBadge({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
  depth?: number;
}) {
  return <span className={`pointer-events-none ${className}`}>{children}</span>;
}

/**
 * Lightweight flat fade-in entrance for editorial sections.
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
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.05 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

import type { Variants, Transition } from 'motion/react';

/**
 * Shared Motion animation variants & transition presets.
 * Import from here so all animations stay consistent app-wide.
 */

// ─── Transition Presets ────────────────────────────────────────────────────────

export const spring: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.8,
};

export const springSnappy: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 38,
};

// Explicitly typed as a cubic-bezier tuple so Framer Motion's Easing type is satisfied.
export const atelierEase: [number, number, number, number] = [.16, 1, .3, 1];

export const ease: Transition = {
  duration: 0.22,
  ease: atelierEase,
};

// ─── Modal Variants ───────────────────────────────────────────────────────────

export const backdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit:    { opacity: 0 },
};

export const modalVariants: Variants = {
  initial: { x: '102%' },
  animate: { x: 0 },
  exit:    { x: '102%' },
};

export const modalTransition: Transition = { duration: .7, ease: atelierEase };

// ─── Stagger Container Variants ───────────────────────────────────────────────

export const staggerContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: .65, ease: atelierEase } },
};

// ─── Fade-up (generic reveal) ─────────────────────────────────────────────────

const fadeUpTransition: Transition = { duration: .65, ease: atelierEase };

export const fadeUp: Variants = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: fadeUpTransition },
};

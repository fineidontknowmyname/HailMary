import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import type { Transition } from 'motion/react';
import { atelierEase } from '../../lib/motion';

interface InViewFadeProps {
  children: React.ReactNode;
  className?: string;
  /** Stagger delay in seconds before this element starts animating. */
  delay?: number;
  /** y offset to animate from (default 14px). */
  yOffset?: number;
}

/**
 * Wraps children in a motion.div that fades + slides up into view
 * when the element enters the viewport (fires once).
 */
export function InViewFade({
  children,
  className,
  delay = 0,
  yOffset = 14,
}: InViewFadeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });

  const transition: Transition = {
    duration: .65,
    delay,
    ease: atelierEase,
  };

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y: yOffset }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: yOffset }}
      transition={transition}
    >
      {children}
    </motion.div>
  );
}

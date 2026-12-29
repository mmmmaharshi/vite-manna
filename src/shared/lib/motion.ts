/**
 * Whether the user asked for reduced motion.
 *
 * @returns True when `prefers-reduced-motion: reduce` matches.
 */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

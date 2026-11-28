import { clsx } from "clsx";

/**
 * Joins class names, skipping falsy values. Every call site keeps its
 * utilities conflict-free by construction (no two classes set the same
 * property), so no merge step is needed.
 *
 * @param inputs - Class values accepted by clsx.
 * @returns The joined class string.
 */
export const cn = (...inputs: Parameters<typeof clsx>) => clsx(inputs);

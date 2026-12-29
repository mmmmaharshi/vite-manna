/**
 * Theme preferences, in display order.
 */
export const THEMES = ["system", "light", "dark"] as const;

/**
 * A theme preference token.
 */
export type Theme = (typeof THEMES)[number];

/** Mirrored by the inline bootstrap script in index.html. */
export const THEME_STORAGE_KEY = "manna.theme";

const DARK_THEME_COLOR = "oklch(12% 0.005 285.823)";
const LIGHT_THEME_COLOR = "oklch(0.9702 0 0)";

/**
 * Whether a value is a known theme preference.
 *
 * @param value - The value to check.
 * @returns True for a member of `THEMES`.
 */
export const isTheme = (value: string | number): value is Theme =>
  THEMES.some((theme) => theme === value);

/**
 * Resolves a theme preference against the device color scheme.
 *
 * @param theme - The chosen theme preference.
 * @param systemPrefersDark - Whether the device requests dark mode.
 * @returns The resolved light or dark mode.
 */
export const resolveTheme = (theme: Theme, systemPrefersDark: boolean) =>
  theme === "system" ? (systemPrefersDark ? "dark" : "light") : theme;

/**
 * Applies the theme preference to the document.
 *
 * @param theme - The chosen theme preference.
 * @returns The resolved light or dark mode.
 */
export const applyTheme = (theme: Theme) => {
  const systemPrefersDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = resolveTheme(theme, systemPrefersDark);

  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", resolved === "dark");
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        resolved === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR
      );
  }

  return resolved;
};

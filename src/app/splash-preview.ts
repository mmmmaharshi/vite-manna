import { useSearchParams } from "../shared/lib/search-params";
import { SPLASH_DEFAULT_MESSAGE } from "../shared/ui/splash-view";

/**
 * The splash preview selected by the dev-only toggle.
 */
export type SplashPreviewId = "worst" | "empty" | "progress";

/**
 * The SplashView props a preview drives.
 */
export interface SplashPreview {
  error?: string | null;
  message?: string;
  progress?: number | null;
}

const PREVIEWS: Record<SplashPreviewId, SplashPreview> = {
  empty: { message: "" },
  progress: { message: "Downloading Bible data... 1%", progress: 1 },
  worst: {
    error:
      "UnknownError: The operation failed for reasons unrelated to the database itself (see https://example.com/workspaces/manna/docs/indexeddb-errors?code=UnknownError&attempt=12)",
    message: SPLASH_DEFAULT_MESSAGE,
  },
};

/**
 * Reads the preview id from the URL, if the dev toggle selected one.
 *
 * @param params - The current URL query string.
 * @returns The preview id, or null for the live boot splash.
 */
export const readSplashPreviewId = (params: URLSearchParams) => {
  const raw = params.get("splash");

  if (raw !== "worst" && raw !== "empty" && raw !== "progress") {
    return null;
  }

  const id: SplashPreviewId = raw;

  return id;
};

/**
 * Returns the dev-only splash preview, or null outside dev and by default.
 *
 * @returns The preview props, or null for the live boot splash.
 */
export const useSplashPreview = () => {
  const [searchParams] = useSearchParams();

  if (!import.meta.env.DEV) {
    return null;
  }

  const id = readSplashPreviewId(searchParams);
  const preview: SplashPreview | null = id === null ? null : PREVIEWS[id];

  return preview;
};

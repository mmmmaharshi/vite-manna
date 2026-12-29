import { useEffect, useState } from "react";

import type { BibleStatus } from "../features/setup/hooks/use-bible-status";
import { useBibleStatus } from "../features/setup/hooks/use-bible-status";
import type { BootStatus } from "../shared/lib/boot-status";
import { recordLastCrash } from "../shared/lib/persistence";

const PROGRESS_MESSAGE_DOWNLOADING =
  "Downloading Bible data (~12 MB, once — stay on Wi-Fi)...";
const PROGRESS_MESSAGE_PREPARING = "Preparing Bible data...";
const PROGRESS_MESSAGE_SAVING = "Saving Bible for offline use...";
const BOOT_CHECK_MESSAGE = "Preparing Manna...";
const DOWNLOAD_ERROR_MESSAGE = "Unable to load Bible data. Please try again.";

const PROGRESS_CAP = 95;

/** The boot splash node id, mirrored by the static markup in index.html. */
export const BOOT_SPLASH_ID = "boot-splash";

const BOOT_SPLASH_SELECTOR = `#${BOOT_SPLASH_ID}`;

// WARNING: moving this import into a component breaks the React Compiler build.
const loadInitializeBible = async () => {
  const setup = await import("../features/setup");

  return setup.initializeBible;
};

/**
 * The boot UI state.
 */
export type ShellStatus = BootStatus;

const progressMessage = (progress: number | null) => {
  if (progress === null) {
    return PROGRESS_MESSAGE_DOWNLOADING;
  }

  if (progress < 75) {
    return `${PROGRESS_MESSAGE_DOWNLOADING} ${progress}%`;
  }

  if (progress < 90) {
    return PROGRESS_MESSAGE_PREPARING;
  }

  return PROGRESS_MESSAGE_SAVING;
};

/**
 * The inputs that determine the boot UI state.
 */
export interface ShellReadiness {
  bibleStatus: BibleStatus;
  loadError: string | null;
  isBibleComplete: boolean;
  downloadProgress: number | null;
}

/**
 * Maps boot inputs to the data-loading status shown in the app.
 *
 * @param readiness - The boot inputs.
 * @param handleRetry - The retry action for the error and progress states.
 * @returns The boot status.
 */
export const resolveShellStatus = (
  readiness: ShellReadiness,
  handleRetry: () => void
) => {
  const { bibleStatus, loadError, isBibleComplete, downloadProgress } =
    readiness;

  if (loadError !== null) {
    return { handleRetry, kind: "error", message: loadError } as const;
  }

  if (bibleStatus === "ready" || isBibleComplete) {
    return { kind: "ready" } as const;
  }

  if (bibleStatus === "missing") {
    return {
      kind: "progress",
      message: progressMessage(downloadProgress),
      progress: downloadProgress,
    } as const;
  }

  return {
    kind: "progress",
    message: BOOT_CHECK_MESSAGE,
    progress: null,
  } as const;
};

/**
 * Seeds Bible data in the background while the app shell opens immediately.
 *
 * @returns The current boot status.
 */
export const useAppShell = () => {
  const [downloadProgress, setDownloadProgress] = useState<number | null>(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isBibleComplete, setIsBibleComplete] = useState(false);

  const bibleStatus = useBibleStatus();

  useEffect(() => {
    let mounted = true;

    const seed = new AbortController();

    const initialize = async () => {
      if (bibleStatus !== "missing" || downloadError !== null) {
        return;
      }

      try {
        const initializeBible = await loadInitializeBible();

        if (!mounted) {
          return;
        }

        await initializeBible(
          (nextProgress) => {
            if (!mounted) {
              return;
            }

            setDownloadProgress(
              nextProgress === null
                ? null
                : Math.min(Math.round(nextProgress), PROGRESS_CAP)
            );
          },
          { signal: seed.signal }
        );

        if (mounted) {
          setIsBibleComplete(true);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        if (error instanceof DOMException && error.name === "TimeoutError") {
          if (mounted) {
            setDownloadError(DOWNLOAD_ERROR_MESSAGE);
          }

          return;
        }

        recordLastCrash("Bible initialization failed", String(error));

        if (mounted) {
          setDownloadError(DOWNLOAD_ERROR_MESSAGE);
        }
      }
    };

    void initialize();

    return () => {
      mounted = false;
      seed.abort();
    };
  }, [bibleStatus, downloadError]);

  const handleRetry = () => {
    setDownloadError(null);
    setDownloadProgress(0);
  };

  const status = resolveShellStatus(
    {
      bibleStatus,
      downloadProgress,
      isBibleComplete,
      loadError: downloadError,
    },
    handleRetry
  );

  useEffect(() => {
    document.querySelector(BOOT_SPLASH_SELECTOR)?.remove();
  }, []);

  return status;
};

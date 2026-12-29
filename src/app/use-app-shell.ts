import { useEffect, useState } from "react";

import type { BibleStatus } from "../features/setup/hooks/use-bible-status";
import { useBibleStatus } from "../features/setup/hooks/use-bible-status";
import type { BootStatus } from "../shared/lib/boot-status";
import {
  isBibleReady,
  markBibleReady,
  recordLastCrash,
} from "../shared/lib/persistence";
import { requestPersistentStorage } from "../shared/lib/persistent-storage";

const DOWNLOAD_ERROR_MESSAGE = "Unable to load Bible data. Please try again.";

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

/**
 * The inputs that determine the app shell state.
 */
export interface ShellReadiness {
  bibleStatus: BibleStatus;
  downloadProgress: number | null;
  loadError: string | null;
  isBibleComplete: boolean;
  isKnownSeeded: boolean;
}

/**
 * Maps boot inputs to the screen the shell should show.
 *
 * @param readiness - The boot inputs.
 * @param handleRetry - The retry action for the error state.
 * @returns The boot status.
 */
export const resolveShellStatus = (
  readiness: ShellReadiness,
  handleRetry: () => void
) => {
  const {
    bibleStatus,
    downloadProgress,
    loadError,
    isBibleComplete,
    isKnownSeeded,
  } = readiness;

  if (loadError !== null) {
    return { handleRetry, kind: "error", message: loadError } as const;
  }

  if (isKnownSeeded || bibleStatus === "ready" || isBibleComplete) {
    return { kind: "ready" } as const;
  }

  return { kind: "loading", progress: downloadProgress } as const;
};

/**
 * Seeds Bible data while the app shell is loading.
 *
 * @returns The current boot status.
 */
export const useAppShell = () => {
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [isBibleComplete, setIsBibleComplete] = useState(false);
  const [isKnownSeeded, setIsKnownSeeded] = useState(isBibleReady);

  const bibleStatus = useBibleStatus();
  const hasKnownSeed = isKnownSeeded && bibleStatus !== "missing";

  useEffect(() => {
    if (bibleStatus === "ready" && !isKnownSeeded) {
      markBibleReady();
    }
  }, [bibleStatus, isKnownSeeded]);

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
                : Math.min(Math.round(nextProgress), 95)
            );
          },
          { signal: seed.signal }
        );

        if (mounted) {
          setIsBibleComplete(true);
          setIsKnownSeeded(true);
          markBibleReady();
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
    setDownloadProgress(null);
  };

  const status = resolveShellStatus(
    {
      bibleStatus,
      downloadProgress,
      isBibleComplete,
      isKnownSeeded: hasKnownSeed,
      loadError: downloadError,
    },
    handleRetry
  );

  useEffect(() => {
    if (status.kind === "ready") {
      void requestPersistentStorage();
    }
  }, [status.kind]);

  useEffect(() => {
    document.querySelector(BOOT_SPLASH_SELECTOR)?.remove();
  }, []);

  return status;
};

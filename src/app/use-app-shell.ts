import { useEffect, useState } from "react";

import { useBooks } from "../features/reader/hooks/use-books";
import { useReaderSnapshot } from "../features/reader/hooks/use-reader-snapshot";
import { useReaderStore } from "../features/reader/store/reader-store";
import type { BibleStatus } from "../features/setup/hooks/use-bible-status";
import { useBibleStatus } from "../features/setup/hooks/use-bible-status";
import type { BootStatus } from "../shared/lib/boot-status";
import {
  isBibleReady,
  markBibleReady,
  recordLastCrash,
} from "../shared/lib/persistence";

const DOWNLOAD_ERROR_MESSAGE = "Unable to load Bible data. Please try again.";
const READ_ERROR_MESSAGE =
  "Unable to read your Bible data on this device. Please try again.";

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
  areBooksReady: boolean;
  isSnapshotReady: boolean;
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
    areBooksReady,
    isSnapshotReady,
  } = readiness;

  if (loadError !== null) {
    return { handleRetry, kind: "error", message: loadError } as const;
  }

  if (isKnownSeeded) {
    return { kind: "ready" } as const;
  }

  if (
    (bibleStatus === "ready" || isBibleComplete) &&
    areBooksReady &&
    isSnapshotReady
  ) {
    return { kind: "ready" } as const;
  }

  return { kind: "loading", progress: downloadProgress } as const;
};

/**
 * Seeds Bible data and loads the first chapter while the app shell is loading.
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
  const dataEnabled =
    hasKnownSeed || bibleStatus === "ready" || isBibleComplete;

  const { books, hasLoadedBooks, reloadBooks } = useBooks(dataEnabled);

  const book = useReaderStore((state) => state.book);
  const chapter = useReaderStore((state) => state.chapter);

  const {
    snapshot,
    loadError: snapshotError,
    retrySnapshot,
  } = useReaderSnapshot(book, chapter, undefined, hasLoadedBooks);

  const areBooksReady = hasLoadedBooks;
  const isSnapshotReady = snapshot !== null;

  const booksError =
    areBooksReady && books.length === 0 ? READ_ERROR_MESSAGE : null;

  const loadError = downloadError ?? booksError ?? snapshotError;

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

    if (snapshot === null) {
      retrySnapshot();
    }

    if (books.length === 0) {
      reloadBooks();
    }
  };

  const status = resolveShellStatus(
    {
      areBooksReady,
      bibleStatus,
      downloadProgress,
      isBibleComplete,
      isKnownSeeded: hasKnownSeed,
      isSnapshotReady,
      loadError,
    },
    handleRetry
  );

  useEffect(() => {
    document.querySelector(BOOT_SPLASH_SELECTOR)?.remove();
  }, []);

  return status;
};

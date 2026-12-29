import {
  clearBibleSeed,
  clearChapterCountsCache,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
} from "../../shared/bible";
import { recordLastCrash } from "../../shared/lib/persistence";
import { clearSnapshotCache } from "../reader/hooks/snapshot-cache";
import { parseBiblePayload, readBible } from "./bible-parser";

const BIBLE_URL = "/bible.json";

const SEED_CHUNK_SIZE = 1000;
const PARSED_PERCENT = 75;
const SAVED_PERCENT = 90;
const DOWNLOAD_TIMEOUT_MS = 120_000;

const isMessageRecord = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const seedDirect = async (
  onProgress?: (progress: number | null) => void,
  options?: { signal?: AbortSignal }
) => {
  if (await isBibleSeeded()) {
    onProgress?.(100);

    return true;
  }

  const download = new AbortController();
  const timeoutId = setTimeout(() => {
    download.abort(new DOMException("Download timed out", "TimeoutError"));
  }, DOWNLOAD_TIMEOUT_MS);
  options?.signal?.addEventListener("abort", () => {
    clearTimeout(timeoutId);
    download.abort(options.signal?.reason);
  });

  let response: Response;

  try {
    response = await fetch(BIBLE_URL, { signal: download.signal });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new Error(`Failed to load Bible: ${response.status}`);
  }

  if (response.body === null) {
    throw new Error("Unable to read response stream");
  }

  const total = Number(response.headers.get("content-length")) || 0;

  onProgress?.(total > 0 ? 0 : null);

  const { chapterCounts, verses } = readBible(
    parseBiblePayload(await response.json())
  );

  onProgress?.(PARSED_PERCENT);

  if (chapterCounts.length === 0 || verses.length === 0) {
    throw new Error("Bible data is empty");
  }

  // WARNING: seed only after a good download and parse, or a failure destroys the old data.
  await clearBibleSeed();
  clearSnapshotCache();

  try {
    await putVerses(verses);
  } catch (singleError) {
    try {
      for (let start = 0; start < verses.length; start += SEED_CHUNK_SIZE) {
        const end = Math.min(start + SEED_CHUNK_SIZE, verses.length);

        await putVerses(verses.slice(start, end));
      }
    } catch (chunkError) {
      recordLastCrash("Bible seed failed", String(chunkError));
      throw chunkError instanceof Error ? chunkError : singleError;
    }
  }

  onProgress?.(SAVED_PERCENT);
  await markBibleSeeded(chapterCounts);
  onProgress?.(100);

  return true;
};

const seedInWorker = (
  onProgress?: (progress: number | null) => void,
  options?: { signal?: AbortSignal }
) =>
  new Promise<boolean>((resolve, reject) => {
    let worker: Worker;

    try {
      worker = new Worker(new URL("./bible-seed-worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      seedDirect(onProgress, options).then(resolve, reject);

      return;
    }

    let settled = false;

    const finish = (settle: () => void) => {
      if (settled) {
        return;
      }

      settled = true;
      worker.terminate();
      options?.signal?.removeEventListener("abort", handleAbort);
      settle();
    };

    const handleAbort = () => {
      finish(() => {
        reject(
          options?.signal?.reason ?? new DOMException("Aborted", "AbortError")
        );
      });
    };

    if (options?.signal?.aborted) {
      handleAbort();

      return;
    }

    options?.signal?.addEventListener("abort", handleAbort, { once: true });

    worker.addEventListener("message", (event: MessageEvent) => {
      const data: unknown = event.data;

      if (!isMessageRecord(data) || !("type" in data)) {
        return;
      }

      if (data.type === "progress" && "value" in data) {
        const value = typeof data.value === "number" ? data.value : null;

        if (value === PARSED_PERCENT) {
          clearSnapshotCache();
        }

        onProgress?.(value);

        return;
      }

      if (data.type === "done") {
        clearChapterCountsCache();
        finish(() => resolve(true));

        return;
      }

      if (data.type === "error") {
        const message =
          "message" in data && typeof data.message === "string"
            ? data.message
            : "Unable to load Bible data";
        const name =
          "name" in data && typeof data.name === "string" ? data.name : "";

        finish(() => {
          reject(
            name === "TimeoutError"
              ? new DOMException(message, "TimeoutError")
              : new Error(message)
          );
        });
      }
    });
    worker.addEventListener("error", (event) => {
      finish(() => reject(new Error(event.message)));
    });
  });

/**
 * Downloads the Bible JSON once, then stores it in IndexedDB in chunks.
 *
 * @param onProgress - Receives download and save progress.
 * @param options - Optional abort signal.
 * @returns True once the Bible is seeded.
 */
export const initializeBible = (
  onProgress?: (progress: number | null) => void,
  options?: { signal?: AbortSignal }
) =>
  typeof Worker === "undefined"
    ? seedDirect(onProgress, options)
    : seedInWorker(onProgress, options);

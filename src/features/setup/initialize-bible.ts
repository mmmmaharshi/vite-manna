import {
  clearBibleSeed,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
} from "../../shared/bible";
import { clearSnapshotCache } from "../reader/hooks/snapshot-cache";
import { parseBiblePayload, readBible } from "./bible-parser";

const BIBLE_URL = "/bible.json";

const SEED_CHUNK_SIZE = 1000;
const PARSED_PERCENT = 75;
const SAVED_PERCENT = 90;

/**
 * Downloads the Bible JSON once, then stores it in IndexedDB in chunks.
 *
 * Response.json leaves Content-Encoding (br/gzip) to the platform. Chunks
 * commit serially through a promise chain, and each awaited commit is a yield
 * point, so no extra timer is needed.
 * shortcut: 1000-row transactions dodge the single 31k-row transaction iOS
 * Safari can abort; raise only after measuring a real device.
 *
 * @param onProgress - Receives download and save progress.
 * @returns True once the Bible is seeded.
 */
export const initializeBible = async (
  onProgress?: (progress: number | null) => void
) => {
  if (await isBibleSeeded()) {
    onProgress?.(100);

    return true;
  }

  const response = await fetch(BIBLE_URL);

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

  for (let start = 0; start < verses.length; start += SEED_CHUNK_SIZE) {
    const end = Math.min(start + SEED_CHUNK_SIZE, verses.length);

    // eslint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- chunks must commit serially
    await putVerses(verses.slice(start, end));
    onProgress?.(
      PARSED_PERCENT +
        Math.round((end / verses.length) * (SAVED_PERCENT - PARSED_PERCENT))
    );
  }

  onProgress?.(SAVED_PERCENT);
  await markBibleSeeded(chapterCounts);

  onProgress?.(100);

  return true;
};

import {
  clearBibleSeed,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
} from "../../shared/bible";
import { clearSnapshotCache } from "../reader/hooks/snapshot-cache";
import { parseBibleResponse, readBible } from "./bible-parser";

const BIBLE_URL = "/bible.json";
const DOWNLOAD_WEIGHT = 70;
const PARSED_PERCENT = 75;

/**
 * Downloads the Bible JSON once, then stores it in IndexedDB in a single write.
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

  const total = Number(response.headers.get("content-length")) || 0;

  const reader = response.body?.getReader();

  if (!reader) {
    throw new Error("Unable to read response stream");
  }

  let received = 0;
  const chunks: Array<Uint8Array> = [];

  const readStream = async () => {
    const { done, value } = await reader.read();

    if (done) {
      return;
    }

    chunks.push(value);
    received += value.length;

    if (total > 0) {
      onProgress?.(Math.round((received / total) * DOWNLOAD_WEIGHT));
    }

    await readStream();
  };

  onProgress?.(total > 0 ? 0 : null);
  await readStream();

  const bytes = new Uint8Array(received);

  let position = 0;

  for (const chunk of chunks) {
    bytes.set(chunk, position);
    position += chunk.length;
  }

  onProgress?.(PARSED_PERCENT);

  const { chapterCounts, verses } = readBible(
    parseBibleResponse(new TextDecoder().decode(bytes))
  );

  if (chapterCounts.length === 0 || verses.length === 0) {
    throw new Error("Bible data is empty");
  }

  // WARNING: seed only after a good download and parse, or a failure destroys the old data.
  await clearBibleSeed();
  clearSnapshotCache();
  onProgress?.(90);
  await putVerses(verses);

  await markBibleSeeded(chapterCounts);

  onProgress?.(100);

  return true;
};

import {
  clearBibleSeed,
  isBibleSeeded,
  markBibleSeeded,
  putVerses,
} from "../../shared/bible";
import { parseBiblePayload, readBible } from "./bible-parser";

declare let self: DedicatedWorkerGlobalScope;

const BIBLE_URL = "/bible.json";
const SEED_CHUNK_SIZE = 1000;
const PARSED_PERCENT = 75;
const SAVED_PERCENT = 90;
const DOWNLOAD_TIMEOUT_MS = 120_000;

const postProgress = (value: number | null) => {
  self.postMessage({ type: "progress", value });
};

const run = async () => {
  if (await isBibleSeeded()) {
    postProgress(100);
    self.postMessage({ type: "done" });

    return;
  }

  const download = new AbortController();
  const timeoutId = setTimeout(() => {
    download.abort(new DOMException("Download timed out", "TimeoutError"));
  }, DOWNLOAD_TIMEOUT_MS);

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

  postProgress(total > 0 ? 0 : null);

  const { chapterCounts, verses } = readBible(
    parseBiblePayload(await response.json())
  );

  postProgress(PARSED_PERCENT);

  if (chapterCounts.length === 0 || verses.length === 0) {
    throw new Error("Bible data is empty");
  }

  await clearBibleSeed();

  try {
    await putVerses(verses);
  } catch (singleError) {
    try {
      for (let start = 0; start < verses.length; start += SEED_CHUNK_SIZE) {
        const end = Math.min(start + SEED_CHUNK_SIZE, verses.length);

        await putVerses(verses.slice(start, end));
      }
    } catch (chunkError) {
      throw chunkError instanceof Error ? chunkError : singleError;
    }
  }

  postProgress(SAVED_PERCENT);
  await markBibleSeeded(chapterCounts);
  postProgress(100);
  self.postMessage({ type: "done" });
};

try {
  await run();
} catch (error) {
  const isDomError = error instanceof DOMException;

  self.postMessage({
    type: "error",
    message: error instanceof Error ? error.message : String(error),
    name: isDomError ? error.name : "",
  });
}

// Builds the versioned columnar Bible seed (Tier1): Uint8 id/chapter/verse
// columns, text offsets, and a pre-normalized textSearch column (NFC+lower
// at build time so clients never normalize 31k rows on boot).
// Zero deps; Brotli via node:zlib when available. Usage: node scripts/build-bible-assets.mjs
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";

const norm = (s) => s.normalize("NFC").toLowerCase();

const payload = JSON.parse(
  readFileSync(new URL("../public/bible.json", import.meta.url))
);
const book = [],
  chapter = [],
  verse = [],
  id = [],
  texts = [],
  search = [];
let offsets = [],
  at = 0;
for (const [bi, b] of payload.Book.entries())
  for (const [ci, c] of b.Chapter.entries())
    for (const [vi, r] of c.Verse.entries()) {
      book.push(bi + 1);
      chapter.push(ci + 1);
      verse.push(vi + 1);
      id.push(Number(r.Verseid));
      texts.push(r.Verse);
      search.push(norm(r.Verse));
      offsets.push(at);
      at += r.Verse.length + 1;
    }
const manifest = {
  version: 1,
  counts: { books: payload.Book.length, verses: id.length },
  hash: "",
};
const columns = {
  book,
  chapter,
  verse,
  id,
  offsets,
  text: texts.join("\n"),
  textSearch: search.join("\n"),
};
manifest.hash = createHash("sha256").update(columns.textSearch).digest("hex");
// The trigram index itself is built client-side into IndexedDB
// (buildTrigramIndex), so the artifact stays a lean columnar seed.
const out = { manifest, columns };
const json = JSON.stringify(out);
const base2 = new URL("../public/bible-assets.json", import.meta.url);
writeFileSync(base2, json);
try {
  writeFileSync(
    new URL("../public/bible-assets.json.br", import.meta.url),
    brotliCompressSync(json)
  );
} catch {
  /* brotli optional; plain JSON is the fallback */
}
console.log("verses=" + id.length + " hash=" + manifest.hash.slice(0, 12));

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import {
  buildPermalinkUrl,
  formatReference,
  parseSharedVerse,
} from "./reference";

describe(formatReference, () => {
  it("names the book and chapter, and appends the verse when given", () => {
    expect(formatReference(1, 1)).toBe("ఆదికాండము 1");
    expect(formatReference(43, 3)).toBe("యోహాను 3");
    expect(formatReference(43, 3, 16)).toBe("యోహాను 3:16");
  });
});

describe(parseSharedVerse, () => {
  it("finds a verse permalink in shared URLs and text", () => {
    expect(
      parseSharedVerse(
        "https://holymanna.maharshi.work/?book=43&chapter=3&verse=16"
      )
    ).toStrictEqual({ book: 43, chapter: 3, verse: 16 });
    expect(
      parseSharedVerse("Read this: https://manna.test/?chapter=1&book=1.")
    ).toStrictEqual({ book: 1, chapter: 1, verse: null });
  });

  it("ignores text without a Manna verse link", () => {
    expect(parseSharedVerse("")).toBeNull();
    expect(
      parseSharedVerse("https://example.com/?book=1&chapter=1")
    ).toStrictEqual({ book: 1, chapter: 1, verse: null });
    expect(parseSharedVerse("John 3:16")).toBeNull();
  });
});

describe(buildPermalinkUrl, () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      location: new URL("https://manna.test/?book=1&chapter=1#stale"),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sets the verse params and drops hash and stale params", () => {
    expect(buildPermalinkUrl(43, 3, 16)).toBe(
      "https://manna.test/?book=43&chapter=3&verse=16"
    );
  });
});

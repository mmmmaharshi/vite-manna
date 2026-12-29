import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import {
  clearLastCrash,
  loadFontSize,
  loadInitialState,
  loadKeepScreenOn,
  loadTheme,
  readLastCrash,
  recordLastCrash,
  rememberChapter,
  resolveReaderLocation,
  saveReaderLocation,
  setStoredFontSize,
  setStoredKeepScreenOn,
  setStoredTheme,
} from "./persistence";

interface StoredFixture {
  book: number;
  chapter: number | string;
  chaptersByBook?: Record<string, number | string>;
}

const stored = (value: StoredFixture) => JSON.stringify(value);

const createStorage = () => {
  const entries = new Map<string, string>();

  return {
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    removeItem: (key: string) => {
      entries.delete(key);
    },
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
  };
};

describe(resolveReaderLocation, () => {
  it("falls back to Genesis 1 with no URL and no stored value", () => {
    expect(resolveReaderLocation("", null)).toStrictEqual({
      book: 1,
      chapter: 1,
      chaptersByBook: {},
      permalinkVerse: null,
    });
  });

  it("restores the stored book, chapter and per-book chapters", () => {
    const state = resolveReaderLocation(
      "",
      stored({
        book: 43,
        chapter: 3,
        chaptersByBook: { 19: 100, 43: 3 },
      })
    );

    expect(state.book).toBe(43);
    expect(state.chapter).toBe(3);
    expect(state.chaptersByBook).toStrictEqual({ 19: 100, 43: 3 });
    expect(state.permalinkVerse).toBeNull();
  });

  it("lets the URL win over the stored value and keeps the verse", () => {
    const state = resolveReaderLocation(
      "?book=66&chapter=22&verse=21",
      stored({ book: 1, chapter: 1 })
    );

    expect(state.book).toBe(66);
    expect(state.chapter).toBe(22);
    expect(state.permalinkVerse).toBe(21);
    expect(state.chaptersByBook).toStrictEqual({ 66: 22 });
  });

  it("survives corrupt or out-of-range values", () => {
    expect(resolveReaderLocation("", "not json").book).toBe(1);
    expect(resolveReaderLocation("", "[]").book).toBe(1);
    expect(
      resolveReaderLocation("", stored({ book: 999, chapter: 3 })).book
    ).toBe(1);
    expect(
      resolveReaderLocation("", stored({ book: 43, chapter: "x" })).book
    ).toBe(1);
    expect(resolveReaderLocation("?book=abc&chapter=3", null)).toStrictEqual({
      book: 1,
      chapter: 1,
      chaptersByBook: {},
      permalinkVerse: null,
    });
  });

  it("drops per-book chapters that are not positive integers", () => {
    const state = resolveReaderLocation(
      "",
      stored({
        book: 43,
        chapter: 3,
        chaptersByBook: { 19: "x", 43: 3, bad: 2 },
      })
    );

    expect(state.chaptersByBook).toStrictEqual({ 43: 3 });
  });
});

describe("stored reader state", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createStorage());
    vi.stubGlobal("window", { location: { search: "" } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("round-trips the reader location", () => {
    saveReaderLocation({ book: 43, chapter: 3, chaptersByBook: { 43: 3 } });

    expect(loadInitialState()).toStrictEqual({
      book: 43,
      chapter: 3,
      chaptersByBook: { 43: 3 },
      permalinkVerse: null,
    });
  });

  it("prefers the URL over the stored location", () => {
    saveReaderLocation({ book: 43, chapter: 3, chaptersByBook: {} });
    vi.stubGlobal("window", { location: { search: "?book=2&chapter=5" } });

    expect(loadInitialState()).toMatchObject({ book: 2, chapter: 5 });
  });

  it("defaults the font size and round-trips a stored one", () => {
    expect(loadFontSize()).toBe("sm");

    setStoredFontSize("xl");

    expect(loadFontSize()).toBe("xl");
  });

  it("ignores a stored font size that is not a size", () => {
    localStorage.setItem("manna.reader-font-size", "huge");

    expect(loadFontSize()).toBe("sm");
  });

  it("defaults the theme to system and round-trips a stored one", () => {
    expect(loadTheme()).toBe("system");

    setStoredTheme("dark");

    expect(loadTheme()).toBe("dark");
  });

  it("ignores a stored theme that is not a theme", () => {
    localStorage.setItem("manna.theme", "sepia");

    expect(loadTheme()).toBe("system");
  });

  it("round-trips the keep-screen-on preference", () => {
    expect(loadKeepScreenOn()).toBe(false);

    setStoredKeepScreenOn(true);

    expect(loadKeepScreenOn()).toBe(true);
  });
});

describe("storage failures", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("falls back when localStorage is unavailable", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    });
    vi.stubGlobal("window", { location: { search: "" } });

    vi.resetModules();
    const persistence = await import("./persistence");

    expect(persistence.loadInitialState().book).toBe(1);
    expect(persistence.loadFontSize()).toBe("sm");
    expect(persistence.loadTheme()).toBe("system");
    persistence.saveReaderLocation({ book: 1, chapter: 1, chaptersByBook: {} });
    persistence.setStoredFontSize("lg");
    persistence.setStoredTheme("dark");
    expect(persistence.resolveReaderLocation("", "not json").book).toBe(1);
  });
});

describe("last crash", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createStorage());
    vi.stubGlobal("window", { location: { search: "" } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns null when nothing was recorded", () => {
    expect(readLastCrash()).toBeNull();
  });

  it("round-trips the crash report", () => {
    recordLastCrash("boom", "at render");

    const crash = readLastCrash();

    expect(crash).toMatchObject({ detail: "at render", message: "boom" });
    expect(crash?.time).toBeTypeOf("number");
  });

  it("ignores a corrupt payload", () => {
    localStorage.setItem("manna.last-crash", "{nope");

    expect(readLastCrash()).toBeNull();
  });

  it("ignores a payload with the wrong shape", () => {
    localStorage.setItem(
      "manna.last-crash",
      JSON.stringify({ message: 42, time: "now" })
    );

    expect(readLastCrash()).toBeNull();
  });

  it("clears the recorded crash", () => {
    recordLastCrash("boom");
    clearLastCrash();

    expect(readLastCrash()).toBeNull();
  });
});

describe(rememberChapter, () => {
  it("recalls the stored chapter and defaults to one", () => {
    expect(rememberChapter({ 43: 3 }, 43)).toBe(3);
    expect(rememberChapter({}, 43)).toBe(1);
  });
});

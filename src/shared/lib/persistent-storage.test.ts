import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { requestPersistentStorage } from "./persistent-storage";

describe(requestPersistentStorage, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("skips the request when storage is already persistent", async () => {
    let persistCalls = 0;

    vi.stubGlobal("navigator", {
      storage: {
        persist: () => {
          persistCalls += 1;

          return Promise.resolve(true);
        },
        persisted: () => Promise.resolve(true),
      },
    });

    expect(await requestPersistentStorage()).toBe(true);
    expect(persistCalls).toBe(0);
  });

  it("requests persistent storage when it is not granted yet", async () => {
    let persistCalls = 0;

    vi.stubGlobal("navigator", {
      storage: {
        persist: () => {
          persistCalls += 1;

          return Promise.resolve(true);
        },
        persisted: () => Promise.resolve(false),
      },
    });

    expect(await requestPersistentStorage()).toBe(true);
    expect(persistCalls).toBe(1);
  });

  it("returns false when the API is unavailable", async () => {
    vi.stubGlobal("navigator", {});

    expect(await requestPersistentStorage()).toBe(false);
  });
});

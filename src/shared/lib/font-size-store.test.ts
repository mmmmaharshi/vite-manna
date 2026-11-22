import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import type { useFontSizeStore as UseFontSizeStore } from "./font-size-store";

let useFontSizeStore: typeof UseFontSizeStore;

const createStorage = () => {
  const entries = new Map<string, string>();

  return {
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    removeItem: (key: string) => entries.delete(key),
    setItem: (key: string, value: string) => entries.set(key, value),
  };
};

const createStorageWith = (initial: Record<string, string>) => {
  const storage = createStorage();

  for (const [key, value] of Object.entries(initial)) {
    storage.setItem(key, value);
  }

  return storage;
};

describe("font size store", () => {
  beforeAll(async () => {
    vi.stubGlobal("window", { location: { search: "" } });
    vi.stubGlobal("localStorage", createStorage());

    ({ useFontSizeStore } = await import("./font-size-store"));
  });

  it("persists the chosen size", () => {
    useFontSizeStore.getState().setFontSize("xl");

    expect(useFontSizeStore.getState().fontSize).toBe("xl");
    expect(localStorage.getItem("manna.reader-font-size")).toBe("xl");
  });

  it("honors a previously stored size on load", async () => {
    vi.stubGlobal(
      "localStorage",
      createStorageWith({ "manna.reader-font-size": "lg" })
    );
    vi.resetModules();

    const fresh = await import("./font-size-store");

    expect(fresh.useFontSizeStore.getState().fontSize).toBe("lg");
  });
});

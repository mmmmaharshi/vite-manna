import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import type { useWakeLockStore as UseWakeLockStore } from "./wake-lock-store";

let useWakeLockStore: typeof UseWakeLockStore;

const createStorage = () => {
  const entries = new Map<string, string>();

  return {
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    removeItem: (key: string) => entries.delete(key),
    setItem: (key: string, value: string) => entries.set(key, value),
  };
};

describe("wake lock store", () => {
  beforeAll(async () => {
    vi.stubGlobal("localStorage", createStorage());

    ({ useWakeLockStore } = await import("./wake-lock-store"));
  });

  it("persists the keep-screen-on preference", () => {
    useWakeLockStore.getState().setKeepScreenOn(true);

    expect(useWakeLockStore.getState().keepScreenOn).toBe(true);
    expect(localStorage.getItem("manna.keep-screen-on")).toBe("true");
  });
});

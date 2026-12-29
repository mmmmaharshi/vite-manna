import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import type {
  resolveShellStatus as ResolveShellStatus,
  ShellReadiness,
} from "./use-app-shell";

let resolveShellStatus: typeof ResolveShellStatus;
let ready: ShellReadiness;

const handleRetry = vi.fn<() => void>();

const createStorage = () => {
  const entries = new Map<string, string>();

  return {
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    removeItem: (key: string) => entries.delete(key),
    setItem: (key: string, value: string) => entries.set(key, value),
  };
};

describe("shell status", () => {
  beforeAll(async () => {
    vi.stubGlobal("window", { location: { search: "" } });
    vi.stubGlobal("localStorage", createStorage());

    ({ resolveShellStatus } = await import("./use-app-shell"));

    ready = {
      bibleStatus: "ready",
      downloadProgress: null,
      isBibleComplete: false,
      isKnownSeeded: false,
      loadError: null,
    };
  });

  it("routes load failures to the error state", () => {
    const status = resolveShellStatus(
      { ...ready, loadError: "Unable to read your Bible data" },
      handleRetry
    );

    expect(status).toMatchObject({
      handleRetry,
      kind: "error",
      message: "Unable to read your Bible data",
    });
  });

  it("prefers the error state over loading", () => {
    const status = resolveShellStatus(
      {
        ...ready,
        bibleStatus: "missing",
        loadError: "boom",
      },
      handleRetry
    );

    expect(status.kind).toBe("error");
  });

  it("shows the loading page while the seed is checking or downloading", () => {
    expect(
      resolveShellStatus({ ...ready, bibleStatus: "checking" }, handleRetry)
    ).toStrictEqual({ kind: "loading", progress: null });

    expect(
      resolveShellStatus({ ...ready, bibleStatus: "missing" }, handleRetry)
    ).toStrictEqual({ kind: "loading", progress: null });
  });

  it("passes download progress to the loading screen", () => {
    expect(
      resolveShellStatus(
        {
          ...ready,
          bibleStatus: "missing",
          downloadProgress: 64,
        },
        handleRetry
      )
    ).toStrictEqual({ kind: "loading", progress: 64 });
  });

  it("opens the app once the first seed completes", () => {
    expect(
      resolveShellStatus(
        { ...ready, bibleStatus: "missing", isBibleComplete: true },
        handleRetry
      )
    ).toStrictEqual({ kind: "ready" });
  });

  it("opens immediately on a device with a completed local seed", () => {
    expect(
      resolveShellStatus(
        {
          ...ready,
          bibleStatus: "checking",
          isKnownSeeded: true,
        },
        handleRetry
      )
    ).toStrictEqual({ kind: "ready" });
  });

  it("reaches the reader when everything is ready", () => {
    expect(resolveShellStatus(ready, handleRetry)).toStrictEqual({
      kind: "ready",
    });
  });
});

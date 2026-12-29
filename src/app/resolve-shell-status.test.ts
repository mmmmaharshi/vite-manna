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

  it("prefers the error state over the download progress", () => {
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

  it("runs the progress bar indeterminate without a content length", () => {
    const status = resolveShellStatus(
      {
        ...ready,
        bibleStatus: "missing",
        downloadProgress: null,
      },
      handleRetry
    );

    expect(status.kind).toBe("progress");

    expect(status).toMatchObject({
      message: "Downloading Bible data (~12 MB, once — stay on Wi-Fi)...",
      progress: null,
    });
  });

  it("shows the download percentage while receiving", () => {
    const status = resolveShellStatus(
      {
        ...ready,
        bibleStatus: "missing",
        downloadProgress: 50,
      },
      handleRetry
    );

    expect(status).toMatchObject({
      kind: "progress",
      message: "Downloading Bible data (~12 MB, once — stay on Wi-Fi)... 50%",
      progress: 50,
    });
  });

  it("holds the bar at the saving step once the download completes", () => {
    const status = resolveShellStatus(
      {
        ...ready,
        bibleStatus: "missing",
        downloadProgress: 95,
      },
      handleRetry
    );

    expect(status).toMatchObject({
      kind: "progress",
      message: "Saving Bible for offline use...",
      progress: 95,
    });
  });

  it("shows the preparing message while checking storage", () => {
    const status = resolveShellStatus(
      { ...ready, bibleStatus: "checking" },
      handleRetry
    );

    expect(status).toStrictEqual({
      kind: "progress",
      message: "Preparing Manna...",
      progress: null,
    });
  });

  it("opens the app once the seed completes", () => {
    expect(
      resolveShellStatus(
        { ...ready, bibleStatus: "missing", isBibleComplete: true },
        handleRetry
      )
    ).toStrictEqual({ kind: "ready" });
  });

  it("reaches the reader when the Bible is already seeded", () => {
    expect(resolveShellStatus(ready, handleRetry)).toStrictEqual({
      kind: "ready",
    });
  });
});

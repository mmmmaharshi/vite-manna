import { describe, expect, it } from "vite-plus/test";

import { readSplashPreviewId } from "./splash-preview";

describe(readSplashPreviewId, () => {
  it("reads each fixture id", () => {
    for (const id of ["worst", "empty", "progress"] as const) {
      expect(readSplashPreviewId(new URLSearchParams(`splash=${id}`))).toBe(id);
    }
  });

  it("returns null without the param or with an unknown value", () => {
    expect(readSplashPreviewId(new URLSearchParams(""))).toBeNull();
    expect(readSplashPreviewId(new URLSearchParams("splash=nope"))).toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { applyTheme, isTheme, resolveTheme } from "./theme";

describe("theme resolution", () => {
  it("resolves system against the device preference", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("honors explicit preferences over the device", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("accepts only known theme values", () => {
    expect(isTheme("system")).toBe(true);
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("sepia")).toBe(false);
    expect(isTheme(2)).toBe(false);
  });
});

describe(applyTheme, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sets the root class and theme-color meta", () => {
    const toggle = vi.fn();
    const setAttribute = vi.fn();

    vi.stubGlobal("window", {
      matchMedia: () => ({ matches: true }),
    });
    vi.stubGlobal("document", {
      documentElement: { classList: { toggle } },
      querySelector: () => ({ setAttribute }),
    });

    expect(applyTheme("dark")).toBe("dark");
    expect(toggle).toHaveBeenCalledWith("dark", true);
    expect(setAttribute).toHaveBeenCalledWith(
      "content",
      "oklch(12% 0.005 285.823)"
    );

    applyTheme("light");
    expect(toggle).toHaveBeenLastCalledWith("dark", false);
    expect(setAttribute).toHaveBeenLastCalledWith(
      "content",
      "oklch(0.9702 0 0)"
    );
  });
});

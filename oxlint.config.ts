import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";
import landmines from "ultracite/oxlint/landmines";

export default defineConfig({
  ...cloudflare,
  extends: [landmines],
  ignorePatterns: [
    ...(cloudflare.ignorePatterns ?? []),
    "**/.agents",
    "**/.opencode",
    "**/public",
  ],
  jsPlugins: [
    {
      name: "vite-plus",
      specifier: "vite-plus/oxlint-plugin",
    },
    ...landmines.jsPlugins,
    ...(cloudflare.jsPlugins ?? []),
  ],
  // WARNING: `vite`/`vitest` imports must go through `vite-plus`, or `vp lint` fails.
  rules: {
    ...cloudflare.rules,
    "vite-plus/prefer-vite-plus-imports": "error",
  },
});

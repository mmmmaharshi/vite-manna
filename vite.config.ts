import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import ultracite from "ultracite/oxfmt";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig, lazyPlugins } from "vite-plus";
import type { Plugin } from "vite-plus";

const FONT_PRELOAD_FILES = [
  "pliant-latin-wght-normal",
  "google-sans-telugu-wght-normal",
];

const FONT_PRELOAD_DEV_URLS = [
  "/node_modules/@fontsource-variable/pliant/files/pliant-latin-wght-normal.woff2",
  "/node_modules/@fontsource-variable/google-sans/files/google-sans-telugu-wght-normal.woff2",
];

const fontPreloadPlugin: () => Plugin = () => ({
  name: "manna-font-preload",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      const links = ctx.bundle
        ? Object.entries(ctx.bundle)
            .filter(
              ([fileName, item]) =>
                item.type === "asset" &&
                FONT_PRELOAD_FILES.some((name) => fileName.includes(name))
            )
            .map(
              ([fileName]) =>
                `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${fileName}">`
            )
        : FONT_PRELOAD_DEV_URLS.map(
            (href) =>
              `<link rel="preload" as="font" type="font/woff2" crossorigin href="${href}">`
          );

      if (links.length === 0) {
        return html;
      }

      return html.replace(
        "</head>",
        `    ${links.join("\n    ")}\n    </head>`
      );
    },
  },
});

const LAZY_HEROUI_COMPONENTS = new Set([
  "toast",
  "tooltip",
  "toggle-button-group",
  "alert-dialog",
]);

const lazyHeroUIChunk = (id: string) => {
  const marker = "@heroui/react/dist/components/";
  const start = id.indexOf(marker);

  if (start === -1) {
    return null;
  }

  const rest = id.slice(start + marker.length);
  const end = rest.indexOf("/");

  if (end === -1) {
    return null;
  }

  return LAZY_HEROUI_COMPONENTS.has(rest.slice(0, end)) ? "heroui-lazy" : null;
};

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const lazyChunk = lazyHeroUIChunk(id);

          if (lazyChunk !== null) {
            return lazyChunk;
          }

          if (id.includes("@heroui")) {
            return "heroui";
          }

          const isVendor =
            id.includes("node_modules/react") ||
            id.includes("node_modules/react-dom");

          return isVendor ? "vendor" : null;
        },
      },
    },
  },
  fmt: {
    ...ultracite,
    ignorePatterns: [
      ...(ultracite.ignorePatterns ?? []),
      "**/.agents",
      "**/.opencode",
      "**/public",
      "index.html",
      "DESIGN.md",
      "src/assets/fonts",
    ],
  },
  // WARNING: keep this reduced lint subset until the ~40 type-aware violations the full presets surface here are fixed.
  lint: {
    categories: {
      correctness: "warn",
    },
    env: {
      builtin: true,
    },
    ignorePatterns: ["dist", ".agents/**", ".opencode/**", "public/**"],
    jsPlugins: [
      {
        name: "vite-plus",
        specifier: "vite-plus/oxlint-plugin",
      },
    ],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    overrides: [
      {
        env: {
          browser: true,
        },
        files: ["**/*.{ts,tsx}"],
        plugins: ["react"],
        rules: {
          "constructor-super": "error",
          "for-direction": "error",
          "getter-return": "error",
          "no-array-constructor": "error",
          "no-async-promise-executor": "error",
          "no-case-declarations": "error",
          "no-class-assign": "error",
          "no-compare-neg-zero": "error",
          "no-cond-assign": "error",
          "no-const-assign": "error",
          "no-constant-binary-expression": "error",
          "no-constant-condition": "error",
          "no-control-regex": "error",
          "no-debugger": "error",
          "no-delete-var": "error",
          "no-dupe-class-members": "error",
          "no-dupe-else-if": "error",
          "no-dupe-keys": "error",
          "no-duplicate-case": "error",
          "no-empty": "error",
          "no-empty-character-class": "error",
          "no-empty-pattern": "error",
          "no-empty-static-block": "error",
          "no-ex-assign": "error",
          "no-extra-boolean-cast": "error",
          "no-fallthrough": "error",
          "no-func-assign": "error",
          "no-global-assign": "error",
          "no-import-assign": "error",
          "no-invalid-regexp": "error",
          "no-irregular-whitespace": "error",
          "no-loss-of-precision": "error",
          "no-misleading-character-class": "error",
          "no-new-native-nonconstructor": "error",
          "no-nonoctal-decimal-escape": "error",
          "no-obj-calls": "error",
          "no-prototype-builtins": "error",
          "no-redeclare": "error",
          "no-regex-spaces": "error",
          "no-self-assign": "error",
          "no-setter-return": "error",
          "no-shadow-restricted-names": "error",
          "no-sparse-arrays": "error",
          "no-this-before-super": "error",
          "no-unassigned-vars": "error",
          "no-undef": "error",
          "no-unexpected-multiline": "error",
          "no-unreachable": "error",
          "no-unsafe-finally": "error",
          "no-unsafe-negation": "error",
          "no-unsafe-optional-chaining": "error",
          "no-unused-expressions": "error",
          "no-unused-labels": "error",
          "no-unused-private-class-members": "error",
          "no-unused-vars": [
            "error",
            {
              argsIgnorePattern: "^_",
              caughtErrorsIgnorePattern: "^_",
              varsIgnorePattern: "^_",
            },
          ],
          "no-useless-assignment": "error",
          "no-useless-backreference": "error",
          "no-useless-catch": "error",
          "no-useless-escape": "error",
          "no-with": "error",
          "preserve-caught-error": "error",
          "react/error-boundaries": "error",
          "react/exhaustive-deps": "warn",
          "react/globals": "error",
          "react/immutability": "error",
          "react/incompatible-library": "warn",
          "react/only-export-components": [
            "error",
            {
              allowConstantExport: true,
            },
          ],
          "react/preserve-manual-memoization": "error",
          "react/purity": "error",
          "react/refs": "error",
          "react/rules-of-hooks": "error",
          "react/set-state-in-effect": "error",
          "react/set-state-in-render": "error",
          "react/static-components": "error",
          "react/unsupported-syntax": "warn",
          "react/use-memo": "error",
          "require-yield": "error",
          "typescript/ban-ts-comment": "error",
          "typescript/no-duplicate-enum-values": "error",
          "typescript/no-empty-object-type": "error",
          "typescript/no-explicit-any": "error",
          "typescript/no-extra-non-null-assertion": "error",
          "typescript/no-misused-new": "error",
          "typescript/no-namespace": "error",
          "typescript/no-non-null-asserted-optional-chain": "error",
          "typescript/no-require-imports": "error",
          "typescript/no-this-alias": "error",
          "typescript/no-unnecessary-type-constraint": "error",
          "typescript/no-unsafe-declaration-merging": "error",
          "typescript/no-unsafe-function-type": "error",
          "typescript/no-wrapper-object-types": "error",
          "typescript/prefer-as-const": "error",
          "typescript/prefer-namespace-keyword": "error",
          "typescript/triple-slash-reference": "error",
          "use-isnan": "error",
          "valid-typeof": "error",
        },
      },
    ],
    plugins: ["oxc", "typescript", "unicorn"],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
    },
  },
  plugins: lazyPlugins(() => [
    fontPreloadPlugin(),
    tailwindcss(),
    react(),
    VitePWA({
      devOptions: {
        enabled: true,
        type: "module",
      },
      filename: "sw.ts",
      injectManifest: {
        globIgnores: ["**/bible.json", "**/*latin-ext*.woff2"],
        globPatterns: ["**/*.{css,js,html,svg,woff2}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        background_color: "#f5f5f5",
        categories: [
          "books",
          "education",
          "lifestyle",
          "devotional",
          "spiritual",
        ],
        description:
          "Read all 66 books of the Telugu Bible offline with highlights, verse sharing, adjustable text size, dark mode and more.",
        dir: "ltr",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone"],
        file_handlers: [
          {
            accept: {
              "text/plain": [".manna"],
            },
            action: "/",
          },
        ],
        handle_links: "preferred",
        id: "/",
        launch_handler: {
          client_mode: "focus-existing",
        },
        prefer_related_applications: false,
        protocol_handlers: [
          {
            protocol: "web+manna-telugu-bible",
            url: "/?url=%s",
          },
        ],
        shortcuts: [
          {
            description: "Continue reading the Bible",
            icons: [
              {
                sizes: "192x192",
                src: "icons/v2/icon-192.png",
                type: "image/png",
              },
            ],
            name: "Continue Reading",
            short_name: "Read",
            url: "/",
          },
          {
            description: "Open saved highlights",
            icons: [
              {
                sizes: "192x192",
                src: "icons/v2/icon-192.png",
                type: "image/png",
              },
            ],
            name: "Highlights",
            short_name: "Highlights",
            url: "/?tab=highlights",
          },
          {
            description: "Open app settings",
            icons: [
              {
                sizes: "192x192",
                src: "icons/v2/icon-192.png",
                type: "image/png",
              },
            ],
            name: "Settings",
            short_name: "Settings",
            url: "/?tab=settings",
          },
        ],
        icons: [
          {
            purpose: "any",
            sizes: "192x192",
            src: "icons/v2/icon-192.png",
            type: "image/png",
          },
          {
            purpose: "any",
            sizes: "384x384",
            src: "icons/v2/icon-384.png",
            type: "image/png",
          },
          {
            purpose: "any",
            sizes: "512x512",
            src: "icons/v2/icon-512.png",
            type: "image/png",
          },
          {
            purpose: "any",
            sizes: "1024x1024",
            src: "icons/v2/icon-1024.png",
            type: "image/png",
          },
          {
            purpose: "maskable",
            sizes: "192x192",
            src: "icons/v2/icon-maskable-192.png",
            type: "image/png",
          },
          {
            purpose: "maskable",
            sizes: "384x384",
            src: "icons/v2/icon-maskable-384.png",
            type: "image/png",
          },
          {
            purpose: "maskable",
            sizes: "512x512",
            src: "icons/v2/icon-maskable-512.png",
            type: "image/png",
          },
          {
            purpose: "maskable",
            sizes: "1024x1024",
            src: "icons/v2/icon-maskable-1024.png",
            type: "image/png",
          },
          {
            purpose: "monochrome",
            sizes: "512x512",
            src: "icons/v2/icon-monochrome.png",
            type: "image/png",
          },
        ],
        lang: "te",
        name: "Manna - Telugu Bible",
        orientation: "any",
        screenshots: [
          {
            form_factor: "narrow",
            label: "Read the Telugu Bible offline",
            sizes: "780x1688",
            src: "screenshots/reader-narrow.png",
            type: "image/png",
          },
          {
            form_factor: "narrow",
            label: "Keep your favorite verses highlighted",
            sizes: "780x1688",
            src: "screenshots/highlights-narrow.png",
            type: "image/png",
          },
          {
            form_factor: "narrow",
            label: "Adjust font size, theme, and reading preferences",
            sizes: "780x1688",
            src: "screenshots/settings-narrow.png",
            type: "image/png",
          },
          {
            form_factor: "narrow",
            label: "Comfortable reading in dark mode",
            sizes: "780x1688",
            src: "screenshots/reader-narrow-dark.png",
            type: "image/png",
          },
          {
            form_factor: "wide",
            label: "Read the Telugu Bible offline",
            sizes: "1280x800",
            src: "screenshots/reader-wide.png",
            type: "image/png",
          },
          {
            form_factor: "wide",
            label: "Comfortable reading in dark mode",
            sizes: "1280x800",
            src: "screenshots/reader-wide-dark.png",
            type: "image/png",
          },
        ],
        share_target: {
          action: "/",
          method: "GET",
          params: {
            text: "text",
            title: "title",
            url: "url",
          },
        },
        short_name: "Bible Telugu",
        theme_color: "#f5f5f5",
      },
      registerType: "prompt",
      srcDir: "src",
      strategies: "injectManifest",
    }),
  ]),
  server: {
    allowedHosts: true,
    host: true,
  },
  worker: {
    format: "es",
  },
  staged: {
    "*": "vp check --fix",
  },
});

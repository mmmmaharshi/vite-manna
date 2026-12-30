import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const pwaCheckBin = path.join(
  root,
  "node_modules/@pwa-today/pwa-check/bin/pwa-check.js"
);

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".woff2": "font/woff2",
};

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
  const pathname =
    requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
  const filePath = path.resolve(dist, `.${decodeURIComponent(pathname)}`);

  if (!filePath.startsWith(`${dist}${path.sep}`)) {
    response.statusCode = 404;
    response.end("Not found");

    return;
  }

  try {
    const body = await readFile(filePath);

    response.statusCode = 200;
    response.setHeader(
      "Content-Type",
      MIME_TYPES[path.extname(filePath)] ?? "application/octet-stream"
    );
    response.end(body);
  } catch {
    response.statusCode = 404;
    response.end("Not found");
  }
});

await new Promise((resolve) => {
  server.listen(0, "127.0.0.1", resolve);
});

const address = server.address();

if (address === null || typeof address === "string") {
  server.close();
  throw new Error("Could not bind a local server for pwa-check");
}

const url = `http://127.0.0.1:${address.port}`;
const child = spawn(
  process.execPath,
  [pwaCheckBin, "check", url, "--timeout", "10000", "--issues-only"],
  { cwd: root, stdio: "inherit" }
);

const exitCode = await new Promise((resolve) => {
  child.on("error", (error) => {
    process.stderr.write(`${String(error)}\n`);
    resolve(1);
  });
  child.on("exit", (code) => {
    resolve(code ?? 1);
  });
});

server.close();
process.exit(exitCode);

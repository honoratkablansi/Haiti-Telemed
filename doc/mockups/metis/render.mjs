// Renders mockups.html's frames to doc/images/metis-design/*.png.
// Run from the repository root inside nix-shell: node doc/mockups/metis/render.mjs
// The page is served over a local HTTP server: Chromium won't apply CSS masks (the icons) from file:// URLs.

import { mkdirSync, readFile } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const out = join(here, "../../images/metis-design");
mkdirSync(out, { recursive: true });

const types = {
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".js": "text/javascript",
};
const server = createServer((req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!path.startsWith(root)) return res.writeHead(403).end();
  readFile(path, (err, body) =>
    err
      ? res.writeHead(404).end()
      : res
          .writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" })
          .end(body),
  );
}).listen(0, "127.0.0.1");
await new Promise((r) => server.on("listening", r));
const url = `http://127.0.0.1:${server.address().port}/doc/mockups/metis/mockups.html`;

const frames = [
  ["clinic-anatomy", 1],
  ["clinic-visits", 1],
  ["clinic-new-visit", 1],
  ["researcher-answers", 1],
  ["admin-register", 1],
  ["connect", 1],
  ["patient-consents", 2],
  ["patient-proving", 2],
];

const browser = await chromium.launch();
for (const [id, scale] of frames) {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
    deviceScaleFactor: scale,
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(`#${id}`).screenshot({ path: join(out, `${id}.png`), animations: "disabled" });
  await page.close();
  console.log(`${id}.png`);
}
await browser.close();
server.close();

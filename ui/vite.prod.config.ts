import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/*
  The production page (doc/PREPROD_UI.md): built from prod/index.html into dist-prod/, without the
  demo's pages or its backend. Its settings come from VITE_* variables, read from the environment
  or from a .env file in ui/ (see .env.example).
*/
const ui = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: `${ui}prod`,
  publicDir: `${ui}public`,
  envDir: ui,
  // prod/index.html loads /src/prod/main.tsx: the page's sources stay in ui/src, outside the root.
  resolve: { alias: [{ find: /^\/src\//, replacement: `${ui}src/` }] },
  plugins: [react()],
  build: { outDir: `${ui}dist-prod`, emptyOutDir: true, target: "es2022" },
  server: { port: 5174 },
  preview: { port: 4174 },
});

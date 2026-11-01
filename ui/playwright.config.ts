import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "@playwright/test";

/*
  Real-browser tests of the production page (e2e/). The page is built with test settings and served
  by `vite preview`, as it would be in production; the Vite dev server also runs, so tests can load
  a module of the page on its own. On NixOS, run them in nix-shell, which points Playwright at the
  Nix browsers. With DEVNET=1, the tests that need the local devnet run too.
*/
export const SETTINGS = {
  VITE_CONTRACT_ADDRESS: "ab411245a0dd7bc0721a388b07441d3b4e49303b324222d539c113d291ac3b38",
  VITE_NETWORK_ID: "undeployed",
  VITE_PROVERS: "device,wallet,service",
  VITE_PAYERS: "hrdf,researcher,own",
  VITE_HRDF_SERVICE: "http://127.0.0.1:8790",
};

/*
  With DEVNET=1, the page is built for the contract from `npm run devnet:contract`, and the
  devnet's proof server stands in for HRDF's proving service.
*/
const devnetFile = new URL("./e2e/.devnet.json", import.meta.url);
if (process.env.DEVNET === "1" && existsSync(devnetFile)) {
  const devnet = JSON.parse(readFileSync(devnetFile, "utf8")) as {
    contractAddress: string;
    proofServer: string;
  };
  SETTINGS.VITE_CONTRACT_ADDRESS = devnet.contractAddress;
  SETTINGS.VITE_HRDF_SERVICE = devnet.proofServer;
}

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 120_000,
  reporter: "list",
  use: { browserName: "chromium", baseURL: "http://localhost:4174" },
  webServer: [
    {
      command:
        "vite build --config vite.prod.config.ts && vite preview --config vite.prod.config.ts --port 4174 --strictPort",
      url: "http://localhost:4174",
      env: SETTINGS,
      timeout: 120_000,
    },
    {
      command: "vite --config vite.prod.config.ts --port 5174 --strictPort",
      url: "http://localhost:5174",
      env: SETTINGS,
    },
  ],
});

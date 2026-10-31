// Compiles every contract in src/ into src/managed/<name>. Files in src/modules/ are included by
// the contracts, not compiled on their own. Pass --skip-zk to skip proving keys (fast, enough for
// unit tests); the devnet and Preprod need the keys.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { basename, join } from "node:path";

// Every run uses the same compiler. 0.31.1 is the newest compiler whose output runs on the stable
// SDK (Midnight.js 4.1.1, ledger v8, compact-runtime 0.16.0); see doc/TOOLCHAIN.md.
const COMPILER = "0.31.1";

const src = join(import.meta.dirname, "..", "src");
const flags = process.argv.slice(2);

for (const file of readdirSync(src).filter((f) => f.endsWith(".compact"))) {
  const out = join(src, "managed", basename(file, ".compact"));
  console.log(`compiling ${file}`);
  execFileSync("compact", ["compile", `+${COMPILER}`, ...flags, join(src, file), out], {
    stdio: "inherit",
  });
}

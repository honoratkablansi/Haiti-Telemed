/**
 * The demo's backend for the web page: a small JSON API around one DemoSession, and the built
 * page itself (ui/dist) when it exists.
 *
 *   npm run serve                     local devnet (real proofs)
 *   npm run serve -- --simulate       no network: the circuits run locally, without proofs
 *   npm run serve -- --network preprod
 *   npm run serve -- --fresh          start a new contract instead of the saved one
 *
 * LOCAL USE ONLY: it listens on 127.0.0.1 and holds every party's secrets for the demo.
 */
import { existsSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { SYNTHETIC_NOTICE } from "./data/synthetic.js";
import { createExecutor } from "./demo/connect.js";
import {
  DemoSession,
  GLUCOSE_THRESHOLD,
  PARTY_LABELS,
  type PatientKey,
  STUDY_NAME,
  type StepReport,
} from "./demo/session.js";
import { attackerView } from "./demo/view.js";

const args = process.argv.slice(2);
const simulate = args.includes("--simulate");
const fresh = args.includes("--fresh");
const networkFlag = args.indexOf("--network");
if (networkFlag !== -1 && args[networkFlag + 1])
  process.env.MIDNIGHT_NETWORK = args[networkFlag + 1];
const PORT = Number(process.env.PORT ?? 8787);
const DATA = join(import.meta.dirname, "..", "..", ".demo-data");
const DIST = join(import.meta.dirname, "..", "..", "ui", "dist");

let session: DemoSession | null = null;
let starting: string | null = "Starting…";
let busy: string | null = null;
const history: StepReport[] = [];

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let text = "";
  for await (const chunk of req) text += chunk;
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const patientOf = (value: unknown): PatientKey => {
  if (value !== "patient1" && value !== "patient2")
    throw new Error("patient must be patient1 or patient2");
  return value;
};

function status() {
  return {
    notice: SYNTHETIC_NOTICE,
    starting,
    busy,
    network:
      session?.network ?? (simulate ? "simulator" : (process.env.MIDNIGHT_NETWORK ?? "undeployed")),
    contractAddress: session?.contractAddress ?? null,
    setUp: session?.isSetUp ?? false,
    study: { name: STUDY_NAME, glucoseThreshold: GLUCOSE_THRESHOLD },
    parties: PARTY_LABELS,
    patients: (["patient1", "patient2"] as const).map((key) => ({
      key,
      label: PARTY_LABELS[key],
      hasVisit: session?.hasVisit(key) ?? false,
      glucose: session?.syntheticVisit(key).labs.glucose ?? null,
    })),
    history: history.map((report, seq) => ({ ...report, seq })),
  };
}

/** Runs one step at a time: a real proof takes a while, and steps depend on each other. */
async function step(
  res: ServerResponse,
  label: string,
  run: (s: DemoSession) => Promise<StepReport>,
) {
  if (!session) return send(res, 503, { error: starting ?? "not ready" });
  if (busy) return send(res, 409, { error: `Busy: ${busy}` });
  busy = label;
  try {
    const report = await run(session);
    history.push(report);
    send(res, 200, report);
  } catch (err) {
    send(res, 500, { error: err instanceof Error ? err.message : String(err) });
  } finally {
    busy = null;
  }
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

function serveStatic(res: ServerResponse, path: string) {
  if (!existsSync(DIST))
    return send(res, 404, { error: "Build the page first: npm run build --workspace ui" });
  const safe = normalize(path).replace(/^(\.\.[/\\])+/, "");
  let file = join(DIST, safe);
  if (!file.startsWith(DIST) || !existsSync(file) || safe === "/") file = join(DIST, "index.html");
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  try {
    if (req.method === "GET" && url.pathname === "/api/status") return send(res, 200, status());
    if (req.method === "GET" && url.pathname === "/api/view") {
      if (!session?.isSetUp) return send(res, 409, { error: "Set up the demo first." });
      return send(
        res,
        200,
        await attackerView(session, patientOf(url.searchParams.get("patient") ?? "patient1")),
      );
    }
    if (req.method === "POST" && url.pathname.startsWith("/api/")) {
      const input = await body(req);
      switch (url.pathname) {
        case "/api/setup":
          return step(res, "Setting up", (s) => s.setup());
        case "/api/record-visit":
          return step(res, "Recording the visit", (s) => s.recordVisit(patientOf(input.patient)));
        case "/api/consent-grant":
          return step(res, "Granting consent", (s) => s.grantConsent(patientOf(input.patient)));
        case "/api/consent-revoke":
          return step(res, "Withdrawing consent", (s) => s.revokeConsent(patientOf(input.patient)));
        case "/api/check-eligibility":
          return step(res, "Proving eligibility", (s) =>
            s.checkEligibility(patientOf(input.patient)),
          );
      }
    }
    if (url.pathname.startsWith("/api/")) return send(res, 404, { error: "no such endpoint" });
    if (req.method === "GET") return serveStatic(res, url.pathname);
    send(res, 405, { error: "method not allowed" });
  } catch (err) {
    send(res, 400, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`${SYNTHETIC_NOTICE}\nDemo backend on http://127.0.0.1:${PORT}`);
});

createExecutor(simulate, (message) => {
  starting = message;
  console.log(message);
})
  .then((executor) => DemoSession.open(executor, DATA, fresh))
  .then((opened) => {
    session = opened;
    starting = null;
    console.log(
      `Ready on ${opened.network}${opened.contractAddress ? `, contract ${opened.contractAddress}` : ""}.`,
    );
  })
  .catch((err: unknown) => {
    starting = `Could not start: ${err instanceof Error ? err.message : err}`;
    console.error(starting);
  });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await session?.close().catch(() => {});
    process.exit(0);
  });
}

/**
 * The Telesphoros demo from the command line.
 *
 *   npm run cli -- <command> [options]
 *
 * Commands:
 *   deploy                    Deploy the contract, register two clinics, open the study
 *   record-visit              The clinic records a synthetic visit for the patient
 *   consent grant|revoke      The patient grants or withdraws consent for the study
 *   check-eligibility         The researcher asks; the patient's device answers with a proof
 *   view                      What an attacker sees, next to what each party knows
 *   demo                      All four steps in order, pausing between them
 *
 * Options:
 *   --patient 1|2             Patient SYN-0001 (glucose 152, qualifies) or SYN-0002 (94, doesn't)
 *   --simulate                Run locally without a network or proofs (only with `demo`)
 *   --network <id>            undeployed (local devnet, default) or preprod
 *   --fresh                   Forget the saved session and start a new contract
 *   --no-pause                Don't wait for Enter between demo steps
 */
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { SYNTHETIC_NOTICE } from "./data/synthetic.js";
import { createExecutor } from "./demo/connect.js";
import { DemoSession, PARTY_LABELS, type PatientKey, type StepReport } from "./demo/session.js";
import { printView } from "./demo/view.js";

const DATA = join(import.meta.dirname, "..", "..", ".demo-data");

type Options = {
  command: string;
  rest: string[];
  patient: PatientKey;
  simulate: boolean;
  fresh: boolean;
  pause: boolean;
};

function parse(argv: string[]): Options {
  const options: Options = {
    command: "",
    rest: [],
    patient: "patient1",
    simulate: false,
    fresh: false,
    pause: process.stdin.isTTY === true,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--patient") {
      const value = argv[++i];
      if (value !== "1" && value !== "2") throw new Error("--patient must be 1 or 2");
      options.patient = value === "1" ? "patient1" : "patient2";
    } else if (arg === "--simulate") options.simulate = true;
    else if (arg === "--fresh") options.fresh = true;
    else if (arg === "--no-pause") options.pause = false;
    else if (arg === "--network") {
      const value = argv[++i];
      if (!value) throw new Error("--network needs a value");
      process.env.MIDNIGHT_NETWORK = value;
    } else if (arg?.startsWith("--")) throw new Error(`unknown option ${arg}`);
    else if (arg && !options.command) options.command = arg;
    else if (arg) options.rest.push(arg);
  }
  return options;
}

const bold = (s: string) => (process.stdout.isTTY ? `\x1b[1m${s}\x1b[0m` : s);
const dim = (s: string) => (process.stdout.isTTY ? `\x1b[2m${s}\x1b[0m` : s);

export function printReport(report: StepReport) {
  console.log(`\n${bold(report.title)}${report.ok ? "" : bold("  [REFUSED]")}`);
  for (const action of report.actions) console.log(`  • ${action}`);
  if (report.knowledge.length) {
    console.log(dim("  Who knows what:"));
    for (const k of report.knowledge) console.log(`    ${k.party}: ${k.knows.join("; ")}`);
  }
  if (report.public.length) {
    console.log(dim("  Public ledger:"));
    for (const p of report.public) console.log(`    ${p}`);
  }
  for (const tx of report.txIds) console.log(dim(`  tx ${tx}`));
}

async function pause(enabled: boolean, next: string) {
  if (!enabled) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  await rl.question(dim(`\nPress Enter for: ${next} `));
  rl.close();
}

async function demo(session: DemoSession, options: Options) {
  const p = options.patient;
  const steps: [string, () => Promise<StepReport>][] = [
    ["set up", () => session.setup()],
    [`1. record a visit for ${PARTY_LABELS[p]}`, () => session.recordVisit(p)],
    ["2. the patient consents", () => session.grantConsent(p)],
    ["3. the researcher asks", () => session.checkEligibility(p)],
    ["4. the patient withdraws consent", () => session.revokeConsent(p)],
    ["3 again: the same request now fails", () => session.checkEligibility(p)],
  ];
  for (const [label, step] of steps) {
    await pause(options.pause, label);
    printReport(await step());
  }
  await pause(options.pause, "what an attacker sees");
  await printView(session, p);
}

async function main() {
  const options = parse(process.argv.slice(2));
  const commands = ["deploy", "record-visit", "consent", "check-eligibility", "view", "demo"];
  if (!commands.includes(options.command)) {
    console.log(`Usage: npm run cli -- <${commands.join("|")}> [options]  (see src/cli.ts)`);
    process.exit(options.command ? 1 : 0);
  }
  if (options.simulate && options.command !== "demo") {
    throw new Error("--simulate keeps the contract in memory, so it only works with `demo`");
  }
  console.log(dim(SYNTHETIC_NOTICE));
  const executor = await createExecutor(options.simulate, (m) => console.log(dim(m)));
  const session = await DemoSession.open(executor, DATA, options.fresh);
  try {
    if (session.contractAddress) console.log(dim(`Contract: ${session.contractAddress}`));
    const needSetup = () => {
      if (!session.isSetUp) throw new Error("Run `npm run cli -- deploy` first.");
    };
    switch (options.command) {
      case "deploy":
        printReport(await session.setup());
        break;
      case "record-visit":
        needSetup();
        printReport(await session.recordVisit(options.patient));
        break;
      case "consent": {
        needSetup();
        const [action] = options.rest;
        if (action !== "grant" && action !== "revoke") throw new Error("consent grant|revoke");
        printReport(
          action === "grant"
            ? await session.grantConsent(options.patient)
            : await session.revokeConsent(options.patient),
        );
        break;
      }
      case "check-eligibility":
        needSetup();
        if (!session.hasVisit(options.patient)) {
          throw new Error(
            "No visit for this patient yet. Run `npm run cli -- record-visit` first.",
          );
        }
        printReport(await session.checkEligibility(options.patient));
        break;
      case "view":
        needSetup();
        await printView(session, options.patient);
        break;
      case "demo":
        await demo(session, options);
        break;
    }
  } finally {
    await session.close();
  }
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(`\nError: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  },
);

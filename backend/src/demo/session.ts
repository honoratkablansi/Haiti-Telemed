/**
 * The demo, step by step: a clinic records a synthetic visit, the patient consents, a researcher
 * gets a yes/no eligibility answer, and the patient withdraws consent. Each step reports what it
 * did and who learned what. The CLI and the web page both drive this class.
 *
 * Parties and their devices are simulated in one process, but each keeps its own secret and its
 * own private state; nothing private is shared except what a real party would hand over.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex, hexToBytes, randomBytes } from "@noble/ciphers/utils.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { type Answer, type PrivateState, pureCircuits } from "@telesphoros/contract";
import { generateVisits, SYNTHETIC_NOTICE, type Visit } from "../data/synthetic.js";
import { commitmentOf, newBundle, openingOf, type VisitBundle } from "../storage/bundle.js";
import { clinicKey, FolderStore } from "../storage/store.js";
import type { CallReceipt, CircuitArgs, CircuitName, Executor } from "./executor.js";

export const STUDY_NAME = "FIU diabetes study";
/** mg/dL: the usual fasting-glucose threshold for diabetes. */
export const GLUCOSE_THRESHOLD = 126;

export type PartyKey = "admin" | "hospital" | "satellite" | "patient1" | "patient2";
export type PatientKey = "patient1" | "patient2";
type ClinicKey = "hospital" | "satellite";

export const PARTY_LABELS: Record<PartyKey | "researcher", string> = {
  admin: "HRDF administrator",
  hospital: "Aquin Community Hospital",
  satellite: "Satellite clinic 1",
  patient1: "Patient SYN-0001",
  patient2: "Patient SYN-0002",
  researcher: "FIU researcher",
};

/** Which synthetic visit each patient gets, and which clinic records it. */
const PATIENT_VISITS: Record<PatientKey, { index: number; clinic: ClinicKey }> = {
  patient1: { index: 0, clinic: "hospital" },
  patient2: { index: 1, clinic: "satellite" },
};

/** One party's view after a step: what they hold or learned. */
export type Knowledge = { party: string; knows: string[] };

/** What a step did, for the CLI and the web page. */
export type StepReport = {
  step: string;
  title: string;
  ok: boolean;
  /** What happened, in order. */
  actions: string[];
  /** What each party knows after the step. */
  knowledge: Knowledge[];
  /** What anyone reading the public ledger learned from this step. */
  public: string[];
  txIds: string[];
  /** Set when the step was refused, with the contract's reason. */
  refusal?: string;
};

type EligibilityRequest = {
  patient: PatientKey;
  requestSecret: string;
  requestKey: string;
  at: string;
  answer: { eligible: boolean; participant: string } | null;
  refusal: string | null;
};

/** What the session keeps between runs, in .demo-data/session.json. DEMO ONLY: secrets in clear. */
type SessionData = {
  notice: typeof SYNTHETIC_NOTICE;
  network: string;
  contractAddress: string | null;
  studyId: string;
  secrets: Record<PartyKey, string>;
  setupDone: boolean;
  /** Bundle IDs of each patient's visit in their clinic's store. */
  visits: Partial<Record<PatientKey, { bundleId: string; commitment: string; clinic: ClinicKey }>>;
  requests: EligibilityRequest[];
};

const hex = bytesToHex;
const short = (h: string) => `${h.slice(0, 10)}…`;

/** Every transaction the session submitted, with its bytes, for the privacy check of the e2e run. */
export type SubmittedTx = { step: string; receipt: CallReceipt };

export class DemoSession {
  readonly submitted: SubmittedTx[] = [];
  private privateStates = new Map<PartyKey, PrivateState>();

  private constructor(
    private readonly executor: Executor,
    private readonly dir: string,
    private data: SessionData,
  ) {
    for (const key of Object.keys(data.secrets) as PartyKey[]) {
      this.privateStates.set(key, { secretKey: hexToBytes(data.secrets[key]), visit: null });
    }
  }

  /**
   * Opens the session kept in `root`/<network>: the saved one if there is one, else a new one with
   * fresh secrets. The simulator always starts fresh, since its contract lives in memory.
   */
  static async open(executor: Executor, root: string, fresh = false): Promise<DemoSession> {
    const dir = join(root, executor.network);
    const file = join(dir, "session.json");
    if (executor.network === "simulator" || fresh) rmSync(dir, { recursive: true, force: true });
    if (existsSync(file)) {
      const saved = JSON.parse(readFileSync(file, "utf8")) as SessionData;
      if (saved.contractAddress) {
        const session = new DemoSession(executor, dir, saved);
        await executor.connect(saved.contractAddress);
        await session.reloadPatientCopies();
        return session;
      }
    }
    mkdirSync(dir, { recursive: true });
    const secret = () => hex(randomBytes(32));
    return new DemoSession(executor, dir, {
      notice: SYNTHETIC_NOTICE,
      network: executor.network,
      contractAddress: null,
      studyId: hex(utf8ToBytes(STUDY_NAME.padEnd(32, " ").slice(0, 32))),
      secrets: {
        admin: secret(),
        hospital: secret(),
        satellite: secret(),
        patient1: secret(),
        patient2: secret(),
      },
      setupDone: false,
      visits: {},
      requests: [],
    });
  }

  get network() {
    return this.executor.network;
  }

  get contractAddress() {
    return this.data.contractAddress;
  }

  get isSetUp() {
    return this.data.setupDone;
  }

  hasVisit(patient: PatientKey) {
    return this.data.visits[patient] !== undefined;
  }

  get requests(): readonly EligibilityRequest[] {
    return this.data.requests;
  }

  private save() {
    writeFileSync(join(this.dir, "session.json"), `${JSON.stringify(this.data, null, 2)}\n`);
  }

  private state(party: PartyKey): PrivateState {
    const state = this.privateStates.get(party);
    if (!state) throw new Error(`no private state for ${party}`);
    return state;
  }

  private id(party: PartyKey, kind: "admin" | "clinic" | "patient"): Uint8Array {
    const sk = this.state(party).secretKey;
    return kind === "admin"
      ? pureCircuits.adminId(sk)
      : kind === "clinic"
        ? pureCircuits.clinicId(sk)
        : pureCircuits.patientRef(sk);
  }

  private get studyId() {
    return hexToBytes(this.data.studyId);
  }

  /** The participant pseudonym of `patient` in the demo study. */
  pseudonym(patient: PatientKey): string {
    return hex(pureCircuits.consentTag(this.state(patient).secretKey, this.studyId));
  }

  private async run<K extends CircuitName>(
    step: string,
    party: PartyKey,
    circuit: K,
    ...args: CircuitArgs<K>
  ): Promise<string> {
    const { state, receipt } = await this.executor.call(party, this.state(party), circuit, ...args);
    this.privateStates.set(party, state);
    this.submitted.push({ step, receipt });
    return receipt.txId;
  }

  /** The clinic's encrypted store (a local folder standing in for Iagon). */
  private clinicStore(clinic: ClinicKey): FolderStore {
    return new FolderStore(
      join(this.dir, "clinics", clinic, "records"),
      clinicKey(join(this.dir, "clinics", clinic, "storage.key")),
    );
  }

  /** The patient's own device, which keeps their copy of the visit, also encrypted. */
  private patientDevice(patient: PatientKey): FolderStore {
    return new FolderStore(
      join(this.dir, "patients", patient, "device"),
      clinicKey(join(this.dir, "patients", patient, "device.key")),
    );
  }

  private async reloadPatientCopies() {
    for (const patient of ["patient1", "patient2"] as const) {
      const [id] = this.patientDevice(patient).list();
      if (id) {
        const bundle = this.patientDevice(patient).get(id);
        this.privateStates.set(patient, { ...this.state(patient), visit: openingOf(bundle) });
      }
    }
  }

  /** The visit synthetic patient `patient` gets. */
  syntheticVisit(patient: PatientKey): Visit {
    const { index, clinic } = PATIENT_VISITS[patient];
    const visit = generateVisits(2)[index];
    if (!visit) throw new Error("no synthetic visit");
    return { ...visit, clinic: PARTY_LABELS[clinic] as Visit["clinic"] };
  }

  /** The bundle the clinic stored for `patient`, decrypted with the clinic's key. */
  clinicBundle(patient: PatientKey): VisitBundle | null {
    const saved = this.data.visits[patient];
    return saved ? this.clinicStore(saved.clinic).get(saved.bundleId) : null;
  }

  /** The encrypted bytes the clinic stored for `patient`, as a thief of the disk would see them. */
  clinicCiphertext(patient: PatientKey): Uint8Array | null {
    const saved = this.data.visits[patient];
    return saved ? this.clinicStore(saved.clinic).raw(saved.bundleId) : null;
  }

  // ---------- Step 0: set up ----------

  /** Deploys the contract, registers both clinics and opens the demo study. */
  async setup(): Promise<StepReport> {
    const txIds: string[] = [];
    const actions: string[] = [];
    if (!this.data.contractAddress) {
      this.data.contractAddress = await this.executor.deploy(
        this.state("admin"),
        this.id("admin", "admin"),
      );
      actions.push(`Deployed the contract at ${this.data.contractAddress} (${this.network}).`);
      this.save();
    }
    if (!this.data.setupDone) {
      for (const clinic of ["hospital", "satellite"] as const) {
        txIds.push(await this.run("setup", "admin", "registerClinic", this.id(clinic, "clinic")));
        actions.push(`The administrator registered ${PARTY_LABELS[clinic]} by its clinic ID.`);
      }
      txIds.push(
        await this.run("setup", "admin", "createStudy", this.studyId, BigInt(GLUCOSE_THRESHOLD)),
      );
      actions.push(
        `The administrator opened the "${STUDY_NAME}": eligible if glucose ≥ ${GLUCOSE_THRESHOLD} mg/dL.`,
      );
      this.data.setupDone = true;
      this.save();
    }
    return {
      step: "setup",
      title: "Set up: deploy, register two clinics, open the study",
      ok: true,
      actions: actions.length ? actions : ["Already set up."],
      knowledge: [
        { party: PARTY_LABELS.admin, knows: ["Their own secret", "Both clinic IDs"] },
        { party: PARTY_LABELS.hospital, knows: ["Their own secret"] },
        { party: PARTY_LABELS.satellite, knows: ["Their own secret"] },
      ],
      public: [
        "The administrator's ID (a hash of their secret)",
        "Two clinic IDs (hashes of the clinics' secrets)",
        `The study and its rule: glucose ≥ ${GLUCOSE_THRESHOLD} mg/dL`,
      ],
      txIds,
    };
  }

  // ---------- Step 1: the clinic records a visit ----------

  async recordVisit(patient: PatientKey): Promise<StepReport> {
    const { clinic } = PATIENT_VISITS[patient];
    const title = `1. ${PARTY_LABELS[clinic]} records a visit for ${PARTY_LABELS[patient]}`;
    const existing = this.data.visits[patient];
    if (existing) {
      return {
        step: "record-visit",
        title,
        ok: true,
        actions: [
          `Already recorded: commitment ${short(existing.commitment)}. The demo keeps one visit per patient.`,
        ],
        knowledge: [],
        public: [],
        txIds: [],
      };
    }
    const visit = this.syntheticVisit(patient);
    // The patient shows the clinic their visit pseudonym (for example on a card or a phone).
    const patientRef = this.id(patient, "patient");
    const bundle = newBundle(visit, this.id(clinic, "clinic"), patientRef, randomBytes);
    const bundleId = this.clinicStore(clinic).put(bundle);
    const opening = openingOf(bundle);
    const txId = await this.run(
      "record-visit",
      clinic,
      "recordVisit",
      patientRef,
      opening.record,
      opening.salt,
    );
    const commitment = hex(commitmentOf(bundle));
    this.data.visits[patient] = { bundleId, commitment, clinic };
    // The clinic hands the patient their copy: the visit and its salt.
    this.patientDevice(patient).put(bundle);
    this.privateStates.set(patient, { ...this.state(patient), visit: opening });
    this.save();
    return {
      step: "record-visit",
      title,
      ok: true,
      actions: [
        `Synthetic visit: glucose ${visit.labs.glucose} mg/dL, blood pressure ${visit.triage.systolic}/${visit.triage.diastolic}, and the other mind-map fields.`,
        `The clinic encrypted the full record and stored it off-chain as ${bundleId}.bundle.`,
        "The clinic proved it is a registered clinic, without revealing which one.",
        `Only the salted commitment ${short(commitment)} went on-chain.`,
        "The clinic handed the patient their copy of the visit and its salt.",
      ],
      knowledge: [
        {
          party: PARTY_LABELS[clinic],
          knows: ["The full record (decrypted with its key)", "The salt"],
        },
        { party: PARTY_LABELS[patient], knows: ["Their copy of the record and the salt"] },
        { party: PARTY_LABELS.researcher, knows: ["Nothing"] },
      ],
      public: [
        "A new commitment in the visits tree (it hides the clinic, the patient and the record)",
        "That some registered clinic recorded a visit, and when",
      ],
      txIds: [txId],
    };
  }

  // ---------- Step 2: the patient consents (and step 4: withdraws) ----------

  async grantConsent(patient: PatientKey): Promise<StepReport> {
    return this.consent(patient, "grantConsent");
  }

  async revokeConsent(patient: PatientKey): Promise<StepReport> {
    return this.consent(patient, "revokeConsent");
  }

  private async consent(
    patient: PatientKey,
    circuit: "grantConsent" | "revokeConsent",
  ): Promise<StepReport> {
    const grant = circuit === "grantConsent";
    const step = grant ? "consent-grant" : "consent-revoke";
    const title = grant
      ? `2. ${PARTY_LABELS[patient]} consents to the ${STUDY_NAME}`
      : `4. ${PARTY_LABELS[patient]} withdraws consent`;
    try {
      const txId = await this.run(step, patient, circuit, this.studyId);
      this.save();
      return {
        step,
        title,
        ok: true,
        actions: [
          grant
            ? `The patient's device computed their pseudonym for this study, ${short(this.pseudonym(patient))}, and added it to the consents.`
            : `The patient's device proved it holds the secret behind ${short(this.pseudonym(patient))} and removed it from the consents.`,
        ],
        knowledge: [
          {
            party: PARTY_LABELS[patient],
            knows: ["Their secret and their pseudonym for this study"],
          },
          {
            party: PARTY_LABELS.researcher,
            knows: [grant ? "One more participant has consented" : "One participant withdrew"],
          },
        ],
        public: [
          grant
            ? "A pseudonym joined the study's consents (it can't be linked to the patient or to other studies)"
            : "A pseudonym left the study's consents",
        ],
        txIds: [txId],
      };
    } catch (err) {
      return this.refused(step, title, err);
    }
  }

  // ---------- Step 3: the researcher asks, the patient answers ----------

  async checkEligibility(patient: PatientKey): Promise<StepReport> {
    // The researcher picks a random request secret and hands it to the patient off-chain.
    const requestSecret = randomBytes(32);
    const requestKey = pureCircuits.requestKey(requestSecret);
    const request: EligibilityRequest = {
      patient,
      requestSecret: hex(requestSecret),
      requestKey: hex(requestKey),
      at: new Date().toISOString(),
      answer: null,
      refusal: null,
    };
    this.data.requests.push(request);
    const title = `3. The ${PARTY_LABELS.researcher} asks whether ${PARTY_LABELS[patient]} qualifies`;
    try {
      const txId = await this.run(
        "check-eligibility",
        patient,
        "proveEligibility",
        requestSecret,
        this.studyId,
      );
      // The researcher reads the answer under the key of their request secret.
      const answer: Answer = (await this.executor.ledger()).answers.lookup(requestKey);
      request.answer = { eligible: answer.eligible, participant: hex(answer.participant) };
      this.save();
      return {
        step: "check-eligibility",
        title,
        ok: true,
        actions: [
          `The researcher sent the patient a random request secret; only its key, ${short(request.requestKey)}, will be public.`,
          "The patient's device proved: active consent, a visit recorded by a registered clinic that matches their copy, and the glucose comparison.",
          `The researcher read the answer from the ledger: ${answer.eligible ? "YES, eligible" : "NO, not eligible"}.`,
        ],
        knowledge: [
          {
            party: PARTY_LABELS.researcher,
            knows: [
              `The answer: ${answer.eligible ? "eligible" : "not eligible"}`,
              `The participant's pseudonym ${short(request.answer.participant)}`,
              "Not the glucose value, not the record, not the clinic, not who the patient is",
            ],
          },
          { party: PARTY_LABELS[patient], knows: ["Everything about their own visit, as before"] },
        ],
        public: ["The request key, the study, the participant's pseudonym and yes or no"],
        txIds: [txId],
      };
    } catch (err) {
      const report = this.refused("check-eligibility", title, err);
      request.refusal = report.refusal ?? "refused";
      this.save();
      return {
        ...report,
        knowledge: [
          { party: PARTY_LABELS.researcher, knows: ["No answer: the request is refused"] },
        ],
      };
    }
  }

  private refused(step: string, title: string, err: unknown): StepReport {
    const message = err instanceof Error ? err.message : String(err);
    const known = [
      "no active consent for this study",
      "consent already given",
      "the record does not match a recorded visit",
      "request already answered",
      "no such study",
      "no visit on this device",
    ].find((reason) => message.includes(reason));
    if (!known) throw err;
    return {
      step,
      title,
      ok: false,
      actions: [`Refused by the contract: ${known}.`],
      knowledge: [],
      public: ["Nothing: a refused proof never reaches the ledger"],
      txIds: [],
      refusal: known,
    };
  }

  /**
   * Every value that must never be public, and values that must be, for the end-to-end privacy
   * check of submitted transactions (src/e2e.ts). DEMO AND TESTS ONLY.
   */
  privacyProbe() {
    const secrets: Record<string, string> = {};
    for (const key of Object.keys(this.data.secrets) as PartyKey[]) {
      secrets[`secret of ${PARTY_LABELS[key]}`] = this.data.secrets[key];
    }
    for (const patient of ["patient1", "patient2"] as const) {
      secrets[`visit pseudonym of ${PARTY_LABELS[patient]}`] = hex(this.id(patient, "patient"));
      const bundle = this.clinicBundle(patient);
      if (bundle) {
        secrets[`visit salt of ${PARTY_LABELS[patient]}`] = bundle.salt;
        secrets[`record details of ${PARTY_LABELS[patient]}`] = hex(
          openingOf(bundle).record.details,
        );
      }
    }
    this.data.requests.forEach((r, i) => {
      secrets[`request secret ${i + 1}`] = r.requestSecret;
    });
    const expected: Record<string, string> = {};
    for (const patient of ["patient1", "patient2"] as const) {
      if (this.hasVisit(patient))
        expected[`study pseudonym of ${PARTY_LABELS[patient]}`] = this.pseudonym(patient);
    }
    this.data.requests
      .filter((r) => r.answer)
      .forEach((r, i) => {
        expected[`answered request key ${i + 1}`] = r.requestKey;
      });
    return { secrets, expected };
  }

  // ---------- The attacker's view ----------

  /** The path to `commitment` in the on-chain visits tree, if a clinic recorded it. */
  async ledgerFindVisit(commitment: Uint8Array) {
    return (await this.executor.ledger()).visits.findPathForLeaf(commitment);
  }

  /** Everything anyone reading the public ledger can see, and the size of the raw state. */
  async publicView() {
    const ledger = await this.executor.ledger();
    const bytes = await this.executor.publicStateBytes();
    return {
      network: this.network,
      contractAddress: this.data.contractAddress,
      bytes: bytes.length,
      admin: hex(ledger.admin),
      clinics: { count: Number(ledger.clinics.firstFree()) },
      visits: {
        count: Number(ledger.visits.firstFree()),
        root: String(ledger.visits.root().field),
      },
      studies: [...ledger.studies].map(([id, study]) => ({
        id: hex(id),
        name: new TextDecoder().decode(id).trim(),
        glucoseThreshold: Number(study.glucoseThreshold),
      })),
      consents: [...ledger.consents].map((tag) => hex(tag)),
      answers: [...ledger.answers].map(([key, answer]) => ({
        requestKey: hex(key),
        study: new TextDecoder().decode(answer.study).trim(),
        participant: hex(answer.participant),
        eligible: answer.eligible,
      })),
      rawStateHex: hex(bytes),
    };
  }

  async close() {
    await this.executor.close();
  }
}

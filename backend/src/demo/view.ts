/**
 * What an attacker sees, next to what the researcher and the clinic know. The data comes from
 * `attackerView`, shared by the terminal (printView) and the web page.
 */
import { bytesToHex } from "@noble/ciphers/utils.js";
import { commitmentOf } from "../storage/bundle.js";
import { type DemoSession, GLUCOSE_THRESHOLD, PARTY_LABELS, type PatientKey } from "./session.js";

export async function attackerView(session: DemoSession, patient: PatientKey) {
  const ledger = await session.publicView();
  const bundle = session.clinicBundle(patient);
  const ciphertext = session.clinicCiphertext(patient);

  // Tampering: the clinic (or anyone) changes one value of the record after the visit.
  let tamper: {
    original: number;
    changed: number;
    matchesLedger: boolean;
    originalMatches: boolean;
  } | null = null;
  if (bundle) {
    const original = bundle.visit.labs.glucose;
    const changed = original < GLUCOSE_THRESHOLD ? GLUCOSE_THRESHOLD + 20 : original - 1;
    const altered = {
      ...bundle,
      visit: { ...bundle.visit, labs: { ...bundle.visit.labs, glucose: changed } },
    };
    const inTree = async (commitment: Uint8Array) =>
      (await session.ledgerFindVisit(commitment)) !== undefined;
    tamper = {
      original,
      changed,
      originalMatches: await inTree(commitmentOf(bundle)),
      matchesLedger: await inTree(commitmentOf(altered)),
    };
  }

  return {
    patient: PARTY_LABELS[patient],
    public: ledger,
    researcher: session.requests
      .filter((r) => r.patient === patient)
      .map((r) => ({
        requestKey: r.requestKey,
        at: r.at,
        answer: r.answer ? (r.answer.eligible ? "eligible" : "not eligible") : null,
        participant: r.answer?.participant ?? null,
        refusal: r.refusal,
      })),
    clinic: bundle
      ? {
          name: bundle.visit.clinic,
          record: bundle.visit,
          salt: bundle.salt,
          commitment: bytesToHex(commitmentOf(bundle)),
          encryptedBytes: ciphertext?.length ?? 0,
          encryptedPreview: ciphertext ? bytesToHex(ciphertext.subarray(0, 48)) : "",
          pseudonymInStudy: session.pseudonym(patient),
          visitPseudonym: bundle.patientRef,
        }
      : null,
    tamper,
  };
}

const rule = (title: string) =>
  console.log(`\n${"─".repeat(4)} ${title} ${"─".repeat(Math.max(0, 70 - title.length))}`);

export async function printView(session: DemoSession, patient: PatientKey) {
  const view = await attackerView(session, patient);
  const p = view.public;

  rule("ANYONE READING THE PUBLIC LEDGER");
  console.log(`  Network ${p.network}, contract ${p.contractAddress}`);
  console.log(`  Full public state: ${p.bytes} bytes. Everything in it:`);
  console.log(`    Administrator ID     ${p.admin.slice(0, 16)}…  (a hash of a secret)`);
  console.log(
    `    Registered clinics   ${p.clinics.count}  (which one recorded a visit is hidden)`,
  );
  console.log(
    `    Visit commitments    ${p.visits.count}  (salted: they hide clinic, patient and record)`,
  );
  for (const s of p.studies)
    console.log(
      `    Study                "${s.name}", eligible if glucose ≥ ${s.glucoseThreshold} mg/dL`,
    );
  console.log(
    `    Active consents      ${p.consents.length}${p.consents.map((c) => `\n      pseudonym ${c.slice(0, 16)}…`).join("")}`,
  );
  console.log(`    Answers              ${p.answers.length}`);
  for (const a of p.answers) {
    console.log(
      `      request ${a.requestKey.slice(0, 12)}…  pseudonym ${a.participant.slice(0, 12)}…  ${a.eligible ? "YES" : "NO"}`,
    );
  }
  console.log(
    "  Not in it: names, IDs, glucose or any other value, the clinic of a visit, any secret or salt.",
  );

  rule(`THE ${PARTY_LABELS.researcher.toUpperCase()}`);
  if (!view.researcher.length) console.log("  No request yet.");
  for (const r of view.researcher) {
    console.log(
      `  Request ${r.requestKey.slice(0, 12)}…: ${r.answer ? `answer "${r.answer}"` : `no answer (${r.refusal})`}`,
    );
  }
  console.log(
    "  Learned one yes/no per answered request, checked by the network: no account at the clinic,",
  );
  console.log("  no trust in anyone's server, and nothing else about the patient.");

  rule(`THE CLINIC: ${view.clinic?.name ?? "no visit yet"}`);
  if (view.clinic) {
    const { triage: t, labs: l } = view.clinic.record;
    console.log(
      `  Full record of ${view.clinic.record.patient.syntheticId} (decrypted with the clinic's key):`,
    );
    console.log(
      `    Triage  HR ${t.heartRate}, SpO2 ${t.oxygen}%, RR ${t.respiratoryRate}, BP ${t.systolic}/${t.diastolic}, ${t.temperatureC} °C, BMI ${t.bmi}`,
    );
    console.log(
      `    Labs    glucose ${l.glucose}, HDL ${l.hdl}, LDL ${l.ldl}, Hct ${l.hematocrit}%, Hb ${l.hemoglobin}, creatinine ${l.creatinine}`,
    );
    console.log(
      `  On disk: ${view.clinic.encryptedBytes} encrypted bytes, ${view.clinic.encryptedPreview.slice(0, 48)}…`,
    );
  }

  if (view.tamper) {
    rule("CAN THE RECORD BE CHANGED AFTERWARDS?");
    console.log(
      `  Real record (glucose ${view.tamper.original}): ${view.tamper.originalMatches ? "matches a commitment on the ledger" : "NOT FOUND"}`,
    );
    console.log(
      `  Changed to glucose ${view.tamper.changed}: ${view.tamper.matchesLedger ? "MATCHES (unexpected)" : "matches nothing on the ledger, so no proof can use it"}`,
    );
  }
  console.log("");
}

import { beforeEach, describe, expect, it } from "vitest";
import { ledger, pureCircuits, type VisitOpening } from "../managed/telesphoros/contract/index.js";
import { by, deploy, ask as open, Party, random, type Sim, visit } from "./parties.js";

describe("eligibility proof with selective disclosure", () => {
  let sim: Sim;
  let admin: Party;
  let clinic: Party;
  let patient: Party;
  let researcher: Party;
  const study = random(32);

  /** An approved researcher opens a request for `s` and hands its secret to the patient. */
  const ask = (s = study) => open(sim, researcher, s);

  /** The clinic records a visit for `p` and hands them their private copy of it. */
  const recordFor = (p: Party, glucose: bigint): VisitOpening => {
    const opening = { clinic: clinic.clinicId, record: visit(glucose), salt: random(32) };
    by(sim, clinic, "recordVisit", p.patientRefAt(clinic.clinicId), opening.record, opening.salt);
    p.state = { ...p.state, visit: opening };
    return opening;
  };

  /** What the researcher reads for the request whose secret they handed to the patient. */
  const answer = (requestSecret: Uint8Array) =>
    ledger(sim.state).answers.lookup(pureCircuits.requestKey(requestSecret, study));

  beforeEach(() => {
    admin = new Party("HRDF administrator");
    clinic = new Party("Aquin Community Hospital");
    patient = new Party("Synthetic patient");
    researcher = new Party("Synthetic researcher");
    sim = deploy(admin);
    by(sim, admin, "registerClinic", clinic.clinicId);
    by(sim, admin, "approveResearcher", researcher.researcherId);
    by(sim, admin, "createStudy", study, 126n);
  });

  it("answers yes for a qualifying record with active consent", () => {
    recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    const request = ask();
    by(sim, patient, "proveEligibility", request, study);
    expect(answer(request).eligible).toBe(true);
    expect(answer(request).study).toEqual(study);
  });

  it("answers no for a record below the threshold", () => {
    recordFor(patient, 95n);
    by(sim, patient, "grantConsent", study);
    const request = ask();
    by(sim, patient, "proveEligibility", request, study);
    expect(answer(request).eligible).toBe(false);
  });

  it("counts a value exactly at the threshold as eligible", () => {
    recordFor(patient, 126n);
    by(sim, patient, "grantConsent", study);
    const request = ask();
    by(sim, patient, "proveEligibility", request, study);
    expect(answer(request).eligible).toBe(true);
  });

  it("refuses to answer without consent", () => {
    recordFor(patient, 140n);
    expect(() => by(sim, patient, "proveEligibility", ask(), study)).toThrow(
      "no active consent for this study",
    );
  });

  it("refuses to answer after consent is withdrawn", () => {
    recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    by(sim, patient, "proveEligibility", ask(), study);
    by(sim, patient, "revokeConsent", study);
    expect(() => by(sim, patient, "proveEligibility", ask(), study)).toThrow(
      "no active consent for this study",
    );
  });

  it("keeps an answer given before consent was withdrawn", () => {
    recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    const request = ask();
    by(sim, patient, "proveEligibility", request, study);
    by(sim, patient, "revokeConsent", study);
    expect(answer(request).eligible).toBe(true);
  });

  it("refuses a record whose values were changed after the visit", () => {
    const opening = recordFor(patient, 95n);
    by(sim, patient, "grantConsent", study);
    // The patient raises the glucose value on their copy to qualify.
    patient.state = {
      ...patient.state,
      visit: { ...opening, record: { ...opening.record, glucose: 140n } },
    };
    expect(() => by(sim, patient, "proveEligibility", ask(), study)).toThrow(
      "the record does not match a recorded visit",
    );
  });

  it("refuses another patient's visit", () => {
    const opening = recordFor(patient, 140n);
    const other = new Party("Second synthetic patient");
    by(sim, other, "grantConsent", study);
    other.state = { ...other.state, visit: opening };
    expect(() => by(sim, other, "proveEligibility", ask(), study)).toThrow(
      "the record does not match a recorded visit",
    );
  });

  it("refuses a visit recorded under the patient's pseudonym for another clinic", () => {
    const satellite = new Party("Satellite clinic");
    by(sim, admin, "registerClinic", satellite.clinicId);
    // The satellite clinic records the visit under the pseudonym the patient uses at the hospital.
    const opening = { clinic: satellite.clinicId, record: visit(140n), salt: random(32) };
    by(
      sim,
      satellite,
      "recordVisit",
      patient.patientRefAt(clinic.clinicId),
      opening.record,
      opening.salt,
    );
    patient.state = { ...patient.state, visit: opening };
    by(sim, patient, "grantConsent", study);
    expect(() => by(sim, patient, "proveEligibility", ask(), study)).toThrow(
      "the record does not match a recorded visit",
    );
  });

  it("refuses a visit that no registered clinic recorded", () => {
    const fake = new Party("Unregistered clinic");
    by(sim, patient, "grantConsent", study);
    patient.state = {
      ...patient.state,
      visit: { clinic: fake.clinicId, record: visit(140n), salt: random(32) },
    };
    expect(() => by(sim, patient, "proveEligibility", ask(), study)).toThrow(
      "the record does not match a recorded visit",
    );
  });

  it("answers each request once", () => {
    recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    const request = ask();
    by(sim, patient, "proveEligibility", request, study);
    expect(() => by(sim, patient, "proveEligibility", request, study)).toThrow(
      "request already answered",
    );
  });

  it("refuses a study that does not exist", () => {
    recordFor(patient, 140n);
    const missing = random(32);
    expect(() => by(sim, patient, "proveEligibility", ask(missing), missing)).toThrow(
      "no such study",
    );
  });

  it("doesn't answer a request for one study through another study", () => {
    const other = random(32);
    by(sim, admin, "createStudy", other, 100n);
    recordFor(patient, 110n);
    by(sim, patient, "grantConsent", other);
    const request = ask(study);
    expect(() => by(sim, patient, "proveEligibility", request, other)).toThrow(
      "no request from an approved researcher",
    );
    // The researcher asked about `study`: nothing may be stored under that request's key.
    expect(ledger(sim.state).answers.member(pureCircuits.requestKey(request, study))).toBe(false);
  });

  it("accepts more answers for the study from the same visit, with the same result", () => {
    recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    const first = ask();
    const second = ask();
    by(sim, patient, "proveEligibility", first, study);
    by(sim, patient, "proveEligibility", second, study);
    expect(answer(second)).toEqual(answer(first));
  });

  it("refuses a second answer for the study from another visit", () => {
    const low = recordFor(patient, 95n);
    const high = recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    patient.state = { ...patient.state, visit: low };
    by(sim, patient, "proveEligibility", ask(), study);
    patient.state = { ...patient.state, visit: high };
    expect(() => by(sim, patient, "proveEligibility", ask(), study)).toThrow(
      "answers for this study must use the same visit",
    );
  });

  it("pins a visit per study: another study can use another visit", () => {
    const other = random(32);
    by(sim, admin, "createStudy", other, 126n);
    const low = recordFor(patient, 95n);
    const high = recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    by(sim, patient, "grantConsent", other);
    patient.state = { ...patient.state, visit: low };
    by(sim, patient, "proveEligibility", ask(), study);
    patient.state = { ...patient.state, visit: high };
    const request = ask(other);
    by(sim, patient, "proveEligibility", request, other);
    expect(ledger(sim.state).answers.lookup(pureCircuits.requestKey(request, other)).eligible).toBe(
      true,
    );
  });

  it("still works after more visits are recorded", () => {
    recordFor(patient, 140n);
    by(sim, patient, "grantConsent", study);
    const saved = patient.state.visit;
    for (const glucose of [90n, 100n, 110n]) recordFor(new Party("Other patient"), glucose);
    patient.state = { ...patient.state, visit: saved };
    const request = ask();
    by(sim, patient, "proveEligibility", request, study);
    expect(answer(request).eligible).toBe(true);
  });
});

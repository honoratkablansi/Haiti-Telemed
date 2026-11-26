import { ContractState, type MerkleTreePath } from "@midnight-ntwrk/compact-runtime";
import { beforeEach, describe, expect, it } from "vitest";
import {
  Contract,
  ledger,
  pureCircuits,
  type VisitOpening,
} from "../managed/telesphoros/contract/index.js";
import type { Rest } from "../simulator.js";
import { type PrivateState, witnesses } from "../witnesses.js";
import { ask, by, deploy, Party, random, type Sim, visit } from "./parties.js";

/** The full public state as bytes: everything anyone reading the ledger can see. */
const publicBytes = (sim: Sim) => {
  const state = new ContractState();
  state.data = sim.state;
  return Buffer.from(state.serialize());
};

const contains = (haystack: Buffer, needle: Uint8Array) =>
  haystack.indexOf(Buffer.from(needle)) !== -1;

describe("privacy of the public ledger", () => {
  let sim: Sim;
  let admin: Party;
  let clinic: Party;
  let patient: Party;
  let researcher: Party;
  let opening: VisitOpening;
  const study = random(32);
  let requestSecret: Uint8Array;

  beforeEach(() => {
    admin = new Party("HRDF administrator");
    clinic = new Party("Aquin Community Hospital");
    patient = new Party("Synthetic patient");
    researcher = new Party("Synthetic researcher");
    sim = deploy(admin);
    by(sim, admin, "registerClinic", clinic.clinicId);
    by(sim, admin, "approveResearcher", researcher.researcherId);
    by(sim, admin, "createStudy", study, 126n);
    requestSecret = ask(sim, researcher, study);
    opening = { clinic: clinic.clinicId, record: visit(140n), salt: random(32) };
    by(
      sim,
      clinic,
      "recordVisit",
      patient.patientRefAt(clinic.clinicId),
      opening.record,
      opening.salt,
    );
    patient.state = { ...patient.state, visit: opening };
    by(sim, patient, "grantConsent", study);
    by(sim, patient, "proveEligibility", requestSecret, study);
  });

  it("finds values that are meant to be public (control for the searches below)", () => {
    const bytes = publicBytes(sim);
    expect(contains(bytes, pureCircuits.consentTag(patient.state.secretKey, study))).toBe(true);
    expect(contains(bytes, study)).toBe(true);
    expect(contains(bytes, pureCircuits.requestKey(requestSecret, study))).toBe(true);
  });

  it("contains no secret of any party", () => {
    const bytes = publicBytes(sim);
    for (const party of [admin, clinic, patient, researcher]) {
      expect(contains(bytes, party.state.secretKey)).toBe(false);
    }
  });

  it("contains neither the visit's salt, the record details nor the patient's visit pseudonym", () => {
    const bytes = publicBytes(sim);
    expect(contains(bytes, opening.salt)).toBe(false);
    expect(contains(bytes, opening.record.details)).toBe(false);
    expect(contains(bytes, patient.patientRefAt(clinic.clinicId))).toBe(false);
  });

  it("doesn't contain the clinic's ID, only hashes of it", () => {
    const bytes = publicBytes(sim);
    expect(contains(bytes, clinic.clinicId)).toBe(false);
    // Anyone who knows the ID can still check that it's registered.
    expect(ledger(sim.state).registered.member(pureCircuits.registeredTag(clinic.clinicId))).toBe(
      true,
    );
  });

  it("does not contain the request secret, only its key", () => {
    expect(contains(publicBytes(sim), requestSecret)).toBe(false);
  });

  it("stores only yes or no about the record", () => {
    const answer = ledger(sim.state).answers.lookup(pureCircuits.requestKey(requestSecret, study));
    expect(Object.keys(answer).sort()).toEqual(["eligible", "participant", "study"]);
    expect(typeof answer.eligible).toBe("boolean");
  });

  it("pins the answer's visit by a tag that can't be matched to the visit", () => {
    const leaf = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      opening.record,
      opening.salt,
    );
    const participant = pureCircuits.consentTag(patient.state.secretKey, study);
    const tag = ledger(sim.state).answerVisits.lookup(participant);
    // The tag needs the patient's secret: the visit's commitment, public in the visits tree,
    // doesn't give it.
    expect(tag).toEqual(pureCircuits.visitTag(patient.state.secretKey, leaf));
    expect(tag).not.toEqual(leaf);
    expect(ledger(sim.state).visits.findPathForLeaf(tag)).toBeUndefined();
  });

  it("can't be matched by guessing the record: the commitment needs the salt", () => {
    // Someone who knows the clinic, the patient's pseudonym and the exact record still can't
    // find the commitment without the salt.
    const guess = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      opening.record,
      new Uint8Array(32),
    );
    expect(ledger(sim.state).visits.findPathForLeaf(guess)).toBeUndefined();
  });
});

describe("hostile witnesses: the circuit, not the device, enforces the rules", () => {
  let sim: Sim;
  let admin: Party;
  let clinic: Party;
  let patient: Party;
  let other: Party;
  let researcher: Party;
  const study = random(32);

  /** Runs `circuit` as `party`, with witnesses changed by `override`, on the same ledger. */
  const hostile = <K extends "recordVisit" | "proveEligibility">(
    party: Party,
    override: Partial<typeof witnesses>,
    circuit: K,
    ...args: Rest<Contract<PrivateState>["circuits"][K]>
  ) => {
    const evil = deploy(admin);
    const contract = new Contract<PrivateState>({ ...witnesses, ...override });
    Object.assign(evil, { contract, state: sim.state });
    evil.as(party.coinKey, party.state);
    return evil.call(circuit, ...args);
  };

  const clinicPathOf = (id: Uint8Array): MerkleTreePath<Uint8Array> => {
    const path = ledger(sim.state).clinics.findPathForLeaf(id);
    if (!path) throw new Error("test setup: clinic not found");
    return path;
  };

  const pathOf = (leaf: Uint8Array): MerkleTreePath<Uint8Array> => {
    const path = ledger(sim.state).visits.findPathForLeaf(leaf);
    if (!path) throw new Error("test setup: leaf not found");
    return path;
  };

  beforeEach(() => {
    admin = new Party("HRDF administrator");
    clinic = new Party("Aquin Community Hospital");
    patient = new Party("Synthetic patient");
    other = new Party("Second synthetic patient");
    researcher = new Party("Synthetic researcher");
    sim = deploy(admin);
    by(sim, admin, "registerClinic", clinic.clinicId);
    by(sim, admin, "approveResearcher", researcher.researcherId);
    by(sim, admin, "createStudy", study, 126n);
  });

  it("refuses an unregistered clinic that hands in a registered clinic's path", () => {
    const fake = new Party("Unregistered clinic");
    const realPath = clinicPathOf(clinic.clinicId);
    expect(() =>
      hostile(
        fake,
        { clinicPath: ({ privateState }) => [privateState, realPath] },
        "recordVisit",
        patient.patientRefAt(clinic.clinicId),
        visit(140n),
        random(32),
      ),
    ).toThrow("not a registered clinic");
  });

  it("refuses an unregistered clinic that forges a path for its own ID", () => {
    const fake = new Party("Unregistered clinic");
    const realPath = clinicPathOf(clinic.clinicId);
    const forged = { ...realPath, leaf: fake.clinicId };
    expect(() =>
      hostile(
        fake,
        { clinicPath: ({ privateState }) => [privateState, forged] },
        "recordVisit",
        patient.patientRefAt(clinic.clinicId),
        visit(140n),
        random(32),
      ),
    ).toThrow("not a registered clinic");
  });

  it("really runs the hostile witnesses (control for the tests below)", () => {
    const fake = new Party("Unregistered clinic");
    expect(() =>
      hostile(
        fake,
        {
          clinicPath: () => {
            throw new Error("hostile witness was called");
          },
        },
        "recordVisit",
        patient.patientRefAt(clinic.clinicId),
        visit(140n),
        random(32),
      ),
    ).toThrow("hostile witness was called");
  });

  describe("with a low-glucose visit and active consent", () => {
    let real: VisitOpening;
    let theirs: VisitOpening;

    beforeEach(() => {
      real = { clinic: clinic.clinicId, record: visit(95n), salt: random(32) };
      by(sim, clinic, "recordVisit", patient.patientRefAt(clinic.clinicId), real.record, real.salt);
      // Another patient has a qualifying visit on the ledger.
      theirs = { clinic: clinic.clinicId, record: visit(160n), salt: random(32) };
      by(
        sim,
        clinic,
        "recordVisit",
        other.patientRefAt(clinic.clinicId),
        theirs.record,
        theirs.salt,
      );
      by(sim, patient, "grantConsent", study);
    });

    it("refuses a raised glucose value paired with the real visit's path", () => {
      const raised = { ...real, record: { ...real.record, glucose: 140n } };
      const realLeaf = pureCircuits.visitLeaf(
        real.clinic,
        patient.patientRefAt(clinic.clinicId),
        real.record,
        real.salt,
      );
      patient.state = { ...patient.state, visit: raised };
      expect(() =>
        hostile(
          patient,
          { visitPath: ({ privateState }) => [privateState, pathOf(realLeaf)] },
          "proveEligibility",
          ask(sim, researcher, study),
          study,
        ),
      ).toThrow("the record does not match a recorded visit");
    });

    it("refuses a raised glucose value with a forged path", () => {
      const raised = { ...real, record: { ...real.record, glucose: 140n } };
      const realLeaf = pureCircuits.visitLeaf(
        real.clinic,
        patient.patientRefAt(clinic.clinicId),
        real.record,
        real.salt,
      );
      const forgedLeaf = pureCircuits.visitLeaf(
        raised.clinic,
        patient.patientRefAt(clinic.clinicId),
        raised.record,
        raised.salt,
      );
      patient.state = { ...patient.state, visit: raised };
      const forged = { ...pathOf(realLeaf), leaf: forgedLeaf };
      expect(() =>
        hostile(
          patient,
          { visitPath: ({ privateState }) => [privateState, forged] },
          "proveEligibility",
          ask(sim, researcher, study),
          study,
        ),
      ).toThrow("the record does not match a recorded visit");
    });

    it("refuses another patient's qualifying visit, even with its real path", () => {
      const theirLeaf = pureCircuits.visitLeaf(
        theirs.clinic,
        other.patientRefAt(clinic.clinicId),
        theirs.record,
        theirs.salt,
      );
      patient.state = { ...patient.state, visit: theirs };
      expect(() =>
        hostile(
          patient,
          { visitPath: ({ privateState }) => [privateState, pathOf(theirLeaf)] },
          "proveEligibility",
          ask(sim, researcher, study),
          study,
        ),
      ).toThrow("the record does not match a recorded visit");
    });

    it("refuses someone without consent who holds a copy of a real visit", () => {
      const stranger = new Party("Stranger");
      stranger.state = { ...stranger.state, visit: real };
      expect(() =>
        hostile(stranger, {}, "proveEligibility", ask(sim, researcher, study), study),
      ).toThrow("no active consent for this study");
    });
  });
});

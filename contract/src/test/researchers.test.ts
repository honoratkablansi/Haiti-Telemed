import { ContractState, type MerkleTreePath } from "@midnight-ntwrk/compact-runtime";
import { beforeEach, describe, expect, it } from "vitest";
import { Contract, ledger, pureCircuits } from "../managed/telesphoros/contract/index.js";
import { type PrivateState, witnesses } from "../witnesses.js";
import { ask, by, deploy, Party, random, type Sim, visit } from "./parties.js";

describe("researchers and eligibility requests", () => {
  let sim: Sim;
  let admin: Party;
  let researcher: Party;
  const study = random(32);

  const requests = () => ledger(sim.state).requests;

  beforeEach(() => {
    admin = new Party("HRDF administrator");
    researcher = new Party("Synthetic researcher");
    sim = deploy(admin);
    by(sim, admin, "createStudy", study, 126n);
  });

  it("lets the administrator approve a researcher", () => {
    by(sim, admin, "approveResearcher", researcher.researcherId);
    expect(ledger(sim.state).researchers.findPathForLeaf(researcher.researcherId)).toBeDefined();
    expect(
      ledger(sim.state).approved.member(pureCircuits.approvedTag(researcher.researcherId)),
    ).toBe(true);
  });

  it("refuses to approve the same researcher twice", () => {
    by(sim, admin, "approveResearcher", researcher.researcherId);
    expect(() => by(sim, admin, "approveResearcher", researcher.researcherId)).toThrow(
      "researcher already approved",
    );
  });

  it("refuses to approve a researcher for anyone but the administrator", () => {
    const mallory = new Party("Mallory");
    expect(() => by(sim, mallory, "approveResearcher", mallory.researcherId)).toThrow(
      "not the administrator",
    );
  });

  it("gives the same secret different IDs as a clinic and as a researcher", () => {
    expect(researcher.researcherId).not.toEqual(researcher.clinicId);
    expect(researcher.researcherId).not.toEqual(researcher.adminId);
  });

  it("lets an approved researcher open a request, disclosing only its key", () => {
    by(sim, admin, "approveResearcher", researcher.researcherId);
    const secret = ask(sim, researcher, study);
    expect(requests().member(pureCircuits.requestKey(secret, study))).toBe(true);

    const state = new ContractState();
    state.data = sim.state;
    const bytes = Buffer.from(state.serialize());
    for (const hidden of [secret, researcher.researcherId, researcher.state.secretKey]) {
      expect(bytes.indexOf(Buffer.from(hidden))).toBe(-1);
    }
  });

  it("refuses to open the same request twice", () => {
    by(sim, admin, "approveResearcher", researcher.researcherId);
    const key = pureCircuits.requestKey(random(32), study);
    by(sim, researcher, "openRequest", key);
    expect(() => by(sim, researcher, "openRequest", key)).toThrow("request already opened");
  });

  it("refuses a request from a researcher who isn't approved", () => {
    expect(() =>
      by(sim, researcher, "openRequest", pureCircuits.requestKey(random(32), study)),
    ).toThrow("not an approved researcher");
  });

  it("refuses an answer to a request no approved researcher opened", () => {
    const clinic = new Party("Aquin Community Hospital");
    const patient = new Party("Synthetic patient");
    by(sim, admin, "registerClinic", clinic.clinicId);
    const opening = { clinic: clinic.clinicId, record: visit(140n), salt: random(32) };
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
    expect(() => by(sim, patient, "proveEligibility", random(32), study)).toThrow(
      "no request from an approved researcher",
    );
  });

  describe("hostile witnesses", () => {
    /** Runs openRequest as `party`, with a hostile researcher path, on the same ledger. */
    const hostile = (party: Party, path: MerkleTreePath<Uint8Array>) => {
      const evil = deploy(admin);
      const contract = new Contract<PrivateState>({
        ...witnesses,
        researcherPath: ({ privateState }) => [privateState, path],
      });
      Object.assign(evil, { contract, state: sim.state });
      evil.as(party.coinKey, party.state);
      return evil.call("openRequest", pureCircuits.requestKey(random(32), study));
    };

    const realPath = () => {
      const path = ledger(sim.state).researchers.findPathForLeaf(researcher.researcherId);
      if (!path) throw new Error("test setup: researcher not found");
      return path;
    };

    beforeEach(() => {
      by(sim, admin, "approveResearcher", researcher.researcherId);
    });

    it("really runs the hostile witness (control for the tests below)", () => {
      expect(() => hostile(researcher, realPath())).not.toThrow();
    });

    it("refuses an unapproved researcher who hands in an approved researcher's path", () => {
      expect(() => hostile(new Party("Unapproved researcher"), realPath())).toThrow(
        "not an approved researcher",
      );
    });

    it("refuses an unapproved researcher who forges a path for its own ID", () => {
      const fake = new Party("Unapproved researcher");
      expect(() => hostile(fake, { ...realPath(), leaf: fake.researcherId })).toThrow(
        "not an approved researcher",
      );
    });
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { ledger, pureCircuits } from "../managed/telesphoros/contract/index.js";
import { by, deploy, Party, random, type Sim, visit } from "./parties.js";

describe("clinics and visit commitments", () => {
  let sim: Sim;
  let admin: Party;
  let clinic: Party;
  let patient: Party;

  beforeEach(() => {
    admin = new Party("HRDF administrator");
    clinic = new Party("Aquin Community Hospital");
    patient = new Party("Synthetic patient");
    sim = deploy(admin);
  });

  it("stores the administrator's ID, not the secret", () => {
    expect(ledger(sim.state).admin).toEqual(admin.adminId);
    expect(ledger(sim.state).admin).not.toEqual(admin.state.secretKey);
  });

  it("lets the administrator register a clinic", () => {
    by(sim, admin, "registerClinic", clinic.clinicId);
    expect(ledger(sim.state).clinics.findPathForLeaf(clinic.clinicId)).toBeDefined();
  });

  it("refuses to register the same clinic twice", () => {
    by(sim, admin, "registerClinic", clinic.clinicId);
    expect(() => by(sim, admin, "registerClinic", clinic.clinicId)).toThrow(
      "clinic already registered",
    );
  });

  it("refuses to register a clinic for anyone but the administrator", () => {
    const mallory = new Party("Mallory");
    expect(() => by(sim, mallory, "registerClinic", mallory.clinicId)).toThrow(
      "not the administrator",
    );
  });

  it("lets a registered clinic record a visit as a commitment", () => {
    by(sim, admin, "registerClinic", clinic.clinicId);
    const record = visit(140n);
    const salt = random(32);
    by(sim, clinic, "recordVisit", patient.patientRefAt(clinic.clinicId), record, salt);
    const leaf = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      record,
      salt,
    );
    expect(ledger(sim.state).visits.findPathForLeaf(leaf)).toBeDefined();
  });

  it("refuses a visit from a clinic that is not registered", () => {
    const unregistered = new Party("Unregistered clinic");
    expect(() =>
      by(
        sim,
        unregistered,
        "recordVisit",
        patient.patientRefAt(clinic.clinicId),
        visit(140n),
        random(32),
      ),
    ).toThrow("not a registered clinic");
  });

  it("gives the same patient a different pseudonym at each clinic", () => {
    const satellite = new Party("Satellite clinic");
    expect(patient.patientRefAt(clinic.clinicId)).not.toEqual(
      patient.patientRefAt(satellite.clinicId),
    );
  });

  it("gives the same record a different commitment with a different salt", () => {
    const record = visit(140n);
    const a = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      record,
      random(32),
    );
    const b = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      record,
      random(32),
    );
    expect(a).not.toEqual(b);
  });

  it("gives a different commitment when any value of the record changes", () => {
    const salt = random(32);
    const a = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      visit(140n),
      salt,
    );
    const b = pureCircuits.visitLeaf(
      clinic.clinicId,
      patient.patientRefAt(clinic.clinicId),
      visit(141n),
      salt,
    );
    expect(a).not.toEqual(b);
  });
});

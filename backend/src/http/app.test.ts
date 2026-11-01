import { mkdtempSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { inputFromVisit } from "../data/entry.js";
import { generateVisits } from "../data/synthetic.js";
import { DemoSession } from "../demo/session.js";
import { SimulatorExecutor } from "../demo/simulator-executor.js";
import { type AppState, createApp, newState } from "./app.js";

/** The API around a simulator session, on a random local port. */
async function start(): Promise<{ state: AppState; server: Server; url: string }> {
  const state = newState("simulator");
  state.session = await DemoSession.open(
    new SimulatorExecutor(),
    mkdtempSync(join(tmpdir(), "telesphoros-api-")),
  );
  state.starting = null;
  const server = createServer(createApp(state, join(tmpdir(), "no-such-dist")));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { state, server, url: `http://127.0.0.1:${port}` };
}

describe("the clinic's API", () => {
  let api: Awaited<ReturnType<typeof start>>;
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${api.url}${path}`, {
      method,
      headers: { "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, json: (await res.json()) as Record<string, unknown> };
  };
  const [example] = generateVisits(3, "app-test");
  if (!example) throw new Error("no example");

  beforeEach(async () => {
    api = await start();
  });

  afterEach(async () => {
    await new Promise((resolve) => api.server.close(resolve));
  });

  it("refuses to record a visit before the demo is set up", async () => {
    const r = await call("POST", "/api/clinic/hospital/visits", {
      patientRef: "00".repeat(32),
      visit: {},
    });
    expect(r.status).toBe(409);
  });

  it("gives the clinic's ID and says when it's registered", async () => {
    const before = await call("GET", "/api/clinic/satellite/identity");
    expect(before.json.registered).toBe(false);
    expect(before.json.clinicId).toMatch(/^[0-9a-f]{64}$/);
    await call("POST", "/api/setup");
    const after = await call("GET", "/api/clinic/satellite/identity?lang=fr");
    expect(after.json.registered).toBe(true);
    expect(after.json.label).toBe("Clinique satellite 1");
  });

  it("records a visit typed by the clinic, on the ledger and in the patient's copy", async () => {
    await call("POST", "/api/setup");
    const card = await call("GET", "/api/patient/patient2/card");
    const r = await call("POST", "/api/clinic/satellite/visits?lang=fr", {
      patientRef: card.json.patientRef,
      visit: inputFromVisit(example),
    });
    expect(r.status).toBe(200);
    const report = r.json.report as { ok: boolean; title: string };
    expect(report.ok).toBe(true);
    expect(report.title).toBe(
      "1. La clinique satellite 1 enregistre une consultation pour le patient SYN-0002",
    );

    const list = await call("GET", "/api/clinic/satellite/visits");
    const visits = list.json.visits as Record<string, unknown>[];
    expect(visits).toHaveLength(1);
    expect(visits[0]).toMatchObject({
      onLedger: true,
      glucose: example.labs.glucose,
      systolic: example.triage.systolic,
      localId: example.patient.syntheticId,
      patient: "Patient SYN-0002",
    });
    // The other clinic recorded nothing.
    expect((await call("GET", "/api/clinic/hospital/visits")).json.visits).toEqual([]);
    // The patient got their copy, with exactly the values typed.
    expect(api.state.session?.clinicBundle("patient2")?.visit.labs).toEqual(example.labs);
  });

  it("records a visit for a pseudonym no demo patient has, without a copy", async () => {
    await call("POST", "/api/setup");
    const r = await call("POST", "/api/clinic/hospital/visits", {
      patientRef: "ab".repeat(32),
      visit: inputFromVisit(example),
    });
    const report = r.json.report as { actions: string[] };
    expect(
      report.actions.some((a) => a.startsWith("No patient in the demo has this pseudonym")),
    ).toBe(true);
    const visits = (await call("GET", "/api/clinic/hospital/visits")).json.visits as unknown[];
    expect(visits).toHaveLength(1);
  });

  it("names the field to correct, and records nothing", async () => {
    await call("POST", "/api/setup");
    const card = await call("GET", "/api/patient/patient1/card");
    const visit = inputFromVisit(example);
    visit.values = { ...visit.values, oxygen: "101" };
    const r = await call("POST", "/api/clinic/hospital/visits", {
      patientRef: card.json.patientRef,
      visit,
    });
    expect(r.status).toBe(422);
    expect(r.json).toMatchObject({ field: "oxygen", problem: "outOfRange" });
    const bad = await call("POST", "/api/clinic/hospital/visits", {
      patientRef: "not-hex",
      visit: inputFromVisit(example),
    });
    expect(bad.json).toMatchObject({ field: "patientRef", problem: "invalid" });
    expect((await call("GET", "/api/clinic/hospital/visits")).json.visits).toEqual([]);
  });

  it("refuses an unknown clinic or patient", async () => {
    expect((await call("GET", "/api/clinic/nowhere/identity")).status).toBe(404);
    expect((await call("GET", "/api/patient/patient9/card")).status).toBe(404);
    expect((await call("GET", "/api/nothing")).status).toBe(404);
  });

  it("serves the form's fields and example visits", async () => {
    const fields = await call("GET", "/api/visit-fields");
    expect((fields.json.fields as unknown[]).length).toBe(13);
    const ex = await call("GET", "/api/clinic/example?n=4");
    expect(ex.json).toMatchObject({
      values: expect.objectContaining({ glucose: expect.any(String) }),
    });
  });

  it("keeps the guided demo's steps working", async () => {
    await call("POST", "/api/setup");
    for (const path of ["/api/record-visit", "/api/consent-grant", "/api/check-eligibility"]) {
      const r = await call("POST", path, { patient: "patient1" });
      expect((r.json as { ok: boolean }).ok).toBe(true);
    }
    const status = await call("GET", "/api/status");
    expect((status.json.history as unknown[]).length).toBe(4);
  });
});

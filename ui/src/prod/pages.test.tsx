import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setLang } from "../lib/lang";
import { parseRequestCode } from "../lib/requestCode";
import AdminPage from "./pages/AdminPage";
import ClinicPage from "./pages/ClinicPage";
import ResearcherPage, { requestCodeOf } from "./pages/ResearcherPage";
import { routeOf } from "./router";
import { readSettings, type Settings } from "./settings";
import { forgetVault, vault } from "./store";
import { studyIdOf, studyNameOf } from "./studies";

const result = readSettings({
  VITE_CONTRACT_ADDRESS: "ab".repeat(32),
  VITE_NETWORK_ID: "undeployed",
  VITE_PROVERS: "device,service",
  VITE_PAYERS: "own",
  VITE_HRDF_SERVICE: "http://127.0.0.1:8790",
});
const settings = (result.ok ? result.settings : null) as Settings;

beforeEach(async () => {
  setLang("en");
  forgetVault();
  await (await vault()).destroy();
});
afterEach(() => cleanup());

describe("routes", () => {
  it("chooses the page from the address", () => {
    expect(routeOf("")).toBe("home");
    expect(routeOf("#/")).toBe("home");
    expect(routeOf("#/clinic")).toBe("clinic");
    expect(routeOf("#/demo")).toBe("notfound");
  });
});

describe("study names", () => {
  it("pads the name to 32 bytes, as the demo does", () => {
    const id = studyIdOf(" FIU diabetes ");
    expect(id).toHaveLength(32);
    expect(studyNameOf(id as Uint8Array)).toBe("FIU diabetes");
    expect(studyIdOf("")).toBeNull();
    expect(studyIdOf("é".repeat(17))).toBeNull();
  });
});

describe("the administrator's page", () => {
  it("asks for a wallet first", () => {
    render(<AdminPage settings={settings} />);
    expect(screen.getByText(/Connect your wallet: it pays the administrator's fees/)).toBeTruthy();
  });
});

describe("the clinic's page", () => {
  it("creates the clinic's secret and shows its ID, in French", async () => {
    act(() => setLang("fr"));
    render(<ClinicPage settings={settings} />);
    const site = await screen.findByLabelText("Quel site est-ce ?");
    fireEvent.change(site, { target: { value: "Satellite clinic 1" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer le secret de la clinique" }));
    const id = await screen.findByTestId("clinic-id");
    expect(id.textContent).toMatch(/^[0-9a-f]{64}$/);
    expect(screen.getByRole("heading", { name: "Satellite clinic 1" })).toBeTruthy();
    // The secret is kept in the vault, and the ID shown is computed from it, not the secret.
    const kept = await (await vault()).get<{ secret: Uint8Array }>("clinic/identity");
    expect(kept?.secret).toHaveLength(32);
    expect(id.textContent).not.toContain(
      Array.from(kept?.secret ?? [], (b) => b.toString(16).padStart(2, "0")).join(""),
    );
  });
});

describe("the researcher's page", () => {
  it("asks for a wallet first, in French", () => {
    act(() => setLang("fr"));
    render(<ResearcherPage settings={settings} />);
    expect(
      screen.getByText(/Connectez votre portefeuille : la page lit le registre à travers lui/),
    ).toBeTruthy();
  });

  it("makes request codes the patient's page reads", () => {
    const code = requestCodeOf({ study: "ab".repeat(32), requestSecret: "cd".repeat(32) });
    expect(parseRequestCode(code)).toEqual({
      study: "ab".repeat(32),
      requestSecret: "cd".repeat(32),
    });
  });
});

describe("reading the ledger", () => {
  it("reads it again on its own, so a page left open sees new studies", async () => {
    const { useLedger } = await import("./store");
    const { renderHook, waitFor } = await import("@testing-library/react");
    let calls = 0;
    const fetchSpy = (async () => {
      calls++;
      return new Response(JSON.stringify({ data: { contractAction: null } }));
    }) as typeof fetch;
    const original = globalThis.fetch;
    globalThis.fetch = fetchSpy;
    try {
      renderHook(() => useLedger("http://indexer.test", "ab".repeat(32), 50));
      await waitFor(() => expect(calls).toBeGreaterThanOrEqual(3));
    } finally {
      globalThis.fetch = original;
    }
  });
});

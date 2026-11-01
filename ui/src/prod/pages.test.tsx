import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setLang } from "../lib/lang";
import AdminPage from "./pages/AdminPage";
import ClinicPage from "./pages/ClinicPage";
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

import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setLang } from "../lib/lang";
import RoleGate, { VaultBar } from "./components/RoleGate";
import { unlockedVault } from "./store";
import { freshVaults } from "./testVaults";

beforeEach(async () => {
  setLang("en");
  await freshVaults(false);
});
afterEach(() => cleanup());

// The page behind its gate, and the status bar's vault item, which shows once the vault is open.
const page = (role: "clinic" | "patient") =>
  render(
    <>
      <RoleGate role={role} title={role}>
        <p>{role}'s page</p>
      </RoleGate>
      <VaultBar role={role} />
    </>,
  );

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("each role's page behind its own vault", () => {
  it("shows nothing of the page until the role's vault is made, then locks and unlocks it", async () => {
    page("clinic");
    await screen.findByRole("heading", { name: "A passphrase for this vault" });
    expect(screen.queryByText("clinic's page")).toBeNull();

    type("Passphrase", "short");
    type("The passphrase again", "short");
    fireEvent.click(screen.getByRole("button", { name: "Create the vault" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "The passphrase needs at least 8 characters.",
    );
    type("Passphrase", "clinic passphrase");
    type("The passphrase again", "clinic passphrase!");
    fireEvent.click(screen.getByRole("button", { name: "Create the vault" }));
    expect(screen.getByRole("alert").textContent).toBe("The two passphrases differ.");
    type("The passphrase again", "clinic passphrase");
    fireEvent.click(screen.getByRole("button", { name: "Create the vault" }));
    await screen.findByText("clinic's page");
    expect(screen.getByTestId("vault-open").textContent).toContain(
      "The clinic's vault is unlocked.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Lock" }));
    await screen.findByRole("heading", { name: "Unlock this vault" });
    expect(screen.queryByText("clinic's page")).toBeNull();
    expect(unlockedVault("clinic")).toBeNull();

    type("Passphrase", "wrong passphrase");
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect((await screen.findByRole("alert")).textContent).toBe("That passphrase doesn't open it.");
    type("Passphrase", "clinic passphrase");
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    await screen.findByText("clinic's page");
  });

  it("asks the patient for their own vault, even when the clinic's is open, in French", async () => {
    act(() => setLang("fr"));
    page("clinic");
    await screen.findByLabelText("Phrase secrète");
    type("Phrase secrète", "clinic passphrase");
    type("La phrase secrète, à nouveau", "clinic passphrase");
    fireEvent.click(screen.getByRole("button", { name: "Créer le coffre" }));
    await screen.findByText("clinic's page");
    cleanup();
    page("patient");
    await screen.findByRole("heading", { name: "Une phrase secrète pour ce coffre" });
    expect(screen.queryByText("patient's page")).toBeNull();
    expect(unlockedVault("patient")).toBeNull();
  });
});

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import qrcode from "qrcode-generator";
import { installStandin } from "./standin";

/*
  Screenshots of the production page for doc/SCREENSHOTS.md, taken from the built page on the
  devnet while the parties go through the whole flow with real proofs. Run with SCREENSHOTS=1 and
  DEVNET=1. Every value in them is synthetic.
*/

const SETUP = new URL("./.devnet.json", import.meta.url);
// A file path, not URL.pathname: the project's path has spaces, which a URL keeps encoded as %20.
const OUT = fileURLToPath(new URL("../../doc/screenshots/", import.meta.url));
const BASE = "http://localhost:4174";
const PROOF = { timeout: 600_000 };
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };

const VISIT: Record<string, string> = {
  heartRate: "81",
  oxygen: "96",
  respiratoryRate: "17",
  systolic: "141",
  diastolic: "88",
  temperatureC: "37.1",
  bmi: "30.2",
  hematocrit: "40.5",
  glucose: "163",
  hdl: "41",
  ldl: "139",
  hemoglobin: "12.9",
  creatinine: "1.12",
};

const shot = (page: Page, name: string, fullPage = true) =>
  page.screenshot({ path: join(OUT, `${name}.png`), fullPage, animations: "disabled" });

/** One 1920 × 1080 frame of YUV 4:2:0 video showing `text` as a QR code, for Chromium's fake camera. */
function qrVideo(text: string, file: string) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const w = 1920;
  const h = 1080;
  const scale = Math.floor((h - 80) / n);
  const left = Math.floor((w - n * scale) / 2);
  const top = Math.floor((h - n * scale) / 2);
  const y = Buffer.alloc(w * h, 255);
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (!qr.isDark(row, col)) continue;
      for (let dy = 0; dy < scale; dy++) {
        const start = (top + row * scale + dy) * w + left + col * scale;
        y.fill(0, start, start + scale);
      }
    }
  }
  const chroma = Buffer.alloc((w / 2) * (h / 2), 128);
  const header = `YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\nFRAME\n`;
  writeFileSync(file, Buffer.concat([Buffer.from(header), y, chroma, chroma]));
}

async function readQr(page: Page, selector: string): Promise<string | null> {
  const png = PNG.sync.read(await page.locator(selector).screenshot());
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
}

test.skip(
  process.env.SCREENSHOTS !== "1" || process.env.DEVNET !== "1" || !existsSync(SETUP),
  "set SCREENSHOTS=1 and DEVNET=1, with the devnet running",
);
test.setTimeout(3_000_000);

test("screenshots of every page, through the whole flow", async ({ browser, playwright }) => {
  mkdirSync(OUT, { recursive: true });
  const d = JSON.parse(readFileSync(SETUP, "utf8")) as { adminSecret: string };
  const { StandinWallet } = await import("../../backend/src/standin/wallet.ts");
  const { GENESIS_SEED } = await import("../../backend/src/midnight/network.ts");
  const wallet = await StandinWallet.create({ seed: GENESIS_SEED, live: true });
  const profile = mkdtempSync(join(tmpdir(), "telesphoros-shots-patient-"));
  const video = `${profile}-qr.y4m`;
  let patientContext: BrowserContext | null = null;

  const party = async (
    path: string,
    lang: "en" | "fr",
    colorScheme: "light" | "dark" = "light",
  ) => {
    // Twice the pixel density: sharper screenshots, and the clinic's QR code readable by jsQR.
    const context = await browser.newContext({
      viewport: DESKTOP,
      deviceScaleFactor: 2,
      colorScheme,
      acceptDownloads: true,
    });
    const page = await context.newPage();
    await page.addInitScript((l) => {
      if (localStorage.getItem("lang") === null) localStorage.setItem("lang", l);
    }, lang);
    await installStandin(page, { wallet });
    await page.goto(path);
    return page;
  };
  const openPatient = async (
    camera: string | null,
    lang: "en" | "fr" = "en",
    viewport: { width: number; height: number } = PHONE,
  ) => {
    const context = await playwright.chromium.launchPersistentContext(profile, {
      baseURL: BASE,
      viewport,
      deviceScaleFactor: 2,
      colorScheme: "light",
      acceptDownloads: true,
      permissions: camera ? ["camera"] : [],
      args: camera
        ? [
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            `--use-file-for-fake-video-capture=${camera}`,
          ]
        : [],
    });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.addInitScript((l) => localStorage.setItem("lang", l), lang);
    await installStandin(page, { wallet });
    await page.goto("/#/patient");
    return { context, page };
  };

  try {
    // Home, before and after connecting a wallet.
    const home = await party("/", "en");
    await expect(home.getByTestId("vault-ready")).toBeVisible();
    await shot(home, "01-home");
    await home.getByRole("button", { name: "Connect" }).click();
    await expect(home.getByTestId("wallet-unshielded")).toBeVisible();
    await shot(home, "02-home-wallet-connected");

    // The patient's card, on a phone.
    let p = await openPatient(null);
    patientContext = p.context;
    const patientRef = (await p.page.getByTestId("patient-ref").textContent()) ?? "";
    await shot(p.page, "10-patient-card-phone", false);
    await p.context.close();
    patientContext = null;

    // The clinic sets up and shows its ID.
    const clinic = await party("/#/clinic", "en");
    await clinic.getByRole("button", { name: "Connect" }).click();
    await shot(clinic, "05-clinic-setup");
    await clinic.getByLabel("Which site is this?").selectOption("Satellite clinic 2");
    await clinic.getByRole("button", { name: "Create the clinic's secret" }).click();
    const clinicId = (await clinic.getByTestId("clinic-id").textContent()) ?? "";
    await expect(clinic.getByTestId("clinic-not-registered")).toBeVisible();
    await shot(clinic, "06-clinic-id-not-registered");

    // The administrator imports the secret, registers the clinic and opens a study.
    const admin = await party("/#/admin", "en");
    await admin.getByRole("button", { name: "Connect" }).click();
    await shot(admin, "03-admin-import-secret");
    await admin.getByLabel("Secret (64 hexadecimal characters)").fill(d.adminSecret);
    await admin.getByRole("button", { name: "Keep it in this browser" }).click();
    await admin.getByRole("radio", { name: /HRDF's proving service/ }).check();
    await admin.getByLabel("Clinic's name").fill("Satellite clinic 2");
    await admin.getByLabel("Clinic ID").fill(clinicId);
    await admin.getByRole("button", { name: "Register", exact: true }).click();
    await expect(admin.getByRole("status")).toBeVisible();
    await shot(admin, "04a-admin-proving");
    await expect(admin.getByTestId("action-done")).toBeVisible(PROOF);
    const study = "FIU diabetes 2026";
    const existing = await admin
      .getByTestId("admin-studies")
      .textContent()
      .catch(() => "");
    const name = existing?.includes(`${study}:`)
      ? `FIU diabetes ${Date.now().toString(36)}`
      : study;
    await admin.getByLabel("Study's name").fill(name);
    await admin.getByLabel("Glucose threshold").fill("150");
    await admin.getByRole("button", { name: "Open the study" }).click();
    await expect(admin.getByTestId("action-done")).toBeVisible(PROOF);
    await shot(admin, "04b-admin-clinic-and-study");

    // The clinic records a visit: the form, the review, and the copy as a QR code.
    await expect(clinic.getByTestId("clinic-registered")).toBeVisible({ timeout: 60_000 });
    await clinic.getByRole("radio", { name: /HRDF's proving service/ }).check();
    await clinic.locator("#f-patientRef").fill(patientRef);
    await clinic.locator("#f-localId").fill("AQ-0412");
    await clinic.locator("#f-age").fill("62");
    await clinic.locator("#f-sex").selectOption("F");
    await clinic.locator("#f-language").selectOption("ht");
    for (const [key, value] of Object.entries(VISIT)) await clinic.locator(`#f-${key}`).fill(value);
    await clinic.locator("#f-ecg").fill("Normal sinus rhythm.");
    await clinic.locator("#f-otoscope").fill("Normal eardrums.");
    await shot(clinic, "07-clinic-visit-form");
    await clinic.getByRole("button", { name: "Check the visit" }).click();
    await shot(clinic, "08-clinic-review");
    await clinic.getByRole("button", { name: "Record the visit" }).click();
    await expect(clinic.getByTestId("action-done")).toBeVisible(PROOF);
    await shot(clinic, "09-clinic-visit-copy-qr");
    const copy = (await readQr(clinic, '[data-testid="copy-qr"] svg')) ?? "";
    expect(copy, "the clinic's QR code couldn't be read").toContain('"type":"telesphoros-visit"');

    // The patient scans the copy with the camera, consents and answers.
    qrVideo(copy, video);
    p = await openPatient(video);
    patientContext = p.context;
    const patient = p.page;
    await patient.getByRole("button", { name: "Scan the QR code", exact: true }).click();
    await expect(patient.locator("video")).toBeVisible();
    await shot(patient, "11-patient-scanning-phone", false);
    await expect(patient.getByTestId("received")).toHaveText("Visit added to this device.", {
      timeout: 30_000,
    });
    await patient.getByRole("region", { name: "My visits" }).scrollIntoViewIfNeeded();
    await shot(patient, "12-patient-visit-added-phone");
    await patient.getByRole("radio", { name: /HRDF's proving service/ }).check();
    const consents = patient.getByRole("region", { name: "My consents" });
    await consents
      .getByRole("listitem")
      .filter({ hasText: name })
      .getByRole("button", { name: "I agree" })
      .click();
    await expect(consents.getByTestId("action-done")).toBeVisible(PROOF);
    await shot(patient, "13-patient-consent-phone");

    // The researcher makes requests.
    const researcher = await party("/#/researcher", "en");
    await researcher.getByRole("button", { name: "Connect" }).click();
    await researcher
      .getByLabel("Study", { exact: true })
      .selectOption({ label: `${name} (glucose at or above 150 mg/dL)` });
    const codes: string[] = [];
    for (let i = 0; i < 2; i++) {
      await researcher.getByRole("button", { name: "Create a request" }).click();
      await expect(researcher.getByTestId("researcher-answers").getByRole("row")).toHaveCount(
        i + 2,
      );
      codes.push((await researcher.getByTestId("request-code").textContent()) ?? "");
    }
    await shot(researcher, "16-researcher-request");

    // The patient answers: the payer choice, HRDF paying, then the researcher (a proof file).
    const answer = patient.getByRole("region", { name: "Answer a researcher" });
    await patient.getByLabel("Request code").fill(codes[0] ?? "");
    await answer.getByRole("radio", { name: /^My own wallet/ }).check();
    await shot(patient, "14-patient-answer-payers-phone");
    await answer.getByRole("radio", { name: /^HRDF/ }).check();
    await answer.getByRole("button", { name: "Answer", exact: true }).click();
    await expect(answer.getByTestId("action-done")).toBeVisible(PROOF);
    await patient.getByLabel("Request code").fill(codes[1] ?? "");
    await answer.getByRole("radio", { name: /^The researcher/ }).check();
    const [proofFile] = await Promise.all([
      patient.waitForEvent("download", PROOF),
      answer.getByRole("button", { name: "Answer", exact: true }).click(),
    ]);
    await expect(answer.getByTestId("action-file")).toBeVisible();
    await shot(patient, "15-patient-proof-file-phone");

    // The researcher pays for the file and reads the answers.
    await researcher.getByLabel("Open a proof file").setInputFiles(await proofFile.path());
    await expect(researcher.getByTestId("file-paid")).toBeVisible(PROOF);
    await researcher.getByRole("button", { name: "Read the ledger again" }).click();
    await expect(researcher.getByTestId("researcher-totals")).toContainText("2 yes");
    await shot(researcher, "17-researcher-answers");

    // The patient's page in French, and the home page in night mode.
    await patientContext.close();
    patientContext = null;
    const p2 = await openPatient(null, "fr");
    patientContext = p2.context;
    await expect(p2.page.getByTestId("patient-visits")).toBeVisible();
    await shot(p2.page, "18-patient-french-phone");
    const night = await party("/", "en", "dark");
    await night.getByRole("button", { name: "Connect" }).click();
    await expect(night.getByTestId("wallet-unshielded")).toBeVisible();
    await shot(night, "19-home-night-mode");

    // The patient's page on a computer: the same browser profile, at desktop size.
    await patientContext.close();
    patientContext = null;
    const desk = await openPatient(null, "en", DESKTOP);
    patientContext = desk.context;
    const deskPage = desk.page;
    await expect(deskPage.getByTestId("patient-visits")).toContainText("Recorded on the ledger.", {
      timeout: 60_000,
    });
    await expect(
      deskPage.getByRole("region", { name: "My consents" }).getByText("Consent given."),
    ).toBeVisible();
    await shot(deskPage, "20-patient-computer");
    // Answering a request on a computer: the study asking, what the researcher learns, who pays.
    await deskPage.getByLabel("Request code").fill(codes[0] ?? "");
    await expect(deskPage.getByTestId("asked")).toContainText(name);
    const deskAnswer = deskPage.getByRole("region", { name: "Answer a researcher" });
    await deskAnswer.getByRole("radio", { name: /^My own wallet/ }).check();
    await expect(deskAnswer.getByTestId("own-wallet-warning")).toBeVisible();
    await deskAnswer.scrollIntoViewIfNeeded();
    await shot(deskPage, "21-patient-computer-answer", false);
  } finally {
    await patientContext?.close();
    await wallet.stop();
    rmSync(profile, { recursive: true, force: true });
    rmSync(video, { force: true });
  }
});

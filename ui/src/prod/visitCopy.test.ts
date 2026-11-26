import { visitFromInput } from "@telesphoros/backend/data/entry";
import { newBundle } from "@telesphoros/backend/storage/bundle";
import qrcode from "qrcode-generator";
import { describe, expect, it } from "vitest";
import { commitmentHex, decodeCopy, encodeCopy } from "./visitCopy";

const visit = visitFromInput(
  {
    patient: { localId: "AQ-0042", age: "51", sex: "F", language: "ht" },
    visitDate: "2026-10-30",
    values: {
      heartRate: "78",
      oxygen: "97",
      respiratoryRate: "16",
      systolic: "128",
      diastolic: "82",
      temperatureC: "36.8",
      bmi: "27.4",
      hematocrit: "39.5",
      glucose: "142",
      hdl: "48",
      ldl: "121",
      hemoglobin: "13.1",
      creatinine: "0.92",
    },
    notes: { ecg: "x".repeat(500), otoscope: "y".repeat(500) },
  },
  "Aquin Community Hospital",
  new Date("2026-11-01"),
);
const bundle = newBundle(visit, new Uint8Array(32).fill(1), new Uint8Array(32).fill(2), (n) =>
  new Uint8Array(n).fill(3),
);

describe("the patient's copy of a visit", () => {
  it("comes back as it went, with the same commitment", () => {
    const back = decodeCopy(encodeCopy(bundle));
    expect(back).toEqual(bundle);
    expect(commitmentHex(back as typeof bundle)).toBe(commitmentHex(bundle));
  });

  it("refuses anything that isn't a copy", () => {
    expect(decodeCopy("tsr1.abc")).toBeNull();
    expect(decodeCopy(JSON.stringify({ type: "telesphoros-visit", format: 2 }))).toBeNull();
    const broken = JSON.parse(encodeCopy(bundle));
    broken.salt = "zz";
    expect(decodeCopy(JSON.stringify(broken))).toBeNull();
  });

  it("fits one QR code even with both notes at their longest", () => {
    const qr = qrcode(0, "M");
    qr.addData(encodeCopy(bundle));
    qr.make();
    expect(qr.getModuleCount()).toBeLessThanOrEqual(177);
  });
});

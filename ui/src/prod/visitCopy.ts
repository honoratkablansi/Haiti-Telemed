/*
  The patient's copy of a visit: everything they need to prove facts about it, and to read it.
  It is the clinic's bundle (backend/src/storage/bundle.ts): the full visit, the clinic's ID, the
  patient's pseudonym and the salt. The clinic hands it over as a QR code (the default), or a file.

  It is as sensitive as the medical record itself: it shows the visit in plain form.
*/
import type { Visit } from "@telesphoros/backend/data/synthetic";
import { commitmentOf, type VisitBundle } from "@telesphoros/backend/storage/bundle";
import { toHex } from "./vault";

const TYPE = "telesphoros-visit";
const FORMAT = 1;

export type VisitCopy = {
  readonly type: typeof TYPE;
  readonly format: typeof FORMAT;
} & VisitBundle;

/** The copy as text, for a QR code or a file. */
export const encodeCopy = (bundle: VisitBundle): string =>
  JSON.stringify({ type: TYPE, format: FORMAT, ...bundle });

const isHex64 = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

/** The bundle in a copy, or null when the text isn't a visit copy. */
export function decodeCopy(text: string): VisitBundle | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const c = parsed as Partial<VisitCopy> | null;
  if (!c || c.type !== TYPE || c.format !== FORMAT) return null;
  if (!isHex64(c.clinicId) || !isHex64(c.patientRef) || !isHex64(c.salt)) return null;
  const v = c.visit as Visit | undefined;
  if (v?.synthetic !== true || typeof v.visitDate !== "string" || !v.triage || !v.labs) return null;
  const bundle: VisitBundle = {
    visit: v,
    clinicId: c.clinicId as string,
    patientRef: c.patientRef as string,
    salt: c.salt as string,
  };
  try {
    commitmentOf(bundle);
  } catch {
    return null;
  }
  return bundle;
}

/** The visit's commitment on the ledger, in hex: its identifier everywhere in the page. */
export const commitmentHex = (bundle: VisitBundle): string => toHex(commitmentOf(bundle));

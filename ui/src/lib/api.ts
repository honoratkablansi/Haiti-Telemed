/**
 * The demo backend's API (backend/src/server.ts). Types mirror backend/src/demo/session.ts. Every
 * request carries the page's language, and the backend answers in it.
 */
import type { Lang } from "./i18n";

export type PatientKey = "patient1" | "patient2";

export type StepReport = {
  /** Position in the session's history, a stable key for the list. */
  seq?: number;
  step: string;
  title: string;
  ok: boolean;
  actions: string[];
  knowledge: { party: string; knows: string[] }[];
  public: string[];
  txIds: string[];
  refusal?: string;
};

export type Status = {
  notice: string;
  starting: string | null;
  busy: string | null;
  network: string;
  contractAddress: string | null;
  setUp: boolean;
  lang: Lang;
  /** `id` is the study's name as stored on-chain; `name` is translated. */
  study: { id: string; name: string; glucoseThreshold: number };
  patients: { key: PatientKey; label: string; hasVisit: boolean; glucose: number | null }[];
  history: StepReport[];
};

export type View = {
  lang: Lang;
  /** The patient's name on its own, and as named inside a sentence ("le patient SYN-0001"). */
  patient: string;
  patientRef: string;
  public: {
    network: string;
    contractAddress: string | null;
    bytes: number;
    admin: string;
    clinics: { count: number };
    visits: { count: number; root: string };
    studies: { id: string; name: string; glucoseThreshold: number }[];
    consents: string[];
    answers: { requestKey: string; study: string; participant: string; eligible: boolean }[];
    rawStateHex: string;
  };
  researcher: {
    requestKey: string;
    at: string;
    answer: string | null;
    participant: string | null;
    refusal: string | null;
  }[];
  clinic: {
    name: string;
    record: {
      patient: { syntheticId: string; age: number; sex: string; language: string };
      visitDate: string;
      triage: Record<string, number>;
      labs: Record<string, number>;
      attachments: { ecg: string; otoscope: string };
    };
    salt: string;
    commitment: string;
    encryptedBytes: number;
    encryptedPreview: string;
    pseudonymInStudy: string;
    visitPseudonym: string;
  } | null;
  tamper: {
    original: number;
    changed: number;
    matchesLedger: boolean;
    originalMatches: boolean;
  } | null;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `${res.status} ${res.statusText}`);
  return data;
}

export const api = {
  status: (lang: Lang) => request<Status>(`/api/status?lang=${lang}`),
  view: (patient: PatientKey, lang: Lang) =>
    request<View>(`/api/view?patient=${patient}&lang=${lang}`),
  step: (path: string, patient: PatientKey, lang: Lang) =>
    request<StepReport>(`/api/${path}?lang=${lang}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ patient }),
    }),
};

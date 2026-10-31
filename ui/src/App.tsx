import { useCallback, useEffect, useState } from "react";
import AttackerView from "./components/AttackerView";
import StepLog from "./components/StepLog";
import ThemeToggle from "./components/ThemeToggle";
import { api, type PatientKey, type Status, type View } from "./lib/api";

type StepDef = {
  path: string;
  label: string;
  /** Why the button can't be pressed yet, or null when it can. */
  blocked: (s: Status, patient: PatientKey) => string | null;
};

const STEPS: StepDef[] = [
  {
    path: "setup",
    label: "0. Set up",
    blocked: (s) => (s.setUp ? "Done" : null),
  },
  {
    path: "record-visit",
    label: "1. Clinic records the visit",
    blocked: (s, p) =>
      !s.setUp ? "Set up first" : s.patients.find((x) => x.key === p)?.hasVisit ? "Recorded" : null,
  },
  {
    path: "consent-grant",
    label: "2. Patient consents",
    blocked: (s, p) =>
      !s.patients.find((x) => x.key === p)?.hasVisit ? "Record the visit first" : null,
  },
  {
    path: "check-eligibility",
    label: "3. Researcher asks",
    blocked: (s, p) =>
      !s.patients.find((x) => x.key === p)?.hasVisit ? "Record the visit first" : null,
  },
  {
    path: "consent-revoke",
    label: "4. Patient withdraws consent",
    blocked: (s, p) =>
      !s.patients.find((x) => x.key === p)?.hasVisit ? "Record the visit first" : null,
  },
];

export default function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [patient, setPatient] = useState<PatientKey>("patient1");
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await api.status();
      setStatus(next);
      if (next.setUp) setView(await api.view(patient));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [patient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // While the backend starts (wallet sync) or a step runs, check again every two seconds.
  const waiting = !status || status.starting !== null || status.busy !== null || running !== null;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [waiting, refresh]);

  async function run(step: StepDef) {
    setRunning(step.label);
    setError(null);
    try {
      await api.step(step.path, patient);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(null);
      await refresh();
    }
  }

  const real = status && status.network !== "simulator";

  return (
    <div className="page page--wide">
      <header className="page__top">
        <span className="wordmark">
          Telesphoros <span className="wordmark__second">data protection demo</span>
        </span>
        <ThemeToggle />
      </header>

      <main className="page__main">
        <h1 className="title">Prove it, without showing it.</h1>
        <p className="lede">
          A clinic in Aquin records a visit. A researcher at FIU needs to know one thing: does this
          patient qualify for the diabetes study, and have they agreed? With Midnight the researcher
          gets a yes or no it can check for itself, without an account at the clinic, and without
          ever seeing who the patient is or what the record says.
        </p>

        <p className="notice" role="note">
          <strong>Synthetic data only:</strong> generated for the demo, never a real patient.{" "}
          {status && (
            <>
              Network: <code>{status.network}</code>
              {real ? " (real zero-knowledge proofs)" : " (local simulation, no proofs)"}
              {status.contractAddress && (
                <>
                  , contract <code>{status.contractAddress.slice(0, 16)}…</code>
                </>
              )}
              .
            </>
          )}
        </p>

        {status?.starting && (
          <p className="status" role="status">
            Backend: {status.starting}
          </p>
        )}
        {error && (
          <p className="status status--error" role="alert">
            {error}
          </p>
        )}

        <section aria-labelledby="demo-heading" className="section">
          <h2 id="demo-heading" className="heading">
            The demo
          </h2>

          <fieldset className="patients">
            <legend className="label">Synthetic patient</legend>
            {status?.patients.map((p) => (
              <button
                key={p.key}
                type="button"
                className="bracketed"
                aria-pressed={patient === p.key}
                onClick={() => setPatient(p.key)}
              >
                {p.label}
                {p.glucose !== null && <span className="muted">&nbsp;· glucose {p.glucose}</span>}
              </button>
            ))}
          </fieldset>
          <p className="hint">
            The study: <strong>{status?.study.name}</strong>, eligible if glucose ≥{" "}
            {status?.study.glucoseThreshold} mg/dL.
          </p>

          <ol className="steps">
            {STEPS.map((step) => {
              const reason = status ? step.blocked(status, patient) : "Loading";
              const busy = Boolean(status?.busy || running || status?.starting);
              const disabled = reason !== null || busy;
              return (
                <li key={step.path}>
                  <button
                    type="button"
                    className={`bracketed${disabled ? " is-disabled" : ""}`}
                    aria-disabled={disabled}
                    onClick={() => !disabled && void run(step)}
                  >
                    {step.label}
                  </button>
                  {reason && reason !== "Loading" && <span className="muted"> {reason}</span>}
                  {running === step.label && (
                    <span className="muted" role="status">
                      {" "}
                      {real ? "Generating the proof and waiting for the block…" : "Running…"}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <StepLog reports={(status?.history ?? []).slice(-1)} label="Latest step" />
        </section>

        <section aria-labelledby="view-heading" className="section">
          <h2 id="view-heading" className="heading">
            What an attacker sees
          </h2>
          <p className="lede lede--tight">
            Everything on the public ledger, next to what the researcher and the clinic know.
          </p>
          {view ? <AttackerView view={view} /> : <p className="muted">Set up the demo first.</p>}
        </section>

        {(status?.history.length ?? 0) > 1 && (
          <section aria-labelledby="history-heading" className="section">
            <details className="history">
              <summary className="bracketed">
                <h2 id="history-heading" className="history__heading">
                  Every step so far ({status?.history.length})
                </h2>
              </summary>
              <StepLog reports={status?.history ?? []} label="Every step so far" />
            </details>
          </section>
        )}
      </main>

      <footer className="page__footer">
        <span className="muted">
          Haiti Telemedicine × Midnight. Synthetic data only. See doc/DATA_FLOW.md for how it works
          and its limits.
        </span>
      </footer>
    </div>
  );
}

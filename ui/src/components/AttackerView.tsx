import type { View } from "../lib/api";

const clip = (hex: string, n = 16) => (hex.length > n ? `${hex.slice(0, n)}…` : hex);

const TRIAGE: [string, string, (v: number) => string][] = [
  ["heartRate", "Heart rate", (v) => `${v} bpm`],
  ["oxygen", "Oxygen (SpO2)", (v) => `${v} %`],
  ["respiratoryRate", "Breathing", (v) => `${v} /min`],
  ["systolic", "Blood pressure", (v) => `${v}`],
  ["temperatureC", "Temperature", (v) => `${v} °C`],
  ["bmi", "BMI", (v) => `${v}`],
];

const LABS: [string, string, string][] = [
  ["glucose", "Glucose", "mg/dL"],
  ["hematocrit", "Hematocrit", "%"],
  ["hemoglobin", "Hemoglobin", "g/dL"],
  ["hdl", "HDL", "mg/dL"],
  ["ldl", "LDL", "mg/dL"],
  ["creatinine", "Creatinine", "mg/dL"],
];

/** Three columns: anyone reading the ledger, the researcher, the clinic. */
export default function AttackerView({ view }: { view: View }) {
  const p = view.public;
  return (
    <>
      <div className="columns">
        <section className="panel" aria-labelledby="col-public">
          <h3 id="col-public" className="panel__title">
            Anyone reading the public ledger
          </h3>
          <p className="panel__lede">
            The contract's full public state: {p.bytes} bytes. All of it:
          </p>
          <dl className="kv">
            <div>
              <dt>Administrator</dt>
              <dd>
                <code>{clip(p.admin)}</code> a hash of a secret
              </dd>
            </div>
            <div>
              <dt>Clinics</dt>
              <dd>{p.clinics.count} registered. Which one recorded a visit is hidden.</dd>
            </div>
            <div>
              <dt>Visits</dt>
              <dd>{p.visits.count} salted commitments, each hiding clinic, patient and record</dd>
            </div>
            {p.studies.map((s) => (
              <div key={s.id}>
                <dt>Study</dt>
                <dd>
                  {s.name}: glucose ≥ {s.glucoseThreshold} mg/dL
                </dd>
              </div>
            ))}
            <div>
              <dt>Consents</dt>
              <dd>
                {p.consents.length === 0
                  ? "none active"
                  : p.consents.map((c) => (
                      <code key={c} className="block">
                        pseudonym {clip(c)}
                      </code>
                    ))}
              </dd>
            </div>
            <div>
              <dt>Answers</dt>
              <dd>
                {p.answers.length === 0
                  ? "none yet"
                  : p.answers.map((a) => (
                      <code key={a.requestKey} className="block">
                        {clip(a.participant, 10)} → {a.eligible ? "YES" : "NO"}
                      </code>
                    ))}
              </dd>
            </div>
          </dl>
          <p className="panel__foot">
            Not in it: names, IDs, glucose or any other value, which clinic, any secret or salt.
          </p>
          <details className="raw">
            <summary className="bracketed">Raw state</summary>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling box must be reachable by keyboard */}
            <pre tabIndex={0}>
              <code>{p.rawStateHex.replace(/(.{64})/g, "$1\n")}</code>
            </pre>
          </details>
        </section>

        <section className="panel" aria-labelledby="col-researcher">
          <h3 id="col-researcher" className="panel__title">
            The FIU researcher
          </h3>
          <p className="panel__lede">For {view.patient}:</p>
          {view.researcher.length === 0 ? (
            <p className="muted">No request yet.</p>
          ) : (
            <ul className="answers">
              {view.researcher.map((r) => (
                <li key={r.requestKey}>
                  {r.answer ? (
                    <span className={`answer answer--${r.answer === "eligible" ? "yes" : "no"}`}>
                      {r.answer === "eligible" ? "Yes, eligible" : "No, not eligible"}
                    </span>
                  ) : (
                    <span className="answer answer--none">No answer: {r.refusal}</span>
                  )}
                  <span className="muted block">request {clip(r.requestKey, 12)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="panel__foot">
            One yes or no per request, checked by the network. No account at the clinic, no trust in
            anyone's server, nothing else about the patient.
          </p>
        </section>

        <section className="panel" aria-labelledby="col-clinic">
          <h3 id="col-clinic" className="panel__title">
            The clinic{view.clinic ? `: ${view.clinic.name}` : ""}
          </h3>
          {view.clinic ? (
            <>
              <p className="panel__lede">
                Full record of {view.clinic.record.patient.syntheticId}, decrypted with the clinic's
                key:
              </p>
              <dl className="kv kv--grid">
                {TRIAGE.map(([key, label, fmt]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>
                      {key === "systolic"
                        ? `${view.clinic?.record.triage.systolic}/${view.clinic?.record.triage.diastolic}`
                        : fmt(view.clinic?.record.triage[key] ?? 0)}
                    </dd>
                  </div>
                ))}
                {LABS.map(([key, label, unit]) => (
                  <div key={key} className={key === "glucose" ? "is-key" : undefined}>
                    <dt>{label}</dt>
                    <dd>
                      {view.clinic?.record.labs[key]} {unit}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="panel__foot">
                On disk: {view.clinic.encryptedBytes} encrypted bytes,{" "}
                <code>{clip(view.clinic.encryptedPreview, 24)}</code>
              </p>
            </>
          ) : (
            <p className="muted">No visit recorded for this patient yet.</p>
          )}
        </section>
      </div>

      {view.tamper && (
        <section className="panel panel--wide" aria-labelledby="tamper">
          <h3 id="tamper" className="panel__title">
            Can the record be changed afterwards?
          </h3>
          <ul className="answers">
            <li>
              Real record, glucose {view.tamper.original}:{" "}
              <strong>
                {view.tamper.originalMatches ? "matches a commitment on the ledger" : "not found"}
              </strong>
            </li>
            <li>
              Changed to glucose {view.tamper.changed}:{" "}
              <strong>
                {view.tamper.matchesLedger
                  ? "matches (unexpected)"
                  : "matches nothing on the ledger, so no proof can use it"}
              </strong>
            </li>
          </ul>
        </section>
      )}
    </>
  );
}

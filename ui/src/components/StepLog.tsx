import type { StepReport } from "../lib/api";

/** Every step run so far, newest first: what it did, who knows what, what became public. */
export default function StepLog({ reports, label }: { reports: StepReport[]; label: string }) {
  if (!reports.length) return null;
  return (
    <ol className="log" reversed aria-label={label}>
      {[...reports].reverse().map((r) => (
        <li key={r.seq ?? r.title} className={`log__item${r.ok ? "" : " log__item--refused"}`}>
          <h3 className="log__title">
            {r.title}
            {!r.ok && <span className="tag">Refused</span>}
          </h3>
          <ul className="log__actions">
            {r.actions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          {r.knowledge.length > 0 && (
            <dl className="log__knows">
              {r.knowledge.map((k) => (
                <div key={k.party}>
                  <dt>{k.party}</dt>
                  <dd>{k.knows.join("; ")}</dd>
                </div>
              ))}
              <div>
                <dt>Public ledger</dt>
                <dd>{r.public.join("; ")}</dd>
              </div>
            </dl>
          )}
          {r.txIds.length > 0 && (
            <p className="log__tx">
              {r.txIds.map((tx) => (
                <code key={tx}>tx {tx.length > 24 ? `${tx.slice(0, 24)}…` : tx}</code>
              ))}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

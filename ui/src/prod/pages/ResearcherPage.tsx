import { parseProven, refuseToPay } from "@telesphoros/backend/hrdf/refuse";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useState, useSyncExternalStore } from "react";
import QrCode from "../../components/QrCode";
import { type ActionFailure, failureOf, type Stage } from "../action";
import { payWithWallet } from "../chain/pay";
import { readUrlOf, waitForLedger } from "../chain/read";
import { useFailureText } from "../components/ActionStatus";
import { useProdT } from "../i18n";
import { readProofFile } from "../proofFile";
import type { Settings } from "../settings";
import { useLedger, useVaultEntry } from "../store";
import { studyNameOf } from "../studies";
import { fromHex, toHex } from "../vault";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/** A request this researcher made, kept in its vault: only the hash of the secret is ever public. */
type Request = { readonly study: string; readonly requestSecret: string; readonly at: string };

type Status = "waiting" | "yes" | "no" | "other study";

export const requestCodeOf = (r: Pick<Request, "study" | "requestSecret">) =>
  `tsr1.${r.study}.${r.requestSecret}`;

/**
 * FIU's researcher: makes requests, reads the answers from the ledger through their wallet, and
 * pays for patients' proof files. They never learn a patient's name, values, record or clinic.
 */
export default function ResearcherPage({ settings }: { settings: Settings }) {
  const { t } = useProdT();
  const failureText = useFailureText();
  const connection = useSyncExternalStore(subscribeConnection, currentConnection);
  const readUrl = connection ? readUrlOf(settings, connection) : null;
  const {
    ledger,
    error: readError,
    refresh,
    setLedger,
  } = useLedger(readUrl, settings.contractAddress);
  const [requests, setRequests] = useVaultEntry<Request[]>("researcher/requests");
  const [study, setStudy] = useState("");
  const [latest, setLatest] = useState<Request | null>(null);

  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  const [paid, setPaid] = useState<string | null>(null);

  const studies = ledger ? [...ledger.studies] : [];

  const newRequest = async () => {
    if (!/^[0-9a-f]{64}$/.test(study)) return;
    const r: Request = {
      study,
      requestSecret: toHex(crypto.getRandomValues(new Uint8Array(32))),
      at: new Date().toISOString(),
    };
    await setRequests([...(requests ?? []), r]);
    setLatest(r);
  };

  const statusOf = (r: Request): { status: Status; participant: string | null } => {
    const key = pureCircuits.requestKey(fromHex(r.requestSecret));
    if (!ledger?.answers.member(key)) return { status: "waiting", participant: null };
    const a = ledger.answers.lookup(key);
    if (toHex(a.study) !== r.study) return { status: "other study", participant: null };
    return { status: a.eligible ? "yes" : "no", participant: toHex(a.participant) };
  };

  const payFile = async (file: File | undefined) => {
    setFileProblem(null);
    setFailure(null);
    setPaid(null);
    if (!file || !connection || !readUrl) return;
    const proof = readProofFile(await file.text());
    if (!proof) return setFileProblem(t("researcher.file.notAFile"));
    if (proof.network !== settings.networkId || proof.contract !== settings.contractAddress) {
      return setFileProblem(t("researcher.file.otherContract"));
    }
    const tx = parseProven(proof.tx);
    const why = tx
      ? refuseToPay(tx, settings.contractAddress, ["proveEligibility"])
      : "not a transaction";
    if (why) return setFileProblem(t("researcher.file.notAnAnswer", { why }));
    const before = ledger?.answers.size() ?? 0n;
    try {
      setStage("paying");
      const txId = await payWithWallet(connection, proof.tx);
      setStage("confirming");
      setLedger(
        await waitForLedger(readUrl, settings.contractAddress, (l) => l.answers.size() > before),
      );
      setPaid(txId);
    } catch (err) {
      setFailure(failureOf(err));
    } finally {
      setStage(null);
    }
  };

  const mine = requests ?? [];
  const rows = mine.map((r) => ({ r, ...statusOf(r) }));
  const totals = new Map<
    string,
    { yes: number; no: number; waiting: number; people: Set<string> }
  >();
  for (const row of rows) {
    const tally = totals.get(row.r.study) ?? {
      yes: 0,
      no: 0,
      waiting: 0,
      people: new Set<string>(),
    };
    if (row.status === "yes") tally.yes++;
    else if (row.status === "no") tally.no++;
    else tally.waiting++;
    if (row.participant) tally.people.add(row.participant);
    totals.set(row.r.study, tally);
  }

  return (
    <>
      <h1 className="title">{t("parties.researcher")}</h1>
      <p className="lede">{t("researcher.lede")}</p>
      <WalletPanel networkId={settings.networkId} />
      {!connection && <p className="notice">{t("researcher.needWallet")}</p>}
      {readError && (
        <p className="status status--error" role="alert">
          {t("action.indexer", { detail: readError })}
        </p>
      )}

      {connection && (
        <>
          <section className="section" aria-labelledby="new-request-heading">
            <h2 id="new-request-heading" className="heading">
              {t("researcher.new.title")}
            </h2>
            <p className="hint">{t("researcher.new.hint")}</p>
            <div className="field">
              <label htmlFor="request-study">{t("researcher.new.study")}</label>
              <select id="request-study" value={study} onChange={(e) => setStudy(e.target.value)}>
                <option value="">—</option>
                {studies.map(([id, s]) => (
                  <option key={toHex(id)} value={toHex(id)}>
                    {studyNameOf(id)} (
                    {t("admin.studies.rule", { threshold: String(s.glucoseThreshold) })})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="bracketed"
              disabled={study === ""}
              onClick={() => void newRequest()}
            >
              {t("researcher.new.create")}
            </button>
            {latest && (
              <div className="card-box">
                <QrCode value={requestCodeOf(latest)} label={t("researcher.new.qrLabel")} />
                <div>
                  <p className="hint">{t("researcher.new.give")}</p>
                  <code className="block break" data-testid="request-code">
                    {requestCodeOf(latest)}
                  </code>
                  <button
                    type="button"
                    className="bracketed"
                    onClick={() => void navigator.clipboard?.writeText(requestCodeOf(latest))}
                  >
                    {t("researcher.new.copy")}
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="section" aria-labelledby="pay-heading">
            <h2 id="pay-heading" className="heading">
              {t("researcher.file.title")}
            </h2>
            <p className="hint">{t("researcher.file.hint")}</p>
            <label className="bracketed">
              {t("researcher.file.open")}
              <input
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                disabled={stage !== null}
                onChange={(e) => {
                  void payFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {fileProblem && (
              <p className="status status--error" role="alert">
                {fileProblem}
              </p>
            )}
            {stage && (
              <p className="status" role="status">
                {t(`stage.${stage}`)}
              </p>
            )}
            {failure && (
              <p className="status status--error" role="alert">
                {failureText(failure, settings.networkId)}
              </p>
            )}
            {paid && (
              <p className="status" role="status" data-testid="file-paid">
                {t("researcher.file.paid")} <code className="break">{paid}</code>
              </p>
            )}
          </section>

          <section className="section" aria-labelledby="answers-heading">
            <h2 id="answers-heading" className="heading">
              {t("researcher.answers.title")}
            </h2>
            <p className="hint">{t("researcher.answers.hint")}</p>
            <button type="button" className="bracketed" onClick={refresh}>
              {t("researcher.answers.refresh")}
            </button>
            {rows.length === 0 ? (
              <p className="muted">{t("researcher.answers.none")}</p>
            ) : (
              <div className="table-wrap">
                <table className="table" data-testid="researcher-answers">
                  <thead>
                    <tr>
                      <th scope="col">{t("researcher.answers.study")}</th>
                      <th scope="col">{t("researcher.answers.made")}</th>
                      <th scope="col">{t("researcher.answers.answer")}</th>
                      <th scope="col">{t("researcher.answers.participant")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ r, status, participant }) => (
                      <tr key={r.requestSecret}>
                        <td>{studyNameOf(fromHex(r.study))}</td>
                        <td>{r.at.slice(0, 16).replace("T", " ")}</td>
                        <td>{t(`researcher.status.${status}`)}</td>
                        <td>{participant ? <code>{participant.slice(0, 12)}…</code> : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {totals.size > 0 && (
              <ul data-testid="researcher-totals">
                {[...totals].map(([s, tally]) => (
                  <li key={s}>
                    {t("researcher.totals", {
                      study: studyNameOf(fromHex(s)),
                      yes: tally.yes,
                      no: tally.no,
                      waiting: tally.waiting,
                      people: tally.people.size,
                    })}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}

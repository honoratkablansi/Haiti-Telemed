import { parseProven, refuseToPay } from "@telesphoros/backend/hrdf/refuse";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useState, useSyncExternalStore } from "react";
import { type ActionFailure, failureOf, storedFailure } from "../action";
import { activityOf, timeOf } from "../activity";
import { payWithWallet } from "../chain/pay";
import { readUrlOf, waitForLedger } from "../chain/read";
import { useFailureText } from "../components/ActionStatus";
import { addHistory, newHistoryId, useHistory } from "../history";
import { useProdT } from "../i18n";
import { readProofFile } from "../proofFile";
import type { Settings } from "../settings";
import { shortAddress } from "../shell/WalletChip";
import { useLedger, useVaultEntry } from "../store";
import { studyNameOf } from "../studies";
import ActivityList from "../ui/ActivityList";
import DropZone from "../ui/DropZone";
import FieldRows from "../ui/FieldRows";
import PrimaryButton from "../ui/PrimaryButton";
import QrTile from "../ui/QrTile";
import StatusPill, { type StatusKind } from "../ui/StatusPill";
import Stepper, { type Step } from "../ui/Stepper";
import ValidationFooter from "../ui/ValidationFooter";
import { fromHex, toHex } from "../vault";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/** A request this researcher made, kept in its vault: only the hash of the secret is ever public. */
type Request = { readonly study: string; readonly requestSecret: string; readonly at: string };

type Status = "waiting" | "yes" | "no" | "other study";

const PILL: Record<Status, StatusKind> = {
  yes: "success",
  no: "neutral",
  waiting: "progress",
  "other study": "danger",
};

export const requestCodeOf = (r: Pick<Request, "study" | "requestSecret">) =>
  `tsr1.${r.study}.${r.requestSecret}`;

type PayStage = "paying" | "confirming";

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
  const history = useHistory("researcher");
  const [study, setStudy] = useState("");
  const [latest, setLatest] = useState<Request | null>(null);

  const [fileCheck, setFileCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [stage, setStage] = useState<PayStage | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  const [paid, setPaid] = useState<{ txId: string; ms: number } | null>(null);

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

  const payFile = async (file: File) => {
    setFileProblem(null);
    setFileCheck(null);
    setFailure(null);
    setPaid(null);
    setStage(null);
    if (!connection || !readUrl) return;
    const text = await file.text();
    const proof = readProofFile(text);
    if (!proof) return setFileProblem(t("researcher.file.notAFile"));
    if (proof.network !== settings.networkId || proof.contract !== settings.contractAddress) {
      return setFileProblem(t("researcher.file.otherContract"));
    }
    const tx = parseProven(proof.tx);
    const why = tx
      ? refuseToPay(tx, settings.contractAddress, ["proveEligibility"])
      : "not a transaction";
    if (why) return setFileProblem(t("researcher.file.notAnAnswer", { why }));
    setFileCheck({
      ok: true,
      text: t("researcher.file.valid", { kb: Math.max(1, Math.round(proof.tx.length / 2 / 1024)) }),
    });
    const before = ledger?.answers.size() ?? 0n;
    const at = new Date().toISOString();
    const t0 = performance.now();
    try {
      setStage("paying");
      setStartedAt(Date.now());
      const txId = await payWithWallet(connection, proof.tx);
      setStage("confirming");
      setStartedAt(Date.now());
      setLedger(
        await waitForLedger(readUrl, settings.contractAddress, (l) => l.answers.size() > before),
      );
      const ms = performance.now() - t0;
      setPaid({ txId, ms });
      await addHistory("researcher", {
        id: newHistoryId(),
        circuit: "payProofFile",
        subject: "",
        at,
        status: "landed",
        txId,
        prover: null,
        payer: "own",
        ms: { paying: ms },
        bytes: proof.tx.length / 2,
      });
    } catch (err) {
      const f = failureOf(err);
      setFailure(f);
      await addHistory("researcher", {
        id: newHistoryId(),
        circuit: "payProofFile",
        subject: "",
        at,
        status: "failed",
        txId: null,
        prover: null,
        payer: "own",
        ms: {},
        bytes: proof.tx.length / 2,
        failure: storedFailure(f),
      });
    } finally {
      setStage(null);
    }
  };

  const paySteps: Step[] | null =
    fileCheck || stage || paid || failure
      ? [
          {
            key: "checked",
            label: t("researcher.steps.checked"),
            state: fileCheck ? "done" : "todo",
          },
          {
            key: "paying",
            label: t("steps.paying"),
            detail: t("steps.by.own"),
            state:
              stage === "paying"
                ? "active"
                : failure && !paid
                  ? "failed"
                  : paid || stage === "confirming"
                    ? "done"
                    : "todo",
            ...(stage === "paying" && startedAt ? { startedAt } : {}),
          },
          {
            key: "confirming",
            label: t("steps.confirming"),
            detail: t("steps.by.block"),
            state: stage === "confirming" ? "active" : paid ? "done" : "todo",
            ...(stage === "confirming" && startedAt ? { startedAt } : {}),
          },
        ]
      : null;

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
      {readError && (
        <p className="status status--error" role="alert">
          {t("action.indexer", { detail: readError })}
        </p>
      )}

      {!connection ? (
        <>
          <WalletPanel networkId={settings.networkId} />
          <p className="notice">{t("researcher.needWallet")}</p>
        </>
      ) : (
        <div className="workspace">
          <div className="workspace__compose">
            <FieldRows
              label={t("wallet.title")}
              rows={[
                {
                  label: t("wallet.title"),
                  value: shortAddress(connection.addresses.unshielded),
                  mono: true,
                },
                { label: t("researcher.studies"), value: String(studies.length) },
              ]}
            />

            <section className="section compose" aria-labelledby="new-request-heading">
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
              {latest && (
                <QrTile
                  value={requestCodeOf(latest)}
                  label={t("researcher.new.qrLabel")}
                  caption={t("researcher.new.give")}
                  testId="request-qr"
                  textTestId="request-code"
                />
              )}
              <PrimaryButton disabled={study === ""} onPress={() => void newRequest()}>
                {t("researcher.new.create")}
              </PrimaryButton>
            </section>

            <section className="section compose" aria-labelledby="pay-heading">
              <h2 id="pay-heading" className="heading">
                {t("researcher.file.title")}
              </h2>
              <p className="hint">{t("researcher.file.hint")}</p>
              <DropZone
                label={t("researcher.file.open")}
                hint={t("researcher.file.drop")}
                accept="application/json,.json"
                disabled={stage !== null}
                onFile={(f) => void payFile(f)}
              />
              {fileProblem && (
                <p className="status status--error" role="alert">
                  {fileProblem}
                </p>
              )}
              {fileCheck && <ValidationFooter ok={fileCheck.ok} text={fileCheck.text} />}
            </section>
          </div>

          <div className="workspace__result">
            {paySteps && (
              <Stepper steps={paySteps} label={t("researcher.file.title")} announce={false} />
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
                {t("researcher.file.paid")} <code className="break">{paid.txId}</code>
              </p>
            )}

            <section className="activity" aria-labelledby="answers-heading">
              <header className="activity__header">
                <h2 id="answers-heading" className="activity__title">
                  {t("researcher.answers.title")}
                </h2>
                <button type="button" className="link-button" onClick={refresh}>
                  {t("researcher.answers.refresh")}
                </button>
              </header>
              <p className="hint">{t("researcher.answers.hint")}</p>
              {totals.size > 0 && (
                <ul className="totals" data-testid="researcher-totals">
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
              {rows.length === 0 ? (
                <p className="muted">{t("researcher.answers.none")}</p>
              ) : (
                <ul className="activity__list" data-testid="researcher-answers">
                  {[...rows].reverse().map(({ r, status, participant }) => (
                    <li key={r.requestSecret} className="activity__row" data-testid="answer-row">
                      <StatusPill kind={PILL[status]}>
                        {t(`researcher.status.${status}`)}
                      </StatusPill>
                      <span className="activity__label">{studyNameOf(fromHex(r.study))}</span>
                      <span className="activity__time mono">{timeOf(r.at)}</span>
                      <span className="activity__ms mono" title={participant ?? undefined}>
                        {participant ? `${participant.slice(0, 10)}…` : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <ActivityList
              title={t("activity.title")}
              empty={t("activity.none")}
              items={history.map((e) => activityOf(e, t))}
            />
          </div>
        </div>
      )}
    </>
  );
}

import { parseProven, refuseToPay } from "@telesphoros/backend/hrdf/refuse";
import { pureCircuits } from "@telesphoros/contract/managed/telesphoros/contract/index.js";
import { useState, useSyncExternalStore } from "react";
import { type ActionFailure, failureOf, storedFailure, useAction } from "../action";
import { stepsOf } from "../actionSteps";
import { activityOf, timeOf } from "../activity";
import { type AnswerStatus, answerStatus } from "../answers";
import { payWithWallet } from "../chain/pay";
import { readUrlOf, waitForLedger } from "../chain/read";
import ActionStatus, { useFailureText } from "../components/ActionStatus";
import { addHistory, newHistoryId, useHistory } from "../history";
import { useProdT } from "../i18n";
import { inspectorItems } from "../inspectorItems";
import { defaultProver } from "../ProverChoice";
import { readProofFile } from "../proofFile";
import type { Prover, Settings } from "../settings";
import { shortAddress } from "../shell/WalletChip";
import { useLedger, useVaultEntry } from "../store";
import { studyNameOf } from "../studies";
import ActivityList from "../ui/ActivityList";
import DropZone from "../ui/DropZone";
import FieldRows from "../ui/FieldRows";
import Inspector from "../ui/Inspector";
import PrimaryButton from "../ui/PrimaryButton";
import QrTile from "../ui/QrTile";
import Segmented from "../ui/Segmented";
import StatusPill, { type StatusKind } from "../ui/StatusPill";
import Stepper, { type Step } from "../ui/Stepper";
import ValidationFooter from "../ui/ValidationFooter";
import { fromHex, toHex } from "../vault";
import WalletPanel from "../WalletPanel";
import { currentConnection, subscribeConnection } from "../wallet";

/** A request this researcher made, kept in its vault: only the hash of the secret is ever public. */
type Request = { readonly study: string; readonly requestSecret: string; readonly at: string };

const PILL: Record<AnswerStatus, StatusKind> = {
  unopened: "danger",
  yes: "success",
  no: "neutral",
  waiting: "progress",
  "other study": "danger",
};

export const requestCodeOf = (r: Pick<Request, "study" | "requestSecret">) =>
  `tsr1.${r.study}.${r.requestSecret}`;

type PayStage = "paying" | "confirming";

/** The key a request is opened and answered under: only it is public. */
const keyOf = (r: Pick<Request, "study" | "requestSecret">) =>
  pureCircuits.requestKey(fromHex(r.requestSecret), fromHex(r.study));

/**
 * FIU's researcher: once HRDF approved their ID, opens requests on the ledger, reads the answers
 * through their wallet, and pays for patients' proof files. They never learn a patient's name, values, record or clinic.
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
  const [secret, setSecret] = useVaultEntry<Uint8Array>("researcher/secret");
  const [prover, setProver] = useState<Prover>(defaultProver(settings.provers));
  const action = useAction("researcher");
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
  const researcherId = secret ? pureCircuits.researcherId(secret) : null;
  const approved = !!(researcherId && ledger?.researchers.findPathForLeaf(researcherId));
  const ctx = () => (connection && readUrl ? { settings, connection, prover, readUrl } : null);

  /** Opens `r` on the ledger; its code is shown once it is there. */
  const open = async (r: Request) => {
    const c = ctx();
    if (!c || !secret) return;
    setLatest(null);
    const done = await action.run(
      {
        circuit: "openRequest",
        args: [keyOf(r)],
        privateState: { secretKey: secret, visit: null },
        landing: { kind: "request", key: toHex(keyOf(r)) },
        subject: studyNameOf(fromHex(r.study)),
        requestSecret: fromHex(r.requestSecret),
      },
      c,
    );
    if (done) {
      // The ledger the action waited for already shows the request open: no flicker of
      // "not opened" before the next read.
      if (done.ledger) setLedger(done.ledger);
      setLatest(r);
    }
  };

  const newRequest = async () => {
    if (!/^[0-9a-f]{64}$/.test(study)) return;
    const r: Request = {
      study,
      requestSecret: toHex(crypto.getRandomValues(new Uint8Array(32))),
      at: new Date().toISOString(),
    };
    // The previous code goes away first, then the request is kept before it is opened, so a
    // request whose payment fails can be opened again.
    setLatest(null);
    await setRequests([...(requests ?? []), r]);
    await open(r);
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

  const steps = stepsOf(action, { prover, payer: "own" }, t);
  const mine = requests ?? [];
  const rows = mine.map((r) => ({ r, ...answerStatus(ledger, r) }));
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
    else if (row.status === "waiting") tally.waiting++;
    // An answer for another study isn't counted: it says nothing about this one.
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
            {secret === null ? (
              <section className="section" aria-labelledby="identity-heading">
                <h2 id="identity-heading" className="heading">
                  {t("researcher.setup.title")}
                </h2>
                <p className="hint">{t("researcher.setup.hint")}</p>
                <button
                  type="button"
                  className="bracketed"
                  onClick={() => void setSecret(crypto.getRandomValues(new Uint8Array(32)))}
                >
                  {t("researcher.setup.create")}
                </button>
              </section>
            ) : (
              <FieldRows
                label={t("wallet.title")}
                rows={[
                  {
                    label: t("wallet.title"),
                    value: shortAddress(connection.addresses.unshielded),
                    mono: true,
                  },
                  {
                    label: t("researcher.status"),
                    value:
                      ledger === null ? (
                        "…"
                      ) : approved ? (
                        <span data-testid="researcher-approved">
                          <StatusPill kind="success">{t("researcher.pill.approved")}</StatusPill>
                        </span>
                      ) : (
                        <span data-testid="researcher-not-approved">
                          <StatusPill kind="neutral">{t("researcher.pill.notApproved")}</StatusPill>
                        </span>
                      ),
                  },
                  { label: t("researcher.studies"), value: String(studies.length) },
                ]}
              />
            )}

            {researcherId && !approved && (
              <section className="section" aria-labelledby="researcher-id-heading">
                <h2 id="researcher-id-heading" className="heading">
                  {t("admin.researcher.id")}
                </h2>
                <QrTile
                  value={toHex(researcherId)}
                  label={t("researcher.qrLabel")}
                  caption={t("researcher.giveId")}
                  textTestId="researcher-id"
                />
                <button type="button" className="bracketed" onClick={refresh}>
                  {t("researcher.checkAgain")}
                </button>
              </section>
            )}

            {approved && (
              <section className="section compose" aria-labelledby="new-request-heading">
                <h2 id="new-request-heading" className="heading">
                  {t("researcher.new.title")}
                </h2>
                <p className="hint">{t("researcher.new.hint")}</p>
                <div className="field">
                  <label htmlFor="request-study">{t("researcher.new.study")}</label>
                  <select
                    id="request-study"
                    value={study}
                    onChange={(e) => setStudy(e.target.value)}
                  >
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
                <Segmented
                  name="researcher-prover"
                  label={t("prover.legend")}
                  value={prover}
                  onChange={setProver}
                  options={settings.provers.map((p) => ({
                    value: p,
                    label: t(`prover.${p}`),
                    hint: t(`prover.${p}.hint`),
                  }))}
                />
                <PrimaryButton
                  disabled={study === "" || action.busy}
                  onPress={() => void newRequest()}
                >
                  {t("researcher.new.create")}
                </PrimaryButton>
              </section>
            )}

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
            {steps && <Stepper steps={steps} label={t("steps.label")} announce={false} />}
            <ActionStatus {...action} network={settings.networkId} />
            {action.result && (
              <Inspector
                publicItems={inspectorItems(action.result.disclosure.public, t)}
                privateItems={inspectorItems(action.result.disclosure.private, t)}
                transaction={{
                  id: action.result.txId,
                  bytes: action.result.bytes,
                  hex: action.result.provenHex,
                }}
              />
            )}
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
              {rows.some((row) => row.status === "unopened") && (
                <p className="notice" role="note">
                  {t("researcher.unopened")}
                </p>
              )}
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
                      {status === "unopened" ? (
                        <button
                          type="button"
                          className="link-button"
                          disabled={action.busy || !approved}
                          onClick={() => void open(r)}
                        >
                          {t("researcher.openAgain")}
                        </button>
                      ) : (
                        <span className="activity__ms mono" title={participant ?? undefined}>
                          {participant ? `${participant.slice(0, 10)}…` : "—"}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <ActivityList
              title={t("activity.title")}
              empty={t("activity.none")}
              items={history.map((e) =>
                activityOf(e, t, (entry) => {
                  const c = ctx();
                  if (c) void action.retry(entry, c).then(refresh);
                }),
              )}
            />
          </div>
        </div>
      )}
    </>
  );
}

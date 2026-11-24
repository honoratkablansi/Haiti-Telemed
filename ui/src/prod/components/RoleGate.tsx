import { type FormEvent, type ReactNode, useState } from "react";
import { useProdT } from "../i18n";
import { downloadText } from "../proofFile";
import {
  connectRole,
  createRole,
  destroyRole,
  lockRole,
  restoreRole,
  unlockedVault,
  unlockRole,
  useRoleState,
} from "../store";
import { Icon } from "../ui/Icon";
import { exportBackup, MIN_PASSPHRASE, type Role, readBackup, VaultError } from "../vault";

/** A passphrase field: hidden as typed, never filled by the browser's password manager. */
function Passphrase({
  id,
  label,
  value,
  onChange,
  invalid,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="password"
        autoComplete="new-password"
        spellCheck={false}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** The text for a vault error, or the error's message. */
function useProblemText() {
  const { t } = useProdT();
  return (err: unknown) =>
    err instanceof VaultError
      ? t(`vault.problem.${err.problem}`, { detail: err.detail })
      : String(err instanceof Error ? err.message : err);
}

/** Creates the role's vault, or restores it from a backup. */
function CreateVault({ role }: { role: Role }) {
  const { t } = useProdT();
  const problemText = useProblemText();
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [backupPass, setBackupPass] = useState("");
  const name = t(`gate.role.${role}`);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (pass.length < MIN_PASSPHRASE) {
      return setProblem(t("vault.problem.weak", { detail: MIN_PASSPHRASE }));
    }
    if (pass !== again) return setProblem(t("gate.mismatch"));
    setBusy(true);
    setProblem(null);
    try {
      await connectRole(role, () => createRole(role, pass));
    } catch (err) {
      setProblem(problemText(err));
      setBusy(false);
    }
  };

  const restore = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const backup = readBackup(await file.text(), role);
    if (!backup) return setProblem(t("vault.problem.backup"));
    setBusy(true);
    setProblem(null);
    try {
      await connectRole(role, () => restoreRole(backup, backupPass));
    } catch (err) {
      setProblem(problemText(err));
      setBusy(false);
    }
  };

  return (
    <>
      <section className="section" aria-labelledby="gate-create-heading">
        <h2 id="gate-create-heading" className="heading">
          {t("gate.create.title")}
        </h2>
        <p className="hint">{t("gate.create.hint", { role: name })}</p>
        <form onSubmit={(e) => void create(e)} noValidate>
          <Passphrase id="gate-pass" label={t("gate.passphrase")} value={pass} onChange={setPass} />
          <Passphrase
            id="gate-again"
            label={t("gate.again")}
            value={again}
            onChange={setAgain}
            invalid={again !== "" && again !== pass}
          />
          <button type="submit" className="bracketed" disabled={busy}>
            {t("gate.create")}
          </button>
        </form>
      </section>
      <section className="section" aria-labelledby="gate-restore-heading">
        <h2 id="gate-restore-heading" className="heading-sm">
          {t("gate.restore.title")}
        </h2>
        <p className="hint">{t("gate.restore.hint", { role: name })}</p>
        <form onSubmit={(e) => void restore(e)} noValidate>
          <div className="field">
            <label htmlFor="gate-file">{t("gate.restore.file")}</label>
            <input
              id="gate-file"
              type="file"
              accept="application/json,.json"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <Passphrase
            id="gate-backup-pass"
            label={t("gate.backupPassphrase")}
            value={backupPass}
            onChange={setBackupPass}
          />
          <button type="submit" className="bracketed" disabled={busy || !file}>
            {t("gate.restore")}
          </button>
        </form>
      </section>
      {busy && (
        <p className="status" role="status">
          {t("gate.working")}
        </p>
      )}
      {problem && (
        <p className="status status--error" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}

/** Unlocks the role's vault, or deletes it when its passphrase is forgotten. */
function UnlockVault({ role }: { role: Role }) {
  const { t } = useProdT();
  const problemText = useProblemText();
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = t(`gate.role.${role}`);

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await connectRole(role, () => unlockRole(role, pass));
    } catch (err) {
      setProblem(problemText(err));
      setBusy(false);
    }
  };

  return (
    <>
      <section className="section" aria-labelledby="gate-unlock-heading">
        <h2 id="gate-unlock-heading" className="heading">
          {t("gate.unlock.title")}
        </h2>
        <p className="hint">{t("gate.unlock.hint", { role: name })}</p>
        <form onSubmit={(e) => void unlock(e)} noValidate>
          <Passphrase id="gate-pass" label={t("gate.passphrase")} value={pass} onChange={setPass} />
          <button type="submit" className="bracketed" disabled={busy}>
            {t("gate.unlock")}
          </button>
        </form>
        {busy && (
          <p className="status" role="status">
            {t("gate.working")}
          </p>
        )}
        {problem && (
          <p className="status status--error" role="alert">
            {problem}
          </p>
        )}
      </section>
      <details className="section">
        <summary>{t("gate.forget.title")}</summary>
        <p className="hint">{t("gate.forget.hint")}</p>
        <button type="button" className="link-button" onClick={() => void destroyRole(role)}>
          {t("gate.forget.delete")}
        </button>
      </details>
    </>
  );
}

/**
 * In the status bar, once unlocked: the vault's state, a way to lock it, and to download a backup.
 * Nothing while the role's vault is locked.
 */
export function VaultBar({ role }: { role: Role }) {
  const { t } = useProdT();
  const problemText = useProblemText();
  const state = useRoleState(role);
  const [open, setOpen] = useState(false);
  const [pass, setPass] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  if (state !== "open") return null;

  const backup = async (e: FormEvent) => {
    e.preventDefault();
    const v = unlockedVault(role);
    if (!v) return;
    try {
      const file = await exportBackup(v, pass);
      downloadText(
        `${JSON.stringify(file, null, 2)}\n`,
        `telesphoros-${role}-backup-${new Date().toISOString().slice(0, 10)}.json`,
      );
      setPass("");
      setNote({ ok: true, text: t("gate.backup.done") });
    } catch (err) {
      setNote({ ok: false, text: problemText(err) });
    }
  };

  return (
    <span className="vault-bar" data-testid="vault-open">
      <Icon name="key-round" />
      <span aria-hidden="true">{t("shell.vault")}</span>
      <span className="visually-hidden">{t("gate.open", { role: t(`gate.role.${role}`) })}</span>
      <button
        type="button"
        className="link-button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {t("gate.backup.title")}
      </button>
      <button type="button" className="link-button" onClick={() => lockRole(role)}>
        {t("gate.lock")}
      </button>
      {open && (
        <form className="vault-bar__backup popover" onSubmit={(e) => void backup(e)} noValidate>
          <p className="hint">{t("gate.backup.hint")}</p>
          <Passphrase
            id="backup-pass"
            label={t("gate.passphrase")}
            value={pass}
            onChange={setPass}
          />
          <button type="submit" className="bracketed">
            {t("gate.backup")}
          </button>
          {note && (
            <p
              className={note.ok ? "status" : "status status--error"}
              role={note.ok ? "status" : "alert"}
            >
              {note.text}
            </p>
          )}
        </form>
      )}
    </span>
  );
}

/**
 * The role's page, behind its vault: the page shows only once the role's vault is unlocked, so
 * nothing the role keeps is read before its passphrase is given.
 */
export default function RoleGate({
  role,
  title,
  children,
}: {
  role: Role;
  title: string;
  children: ReactNode;
}) {
  const { t } = useProdT();
  const state = useRoleState(role);
  // Unlocked, the vault's state and its controls are in the status bar (VaultBar).
  if (state === "open") return <>{children}</>;
  return (
    <div className="gate">
      <h1 className="title">{title}</h1>
      {state === "loading" && <p className="muted">{t("vault.opening")}</p>}
      {state === "unavailable" && (
        <p className="status status--error" role="alert">
          {t("vault.problem.unavailable", { detail: "" })}
        </p>
      )}
      {state === "none" && <CreateVault role={role} />}
      {state === "locked" && <UnlockVault role={role} />}
    </div>
  );
}

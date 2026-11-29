"use client";

// Settings / privacy / data management (T048) — FR-005/040/046/047: consent
// toggles with field disclosure, export, separately-labelled confirmed
// deletions, sign-out isolation. Cloud account features degrade honestly when
// no Firebase environment is configured (EC-11 family).
//
// Slice 10 redesign: one shared visual language (Card / StateView / Disclosure /
// LinkButton), icon-led sections, plain language, and explicit busy + error
// handling on every action that touches user data.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useServices } from "@/ui/AppProviders";
import {
  deleteLocalHistory,
  exportLocalHistory,
  revocationNotice,
  setCloudConsent,
} from "@/application/dataManagement";
import { downloadExport } from "@/adapters/storage/exporter";
import { NotificationOptIn } from "@/ui/components/NotificationOptIn";
import { Button } from "@/ui/components/ui/Button";
import { Card } from "@/ui/components/ui/Card";
import { Disclosure } from "@/ui/components/ui/Disclosure";
import { LinkButton } from "@/ui/components/ui/LinkButton";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { StateView } from "@/ui/components/ui/StateView";
import { Toggle } from "@/ui/components/ui/Toggle";
import { firebaseAuth, type AuthPort } from "@/adapters/cloud/auth";
import { tryFirebaseReportRepository } from "@/adapters/cloud/reports";
import { firebaseProfile } from "@/adapters/cloud/profile";
import { deleteAccountRecords } from "@/application/accountLifecycle";
import {
  Bell,
  ChartNoAxesCombined,
  CircleAlert,
  CircleCheck,
  Clock3,
  Cloud,
  CloudOff,
  Download,
  Home,
  Info,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  UserPlus,
} from "lucide-react";

type ConsentKey = "cloudFallbackConsent" | "cloudAnalysisConsent";
type BusyAction =
  | "consent-fallback"
  | "consent-analysis"
  | "export"
  | "local-delete"
  | "cloud-delete"
  | "account-delete"
  | "sign-in"
  | "sign-up"
  | "sign-out"
  | null;

const CONSENT_LABELS: Record<ConsentKey, string> = {
  cloudFallbackConsent: "Cloud suggestions",
  cloudAnalysisConsent: "Cloud routine review",
};

function friendlyError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message.replace(/^Firebase:\s*/, "");
  return fallback;
}

function changeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Time unknown";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function SectionHeading({ id, icon, children }: { id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-strong"
      >
        {icon}
      </span>
      <h2 id={id} className="text-lg font-bold">
        {children}
      </h2>
    </div>
  );
}

function Feedback({
  message,
  tone,
  action,
}: {
  message: string;
  tone: "success" | "warn" | "danger";
  action?: ReactNode;
}) {
  const icon =
    tone === "danger" ? <CircleAlert size={24} /> : tone === "warn" ? <Info size={24} /> : <CircleCheck size={24} />;
  return (
    <div className="mt-5" role={tone === "danger" ? "alert" : "status"} aria-live="polite">
      <StateView icon={icon} title={message} tone={tone} action={action} />
    </div>
  );
}

export function SettingsScreen() {
  const { repos, clock } = useServices();
  const [config, setConfig] = useState<Awaited<ReturnType<typeof repos.config.load>>>(null);
  const [configAttempt, setConfigAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryableError, setRetryableError] = useState(false);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [confirmLocalDelete, setConfirmLocalDelete] = useState(false);
  const [confirmCloudDelete, setConfirmCloudDelete] = useState(false);
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);
  const [authUi, setAuthUi] = useState<
    | { kind: "unavailable"; message: string }
    | { kind: "signedOut" }
    | { kind: "signedIn"; email: string | null }
  >({ kind: "signedOut" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const authRef = useRef<AuthPort | null>(null);

  function fail(message: string | null, retryable = false) {
    setError(message);
    setRetryableError(message !== null && retryable);
  }

  useEffect(() => {
    let cancelled = false;
    repos.config
      .load()
      .then((c) => {
        if (!cancelled) setConfig(c);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          fail(friendlyError(err, "Could not load your settings."), true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [repos, configAttempt]);

  // Account features degrade honestly when Firebase is unconfigured (EC-11).
  useEffect(() => {
    try {
      const auth = firebaseAuth();
      authRef.current = auth;
      const unsubscribe = auth.onChange((u) => {
        setAuthUi(u ? { kind: "signedIn", email: u.email } : { kind: "signedOut" });
      });
      return unsubscribe;
    } catch (err) {
      setAuthUi({
        kind: "unavailable",
        message: err instanceof Error ? err.message : "Accounts are not available here.",
      });
    }
  }, []);

  async function handleAuth(signUp: boolean) {
    const auth = authRef.current;
    if (!auth || !email || !password || busy) return;
    fail(null);
    setNotice(null);
    setBusy(signUp ? "sign-up" : "sign-in");
    try {
      if (signUp) await auth.signUp(email, password);
      else await auth.signIn(email, password);
      setEmail("");
      setPassword("");
      setNotice(signUp ? "Parent account created." : "Signed in.");
    } catch (err) {
      fail(friendlyError(err, "Could not sign in. Check your details and try again."));
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    if (!authRef.current || busy) return;
    fail(null);
    setNotice(null);
    setBusy("sign-out");
    try {
      await authRef.current.signOut();
      setNotice("Signed out on this browser. The next sign-in sees only its own data.");
    } catch (err) {
      fail(friendlyError(err, "Could not sign out. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  // Confirmed cloud-report deletion (a separate store from local history).
  async function deleteCloudReports() {
    if (busy) return;
    const repo = tryFirebaseReportRepository();
    if (!repo?.available()) {
      setNotice(null);
      fail("Cloud reports need a parent account first.");
      setConfirmCloudDelete(false);
      return;
    }
    fail(null);
    setNotice(null);
    setBusy("cloud-delete");
    try {
      await repo.deleteAll();
      setNotice("Cloud reports deleted. Your local history was not touched.");
      setConfirmCloudDelete(false);
    } catch (err) {
      // Keep the confirmation open — the user can retry; nothing is lost.
      fail(friendlyError(err, "Could not delete cloud reports. Nothing was changed."));
    } finally {
      setBusy(null);
    }
  }

  async function toggleConsent(which: ConsentKey, value: boolean) {
    if (busy) return;
    fail(null);
    setNotice(null);
    // Respond immediately; persistence follows. Never leave a half-flip.
    setConfig((prev) => (prev ? { ...prev, [which]: value } : prev));
    if (!value) setNotice(revocationNotice());
    setBusy(which === "cloudFallbackConsent" ? "consent-fallback" : "consent-analysis");
    try {
      await setCloudConsent({ repos, clock }, { which, value });
      setConfig(await repos.config.load()); // authoritative (stub created on fresh profiles)
    } catch (err) {
      setConfig((prev) => (prev ? { ...prev, [which]: !value } : prev));
      setNotice(null);
      fail(friendlyError(err, "Could not save this change. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  async function doExport() {
    if (busy) return;
    fail(null);
    setNotice(null);
    setBusy("export");
    try {
      const file = await exportLocalHistory({ repos, clock });
      downloadExport(file);
      setNotice("Export downloaded. Your history is safe in that file.");
    } catch (err) {
      fail(friendlyError(err, "Could not prepare the export. Nothing was deleted."));
    } finally {
      setBusy(null);
    }
  }

  async function doLocalDelete() {
    if (busy) return;
    fail(null);
    setNotice(null);
    setBusy("local-delete");
    try {
      await deleteLocalHistory({ repos, clock }, true);
      setConfig(null);
      setNotice("Local transition history deleted. Cloud reports are separate and were not touched.");
      setConfirmLocalDelete(false);
    } catch (err) {
      // Leave the confirmation in place so a failed delete can be retried.
      fail(friendlyError(err, "Could not delete local history. Nothing was changed."));
    } finally {
      setBusy(null);
    }
  }

  async function doAccountDelete() {
    if (busy) return;
    fail(null);
    setNotice(null);
    setBusy("account-delete");
    try {
      await deleteAccountRecords({ profilePort: firebaseProfile() }, { confirmed: true });
      await authRef.current?.signOut();
      setNotice(
        "Account and cloud records deleted. History on this device was kept — use Delete local history to remove it separately.",
      );
      setConfirmAccountDelete(false);
    } catch (err) {
      fail(friendlyError(err, "Could not delete the account. Nothing was changed."));
    } finally {
      setBusy(null);
    }
  }

  const feedback = error
    ? { message: error, tone: "danger" as const }
    : notice
      ? {
          message: notice,
          tone: (notice.startsWith("Consent revoked") ? "warn" : "success") as "warn" | "success",
        }
      : null;
  const feedbackAction =
    error && retryableError ? (
      <Button
        variant="secondary"
        onClick={() => {
          fail(null);
          setConfigAttempt((n) => n + 1);
        }}
        disabled={busy !== null}
      >
        Retry
      </Button>
    ) : undefined;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6" aria-busy={busy !== null}>
      <PageHeader>Settings &amp; privacy</PageHeader>
      <p className="mt-1 text-sm text-muted">A few simple choices. Everything stays on this device unless you say otherwise.</p>

      {feedback && <Feedback message={feedback.message} tone={feedback.tone} action={feedbackAction} />}

      <Card className="mt-5" aria-labelledby="consents">
        <SectionHeading id="consents" icon={<Cloud size={20} />}>
          Cloud choices
        </SectionHeading>
        <p className="mt-2 text-sm text-muted">Both are off until you turn them on. Change or stop either one any time.</p>

        <div className="mt-3 rounded-2xl border border-line bg-surface-soft/60 p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/50">
          <label className="flex cursor-pointer items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-white shadow-sm"
            >
              <Cloud size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Cloud fallback for transition suggestions</span>
              <span className="block text-sm text-muted">
                Try this device first. Use the cloud only if it can&apos;t answer. You always see where a suggestion came
                from.
              </span>
            </span>
            <Toggle
              checked={config?.cloudFallbackConsent ?? false}
              disabled={busy !== null}
              onChange={(e) => toggleConsent("cloudFallbackConsent", e.target.checked)}
            />
          </label>
          <Disclosure title="What gets sent?" className="mt-3">
            Only the transition basics: age group (optional), the activity, how hard the switch usually is, whether
            progress is saved, minutes left, approved next activities, and tone. Turning this off affects future
            requests only — a request already sent can&apos;t be pulled back.
          </Disclosure>
        </div>

        <div className="mt-3 rounded-2xl border border-line bg-surface-soft/60 p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/50">
          <label className="flex cursor-pointer items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-white shadow-sm"
            >
              <ChartNoAxesCombined size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Cloud routine review</span>
              <span className="block text-sm text-muted">
                You choose when to run it. It looks for patterns over time, never at individual transitions.
              </span>
            </span>
            <Toggle
              checked={config?.cloudAnalysisConsent ?? false}
              disabled={busy !== null}
              onChange={(e) => toggleConsent("cloudAnalysisConsent", e.target.checked)}
            />
          </label>
          <Disclosure title="What gets sent?" className="mt-3">
            Only counts and averages from your own transitions — never the individual records, names, or notes.
            Turning this off affects future requests only.
          </Disclosure>
        </div>
      </Card>

      <Card className="mt-5" aria-labelledby="data">
        <SectionHeading id="data" icon={<Download size={20} />}>
          Your data
        </SectionHeading>
        <p className="mt-2 text-sm text-muted">
          Transition history stays in this browser. Export it before clearing browser data. Cloud reports are kept
          separately.
        </p>
        <div className="btn-row mt-3">
          <Button variant="secondary" onClick={doExport} disabled={busy !== null} aria-busy={busy === "export"}>
            <Download size={16} aria-hidden="true" />
            Export local history (JSON)
          </Button>
          {!confirmLocalDelete ? (
            <Button variant="danger" onClick={() => setConfirmLocalDelete(true)} disabled={busy !== null}>
              <Trash2 size={16} aria-hidden="true" />
              Delete local history
            </Button>
          ) : (
            <>
              <Button
                variant="danger"
                onClick={doLocalDelete}
                disabled={busy !== null}
                aria-busy={busy === "local-delete"}
              >
                <Trash2 size={16} aria-hidden="true" />
                Confirm: delete all local history
              </Button>
              <Button variant="secondary" onClick={() => setConfirmLocalDelete(false)} disabled={busy !== null}>
                Cancel
              </Button>
            </>
          )}
        </div>
      </Card>

      <Card className="mt-5" aria-labelledby="reminders">
        <SectionHeading id="reminders" icon={<Bell size={20} />}>
          Reminders
        </SectionHeading>
        <NotificationOptIn />
      </Card>

      <Card className="mt-5" aria-labelledby="account">
        <SectionHeading id="account" icon={<ShieldCheck size={20} />}>
          Parent account
        </SectionHeading>
        <p className="mt-2 text-sm text-muted">Only needed to save reports online. Children never need an account.</p>

        {authUi.kind === "unavailable" && (
          <StateView
            className="mt-3"
            icon={<CloudOff size={24} />}
            title="Cloud reports aren't available here"
            description="Accounts aren't set up on this device yet. Sessions, history, export, and ready-made wording all work without one."
          />
        )}

        {authUi.kind === "signedOut" && (
          <div className="mt-3">
            <label htmlFor="auth-email" className="block text-sm font-semibold">
              Parent email
            </label>
            <input
              id="auth-email"
              type="email"
              className="field mt-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={busy !== null}
            />
            <label htmlFor="auth-password" className="mt-3 block text-sm font-semibold">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="field mt-1"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={busy !== null}
            />
            <div className="btn-row mt-3">
              <Button onClick={() => handleAuth(false)} disabled={busy !== null} aria-busy={busy === "sign-in"}>
                <LogIn size={16} aria-hidden="true" />
                Sign in
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleAuth(true)}
                disabled={busy !== null}
                aria-busy={busy === "sign-up"}
              >
                <UserPlus size={16} aria-hidden="true" />
                Create parent account
              </Button>
            </div>
          </div>
        )}

        {authUi.kind === "signedIn" && (
          <div className="mt-3">
            <p className="flex items-center gap-2 font-semibold" role="status">
              <CircleCheck size={18} aria-hidden="true" className="text-primary-strong" />
              Signed in as {authUi.email ?? "parent"}
            </p>
            {!confirmCloudDelete ? (
              <Button
                variant="danger"
                className="mt-3"
                onClick={() => setConfirmCloudDelete(true)}
                disabled={busy !== null}
              >
                <Trash2 size={16} aria-hidden="true" />
                Delete cloud reports
              </Button>
            ) : (
              <div className="btn-row mt-3">
                <Button
                  variant="danger"
                  onClick={deleteCloudReports}
                  disabled={busy !== null}
                  aria-busy={busy === "cloud-delete"}
                >
                  <Trash2 size={16} aria-hidden="true" />
                  Confirm: delete all cloud reports
                </Button>
                <Button variant="secondary" onClick={() => setConfirmCloudDelete(false)} disabled={busy !== null}>
                  Cancel
                </Button>
              </div>
            )}
            {!confirmAccountDelete ? (
              <Button
                variant="danger"
                className="mt-3"
                onClick={() => setConfirmAccountDelete(true)}
                disabled={busy !== null}
              >
                <TriangleAlert size={16} aria-hidden="true" />
                Delete account &amp; cloud records
              </Button>
            ) : (
              <div className="btn-row mt-3">
                <Button
                  variant="danger"
                  onClick={doAccountDelete}
                  disabled={busy !== null}
                  aria-busy={busy === "account-delete"}
                >
                  <TriangleAlert size={16} aria-hidden="true" />
                  Confirm: permanently delete account &amp; cloud records
                </Button>
                <Button variant="secondary" onClick={() => setConfirmAccountDelete(false)} disabled={busy !== null}>
                  Cancel
                </Button>
              </div>
            )}
            <Button
              variant="secondary"
              className="mt-3"
              onClick={handleSignOut}
              disabled={busy !== null}
              aria-busy={busy === "sign-out"}
            >
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </Button>
            <p className="mt-2 text-sm text-muted">
              Signing out keeps accounts separate on this browser. Deleting the account removes cloud records; history
              on this device is a separate thing you delete above.
            </p>
          </div>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="consent-history">
        <SectionHeading id="consent-history" icon={<Clock3 size={20} />}>
          Recent changes
        </SectionHeading>
        {(config?.consentHistory?.length ?? 0) === 0 ? (
          <StateView
            className="mt-3"
            icon={<Clock3 size={24} />}
            title="No changes yet"
            description="Cloud choices you make will show up here."
          />
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {config?.consentHistory
              ?.slice()
              .reverse()
              .map((c, i) => (
                <li key={`${c.changedAt}-${i}`} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <Clock3 size={14} aria-hidden="true" className="shrink-0" />
                  <span className="tabular-nums font-semibold text-fg">{changeTime(c.changedAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {CONSENT_LABELS[c.which]} {c.from ? "on" : "off"} → {c.to ? "on" : "off"}
                  </span>
                </li>
              ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted">
          Turning a setting off affects future requests. A request already sent can&apos;t be pulled back.
        </p>
      </Card>

      <nav aria-label="Back" className="mt-6 flex justify-center">
        <LinkButton href="/">
          <Home size={16} aria-hidden="true" />
          Home
        </LinkButton>
      </nav>
    </main>
  );
}

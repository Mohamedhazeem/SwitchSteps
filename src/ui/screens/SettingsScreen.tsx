"use client";

// Settings / privacy / data management (T048) — FR-005/040/046/047: consent
// toggles with field disclosure, export, separately-labelled confirmed
// deletions, sign-out isolation. Cloud account features degrade honestly when
// no Firebase environment is configured (EC-11 family).

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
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
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { Toggle } from "@/ui/components/ui/Toggle";
import { firebaseAuth, type AuthPort } from "@/adapters/cloud/auth";
import { tryFirebaseReportRepository } from "@/adapters/cloud/reports";
import { firebaseProfile } from "@/adapters/cloud/profile";
import { deleteAccountRecords } from "@/application/accountLifecycle";

export function SettingsScreen() {
  const { repos, clock } = useServices();
  const [config, setConfig] = useState<Awaited<ReturnType<typeof repos.config.load>>>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmLocalDelete, setConfirmLocalDelete] = useState(false);
  const [confirmCloudDelete, setConfirmCloudDelete] = useState(false);
  const [authUi, setAuthUi] = useState<
    | { kind: "unavailable"; message: string }
    | { kind: "signedOut" }
    | { kind: "signedIn"; email: string | null }
  >({ kind: "signedOut" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const authRef = useRef<AuthPort | null>(null);
  const [confirmAccountDelete, setConfirmAccountDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    repos.config
      .load()
      .then((c) => {
        if (!cancelled) setConfig(c);
      })
      .catch((err: unknown) => {
        if (!cancelled) setNotice(err instanceof Error ? `Could not load settings: ${err.message}` : "Could not load settings.");
      });
    return () => {
      cancelled = true;
    };
  }, [repos]);

  // T066: account features degrade honestly when Firebase is unconfigured (EC-11).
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
        message: err instanceof Error ? err.message : "Account features need a Firebase environment.",
      });
    }
  }, []);

  async function handleAuth(signUp: boolean) {
    const auth = authRef.current;
    if (!auth || !email || !password) return;
    setAuthError(null);
    try {
      if (signUp) await auth.signUp(email, password);
      else await auth.signIn(email, password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message.replace("Firebase: ", "") : "Sign-in failed.");
    }
  }

  async function handleSignOut() {
    await authRef.current?.signOut();
    setNotice("Signed out on this browser. The next sign-in sees only its own data (data-isolation boundary).");
  }

  // T067: confirmed cloud-report deletion (separate store from local history).
  async function deleteCloudReports() {
    const repo = tryFirebaseReportRepository();
    if (!repo?.available()) {
      setNotice("Cloud reports require signing in first.");
      setConfirmCloudDelete(false);
      return;
    }
    try {
      await repo.deleteAll();
      setNotice("Cloud-persisted reports deleted. Local history is a separate store and was not touched.");
    } catch (err) {
      setNotice(`Cloud report deletion failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    setConfirmCloudDelete(false);
  }

  async function toggleConsent(which: "cloudFallbackConsent" | "cloudAnalysisConsent", value: boolean) {
    // Optimistic flip so the control responds immediately; persistence follows.
    setConfig((prev) => (prev ? { ...prev, [which]: value } : prev));
    if (!value) setNotice(revocationNotice());
    try {
      await setCloudConsent({ repos, clock }, { which, value });
      setConfig(await repos.config.load()); // authoritative (stub created on fresh profiles)
    } catch (err) {
      setConfig((prev) => (prev ? { ...prev, [which]: !value } : prev)); // revert on failure
      setNotice(`Could not save consent: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function doExport() {
    const file = await exportLocalHistory({ repos, clock });
    downloadExport(file);
    setNotice("Export downloaded (versioned JSON).");
  }

  async function doLocalDelete() {
    await deleteLocalHistory({ repos, clock }, true);
    setConfig(null);
    setNotice("Local transition history deleted. Cloud-persisted reports are a separate store and action.");
    setConfirmLocalDelete(false);
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
      <PageHeader>Settings &amp; privacy</PageHeader>

      <Card className="mt-5" aria-labelledby="consents">
        <h2 id="consents" className="text-lg font-bold">
          Cloud consent
        </h2>
        <p className="mt-1 text-sm text-muted">Optional — both are off by default.</p>

        <div className="mt-4 rounded-2xl border border-line bg-surface-soft/60 p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/50">
          <label className="flex cursor-pointer items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-lg text-white shadow-sm"
            >
              ☁️
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Cloud fallback for transition suggestions</span>
              <span className="block text-sm text-muted">
                Prefer this device; cloud only if the local AI can&apos;t answer. You always see the source.
              </span>
            </span>
            <Toggle
              checked={config?.cloudFallbackConsent ?? false}
              onChange={(e) => toggleConsent("cloudFallbackConsent", e.target.checked)}
            />
          </label>
          <details className="group mt-2 pl-14 text-sm text-muted">
            <summary className="flex cursor-pointer select-none list-none items-center gap-1 font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
              What gets sent?
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="size-4 transition-transform duration-200 group-open:rotate-180"
              >
                <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <p className="mt-1 leading-relaxed">
              Only the transition context: age band (optional), activity category/label, difficulty, save state, minutes
              remaining, approved alternative IDs/labels, and tone. Revoking applies to future requests; an in-flight
              request cannot be retracted.
            </p>
          </details>
        </div>

        <div className="mt-3 rounded-2xl border border-line bg-surface-soft/60 p-4 transition-colors duration-200 has-checked:border-primary has-checked:bg-primary-soft/50">
          <label className="flex cursor-pointer items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary to-primary-strong text-lg text-white shadow-sm"
            >
              📊
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Cloud routine review (parent-triggered)</span>
              <span className="block text-sm text-muted">Sends only counts and summaries — never raw history.</span>
            </span>
            <Toggle
              checked={config?.cloudAnalysisConsent ?? false}
              onChange={(e) => toggleConsent("cloudAnalysisConsent", e.target.checked)}
            />
          </label>
          <details className="group mt-2 pl-14 text-sm text-muted">
            <summary className="flex cursor-pointer select-none list-none items-center gap-1 font-semibold text-primary-strong [&::-webkit-details-marker]:hidden">
              What gets sent?
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="size-4 transition-transform duration-200 group-open:rotate-180"
              >
                <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <p className="mt-1 leading-relaxed">
              Only aggregate counts, category summaries, the window, and sample size for the window you choose — never
              raw transition history. Revoking applies to future requests.
            </p>
          </details>
        </div>

        {notice && (
          <p role="status" className="mt-3 text-sm text-muted">
            {notice}
          </p>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="data">
        <h2 id="data" className="text-lg font-bold">
          Your data
        </h2>
        <p className="mt-2 text-sm text-muted">
          Raw transition history lives only in this browser (IndexedDB). Clearing site data deletes it — export first.
          Cloud reports (if any) are a separate store with a separate deletion action.
        </p>
        <div className="btn-row mt-3">
          <Button variant="secondary" onClick={doExport}>
            Export local history (JSON)
          </Button>
          {!confirmLocalDelete ? (
            <Button variant="danger" onClick={() => setConfirmLocalDelete(true)}>
              Delete local history
            </Button>
          ) : (
            <>
              <Button variant="danger" onClick={doLocalDelete}>
                Confirm: delete all local history
              </Button>
              <Button variant="secondary" onClick={() => setConfirmLocalDelete(false)}>
                Cancel
              </Button>
            </>
          )}
        </div>
        <p className="mt-3 text-sm text-muted">
          Deletion of cloud reports and account deletion live with the signed-in account below (US4 report flow).
        </p>
      </Card>

      <Card className="mt-5" aria-labelledby="account">
        <h2 id="account" className="text-lg font-bold">
          Parent account (only needed for cloud-persisted reports)
        </h2>
        <NotificationOptIn />

        {authUi.kind === "unavailable" && (
          <p className="mt-2 text-sm text-muted" role="status">
            ☁️ Parent account features aren&apos;t set up on this device yet. Cloud-saved reports are unavailable, but
            everything else — sessions, history, export, templates — works fully without an account.
          </p>
        )}

        {authUi.kind === "signedOut" && (
          <div className="mt-2">
            <p className="text-sm text-muted">Children never need an account.</p>
            <label htmlFor="auth-email" className="mt-3 block text-sm font-semibold">
              Parent email
            </label>
            <input id="auth-email" type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <label htmlFor="auth-password" className="mt-3 block text-sm font-semibold">
              Password
            </label>
            <input id="auth-password" type="password" className="field mt-1" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <div className="btn-row mt-3">
              <Button onClick={() => handleAuth(false)}>Sign in</Button>
              <Button variant="secondary" onClick={() => handleAuth(true)}>
                Create parent account
              </Button>
            </div>
            {authError && (
              <p role="alert" className="mt-2 text-sm text-muted">
                {authError}
              </p>
            )}
          </div>
        )}

        {authUi.kind === "signedIn" && (
          <div className="mt-2">
            <p className="font-semibold" role="status">
              ✓ Signed in as {authUi.email ?? "parent"}
            </p>
            {!confirmCloudDelete ? (
              <Button variant="danger" className="mt-3" onClick={() => setConfirmCloudDelete(true)}>
                Delete cloud reports
              </Button>
            ) : (
              <div className="btn-row mt-3">
                <Button variant="danger" onClick={deleteCloudReports}>
                  Confirm: delete all cloud reports
                </Button>
                <Button variant="secondary" onClick={() => setConfirmCloudDelete(false)}>
                  Cancel
                </Button>
              </div>
            )}
            <p className="mt-3 text-sm text-muted">
              Cloud reports live under your account in Firestore; local history is separate and unaffected.
            </p>
            {!confirmAccountDelete ? (
              <Button variant="danger" className="mt-2" onClick={() => setConfirmAccountDelete(true)}>
                Delete account &amp; cloud records
              </Button>
            ) : (
              <div className="btn-row mt-2">
                <Button
                  variant="danger"
                  onClick={async () => {
                    try {
                      await deleteAccountRecords({ profilePort: firebaseProfile() }, { confirmed: true });
                      await authRef.current?.signOut();
                      setNotice(
                        "Account and cloud records deleted. Your local transition history on this device was intentionally kept — use “Delete local history” above to remove it separately.",
                      );
                    } catch (err) {
                      setNotice(`Account deletion failed: ${err instanceof Error ? err.message : String(err)}`);
                    }
                    setConfirmAccountDelete(false);
                  }}
                >
                  Confirm: permanently delete account &amp; cloud records
                </Button>
                <Button variant="secondary" onClick={() => setConfirmAccountDelete(false)}>
                  Cancel
                </Button>
              </div>
            )}
            <Button variant="secondary" className="mt-3" onClick={handleSignOut}>
              Sign out
            </Button>
            <p className="mt-2 text-sm text-muted">
              Signing out on this browser isolates accounts — the next sign-in sees only its own data (FR-047).
              Deleting the account removes cloud records; local history on this device is a separate store you
              delete separately.
            </p>
          </div>
        )}
      </Card>

      <Card className="mt-5" aria-labelledby="consent-history">
        <h2 id="consent-history" className="text-lg font-bold">
          Consent change history
        </h2>
        {(config?.consentHistory?.length ?? 0) === 0 ? (
          <p className="mt-2 text-sm text-muted">No consent changes recorded yet.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {config?.consentHistory?.slice().reverse().map((c, i) => (
              <li key={i}>
                {c.changedAt}: {c.which} {c.from ? "on" : "off"} → {c.to ? "on" : "off"}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-sm text-muted">Revocation always applies to future requests; an in-flight request cannot be retracted.</p>
      </Card>

      <nav aria-label="Back" className="mt-6 flex justify-center">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold transition hover:border-primary/60"
        >
          Home
        </Link>
      </nav>
    </main>
  );
}

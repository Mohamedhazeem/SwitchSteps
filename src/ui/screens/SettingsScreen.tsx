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
    <main className="page">
      <h1>Settings &amp; privacy</h1>

      <section className="card" aria-labelledby="consents">
        <h2 id="consents">Cloud consent (both default off)</h2>
        <label>
          <input
            type="checkbox"
            checked={config?.cloudFallbackConsent ?? false}
            onChange={(e) => toggleConsent("cloudFallbackConsent", e.target.checked)}
            style={{ width: "auto" }}
          />{" "}
          Cloud fallback for transition suggestions — sends only: age band (optional), activity category/label,
          difficulty, save state, minutes remaining, approved alternative IDs/labels, tone. Revoking applies to future
          requests; an in-flight request cannot be retracted.
        </label>
        <label>
          <input
            type="checkbox"
            checked={config?.cloudAnalysisConsent ?? false}
            onChange={(e) => toggleConsent("cloudAnalysisConsent", e.target.checked)}
            style={{ width: "auto" }}
          />{" "}
          Cloud routine review (parent-triggered) — sends only aggregate counts, category summaries, window and sample
          size for the window you choose. Never raw transition history. Revoking applies to future requests.
        </label>
        {notice && (
          <p role="status" className="muted">
            {notice}
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="data">
        <h2 id="data">Your data</h2>
        <p className="muted">
          Raw transition history lives only in this browser (IndexedDB). Clearing site data deletes it — export first.
          Cloud reports (if any) are a separate store with a separate deletion action.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <button className="secondary" onClick={doExport}>
            Export local history (JSON)
          </button>
          {!confirmLocalDelete ? (
            <button className="danger" onClick={() => setConfirmLocalDelete(true)}>
              Delete local history
            </button>
          ) : (
            <>
              <button className="danger" onClick={doLocalDelete}>
                Confirm: delete all local history
              </button>
              <button className="secondary" onClick={() => setConfirmLocalDelete(false)}>
                Cancel
              </button>
            </>
          )}
        </div>
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          Deletion of cloud reports and account deletion live with the signed-in account below (US4 report flow).
        </p>
      </section>

      <section className="card" aria-labelledby="account">
        <h2 id="account">Parent account (only needed for cloud-persisted reports)</h2>
        <NotificationOptIn />

        {authUi.kind === "unavailable" && (
          <p className="muted" role="status">
            Account features unavailable: {authUi.message} Everything local — sessions, history, export, templates —
            works without an account.
          </p>
        )}

        {authUi.kind === "signedOut" && (
          <div>
            <p className="muted">Children never need an account.</p>
            <label htmlFor="auth-email">Parent email</label>
            <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <label htmlFor="auth-password">Password</label>
            <input id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.5rem" }}>
              <button onClick={() => handleAuth(false)}>Sign in</button>
              <button className="secondary" onClick={() => handleAuth(true)}>
                Create parent account
              </button>
            </div>
            {authError && (
              <p role="alert" className="muted">
                {authError}
              </p>
            )}
          </div>
        )}

        {authUi.kind === "signedIn" && (
          <div>
            <p className="status" role="status">
              ✓ Signed in as {authUi.email ?? "parent"}
            </p>
            {!confirmCloudDelete ? (
              <button className="danger" onClick={() => setConfirmCloudDelete(true)}>
                Delete cloud reports
              </button>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <button className="danger" onClick={deleteCloudReports}>
                  Confirm: delete all cloud reports
                </button>
                <button className="secondary" onClick={() => setConfirmCloudDelete(false)}>
                  Cancel
                </button>
              </div>
            )}
            <p className="muted" style={{ marginTop: "0.5rem" }}>
              Cloud reports live under your account in Firestore; local history is separate and unaffected.
            </p>
            {!confirmAccountDelete ? (
              <button className="danger" onClick={() => setConfirmAccountDelete(true)}>
                Delete account &amp; cloud records
              </button>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                <button
                  className="danger"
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
                </button>
                <button className="secondary" onClick={() => setConfirmAccountDelete(false)}>
                  Cancel
                </button>
              </div>
            )}
            <button className="secondary" onClick={handleSignOut}>
              Sign out
            </button>
            <p className="muted">
              Signing out on this browser isolates accounts — the next sign-in sees only its own data (FR-047).
              Deleting the account removes cloud records; local history on this device is a separate store you
              delete separately.
            </p>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="consent-history">
        <h2 id="consent-history">Consent change history</h2>
        {(config?.consentHistory?.length ?? 0) === 0 ? (
          <p className="muted">No consent changes recorded yet.</p>
        ) : (
          <ul>
            {config?.consentHistory?.slice().reverse().map((c, i) => (
              <li key={i} className="muted">
                {c.changedAt}: {c.which} {c.from ? "on" : "off"} → {c.to ? "on" : "off"}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">Revocation always applies to future requests; an in-flight request cannot be retracted.</p>
      </section>

      <nav aria-label="Back">
        <Link href="/" className="chip">
          Home
        </Link>
      </nav>
    </main>
  );
}

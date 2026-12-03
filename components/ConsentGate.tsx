"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { ConsentChecks } from "./auth/shared";
import { authErrorMessage } from "@/lib/auth-errors";
import s from "./auth/auth.module.css";
import { withBase } from "@/lib/base-path";

/**
 * Two moments when the learner must agree before anything is saved to their account:
 *   - after a first-time Google sign-in: nothing is stored until they confirm their age and
 *     give consent; declining removes the new sign-in record;
 *   - when the privacy notice has changed since they agreed: progress stays in this browser
 *     until they accept the new version; "not now" signs them out and keeps their data.
 */
export default function ConsentGate() {
  const { needsConsent, needsReconsent, user, completeConsent, declineConsent, acceptNotice, signOut } = useAuth();
  const pathname = usePathname();
  const [age, setAge] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!user || pathname?.startsWith("/signup")) return null;
  // Let the learner read the notice, or delete the account instead, before deciding.
  const updated = needsReconsent && !pathname?.startsWith("/privacy") && !pathname?.startsWith("/account");
  if (!needsConsent && !updated) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (updated) {
    return (
      <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="consent-title">
        <div className={s.card}>
          <h2 id="consent-title" className={s.title}>
            We’ve updated our privacy notice
          </h2>
          <p className={s.hand}>please take a look</p>
          <p className={s.note} style={{ marginTop: 0 }}>
            Your account now also works on <strong>diljotsingh.com</strong>, where you can comment on blog posts. Both sites are run by the same person and share one account.
            The{" "}
            <a href={withBase("/privacy/#shared-account")} target="_blank" rel="noopener">
              new notice
            </a>{" "}
            explains what that means. Until you agree, your progress is saved only in this browser.
          </p>
          <ConsentChecks age={age} consent={consent} onAge={setAge} onConsent={setConsent} />
          {error && <p className={s.error}>{error}</p>}
          <button type="button" className={`${s.btn} ${s.primary}`} disabled={!age || !consent || busy} onClick={() => run(acceptNotice)}>
            Agree and continue
          </button>
          <button type="button" className={s.btn} disabled={busy} onClick={() => run(signOut)}>
            Not now, sign me out
          </button>
          <p className={s.note}>
            Signing out keeps your saved progress; we’ll ask again next time you sign in. If you’d rather not agree, you can{" "}
            <a href={withBase("/account/")}>delete your account and data</a> instead.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className={s.card}>
        <h2 id="consent-title" className={s.title}>
          One more step
        </h2>
        <p className={s.hand}>before we save anything</p>
        <p className={s.note} style={{ marginTop: 0 }}>
          You signed in as <strong>{user.email}</strong>. To sync your progress and notes to this account, please confirm:
        </p>
        <ConsentChecks age={age} consent={consent} onAge={setAge} onConsent={setConsent} />
        {error && <p className={s.error}>{error}</p>}
        <button type="button" className={`${s.btn} ${s.primary}`} disabled={!age || !consent || busy} onClick={() => run(() => completeConsent(user.displayName ?? ""))}>
          Agree and continue
        </button>
        <button type="button" className={s.btn} disabled={busy} onClick={() => run(declineConsent)}>
          No thanks, sign me out
        </button>
        <p className={s.note}>If you decline, we keep nothing: your new sign-in record is deleted and you can keep using the site without an account.</p>
      </div>
    </div>
  );
}

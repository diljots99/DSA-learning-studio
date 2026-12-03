"use client";

import type { ReactNode } from "react";
import s from "./auth.module.css";
import { withBase } from "@/lib/base-path";

/** Only allow redirects back into this site (prevents open redirects via ?next=). */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

export function AuthPage({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className={s.page}>
      <a className={s.brand} href={withBase("/")}>
        DSA Learning Studio
      </a>
      <div className={`${s.card} ${wide ? s.wide : ""}`}>{children}</div>
    </main>
  );
}

export function NotConfigured() {
  return (
    <>
      <h1 className={s.title}>Accounts are coming soon</h1>
      <p className={s.note}>
        Sign-in isn’t switched on for this site yet. You can use every chapter without an account, and your practice progress is saved in this browser.
      </p>
      <a className={`${s.btn} ${s.primary}`} href={withBase("/")}>
        Back to all chapters
      </a>
    </>
  );
}

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** The two consent statements every account needs (DPDP Act: free, specific, informed, unticked by default). */
export function ConsentChecks({ age, consent, onAge, onConsent }: { age: boolean; consent: boolean; onAge: (v: boolean) => void; onConsent: (v: boolean) => void }) {
  return (
    <>
      <label className={s.check}>
        <input type="checkbox" checked={age} onChange={(e) => onAge(e.target.checked)} />
        <span>I am 18 years of age or older.</span>
      </label>
      <label className={s.check}>
        <input type="checkbox" checked={consent} onChange={(e) => onConsent(e.target.checked)} />
        <span>
          I have read the{" "}
          <a href={withBase("/privacy/")} target="_blank" rel="noopener">
            privacy notice
          </a>{" "}
          and consent to DSA Learning Studio storing my name, email address, practice progress and notes (including progress already saved in this browser) to run my
          account, which also works on diljotsingh.com. I can withdraw this consent at any time by deleting my account.
        </span>
      </label>
    </>
  );
}

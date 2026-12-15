"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Mode = "login" | "register" | "verify";

export function AuthFlow({ mode, next }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const dest = (fallback: string) => {
    const n = (next || "").trim();
    const ok = n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") && !n.startsWith("/verify") && !n.startsWith("/register");
    return ok ? n : fallback;
  };
  const nextQuery = () => (dest("") ? `&next=${encodeURIComponent(dest(""))}` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [challenge, setChallenge] = useState<string | null>(null);
  const [masked, setMasked] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [pendingLogin, setPendingLogin] = useState(false);

  async function call(path: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/v1/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      const err = new Error(json?.error?.message || "Something went wrong.") as Error & { fieldErrors?: Record<string, string> };
      err.fieldErrors = json?.error?.fieldErrors;
      throw err;
    }
    return json.data;
  }

  async function onLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    const form = new FormData(e.currentTarget);
    try {
      const data = await call("auth/otp/request", { mobile: form.get("mobile") });
      setChallenge(data.challengeId);
      setMasked(data.masked);
      setDevCode(data.devCode ?? null);
      setPendingLogin(true);
      router.push(`/verify?challenge=${data.challengeId}&masked=${encodeURIComponent(data.masked)}${nextQuery()}`);
    } catch (err) {
      const e2 = err as Error & { fieldErrors?: Record<string, string> };
      setError(e2.message);
      setFieldErrors(e2.fieldErrors ?? {});
    } finally {
      setBusy(false);
    }
  }

  async function onRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    const form = new FormData(e.currentTarget);
    try {
      const data = await call("auth/register", {
        name: form.get("name"),
        mobile: form.get("mobile"),
        email: form.get("email"),
        referral: form.get("referral"),
        consent: form.get("consent") === "on",
      });
      sessionStorage.setItem(`otp:${data.challengeId}`, data.devCode ?? "123456");
      router.push(`/verify?challenge=${data.challengeId}&masked=${encodeURIComponent(data.masked)}${nextQuery()}`);
    } catch (err) {
      const e2 = err as Error & { fieldErrors?: Record<string, string> };
      setError(e2.message);
      setFieldErrors(e2.fieldErrors ?? {});
    } finally {
      setBusy(false);
    }
  }

  if (mode === "verify") {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const params = new URLSearchParams(window.location.search);
          const cid = params.get("challenge") || challenge;
          const paramNext = params.get("next") || next || "";
          const target = paramNext.startsWith("/") && !paramNext.startsWith("//") ? paramNext : "";
          try {
            const data = await call("auth/otp/verify", { challengeId: cid, code });
            router.push(target || dest(data.redirect || "/app"));
            router.refresh();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1>Verify your mobile</h1>
        <p className="auth-sub">
          Enter the 6-digit code sent to <strong>{masked || "your number"}</strong>.
        </p>
        {error ? <div className="alertbar bad" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
        <div className="field">
          <label htmlFor="code">6-digit code</label>
          <input
            id="code"
            className="input tnum"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            style={{ letterSpacing: 6, fontSize: 18 }}
            required
          />
          <span className="help">Sandbox build: the code is 123456. Production sends a real SMS and never shows the code.</span>
        </div>
        <button className="btn btn-lg btn-block" disabled={busy || code.length < 6}>
          {busy ? "Checking…" : "Verify and continue"}
        </button>
        <div className="auth-alt">
          Wrong number? <Link href="/login">Start again</Link>
        </div>
      </form>
    );
  }

  if (mode === "register") {
    return (
      <form onSubmit={onRegister} noValidate>
        <h1>Create your account</h1>
        <p className="auth-sub">Free to start. No payment details needed.</p>
        {error ? <div className="alertbar bad" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" className="input" placeholder="Your name" required />
          {fieldErrors.name ? <span className="error-text">{fieldErrors.name}</span> : null}
        </div>
        <div className="field">
          <label htmlFor="mobile">Mobile number</label>
          <input id="mobile" name="mobile" className="input" placeholder="10-digit number" inputMode="tel" required />
          {fieldErrors.mobile ? <span className="error-text">{fieldErrors.mobile}</span> : null}
        </div>
        <div className="field">
          <label htmlFor="email">Email (optional)</label>
          <input id="email" name="email" type="email" className="input" placeholder="you@example.com" />
          {fieldErrors.email ? <span className="error-text">{fieldErrors.email}</span> : null}
        </div>
        <div className="field">
          <label htmlFor="referral">Referral code (optional)</label>
          <input id="referral" name="referral" className="input" placeholder="e.g. AARAV10" />
        </div>
        <label className="checkbox" style={{ marginBottom: 16 }}>
          <input type="checkbox" name="consent" />
          <span>
            I accept the <Link href="/legal/terms" style={{ color: "var(--primary)" }}>terms of service</Link> and{" "}
            <Link href="/legal/privacy" style={{ color: "var(--primary)" }}>privacy policy</Link>. I understand that INSTOX is not a broker and does not offer guaranteed returns.
          </span>
        </label>
        {fieldErrors.consent ? <div className="error-text" style={{ marginBottom: 10 }}>{fieldErrors.consent}</div> : null}
        <button className="btn btn-lg btn-block" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </button>
        <div className="auth-alt">
          Already have an account? <Link href="/login">Sign in</Link>
        </div>
      </form>
    );
  }

  return (
    <div>
      <h1>Welcome back</h1>
      <p className="auth-sub">Sign in with your mobile number. We send a one-time code.</p>
      {error ? <div className="alertbar bad" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
      <form onSubmit={onLogin}>
        <div className="field">
          <label htmlFor="mobile">Mobile number</label>
          <div className="row" style={{ gap: 6 }}>
            <span className="input" style={{ width: 62, display: "grid", placeItems: "center", padding: 0 }}>+91</span>
            <input id="mobile" name="mobile" className="input" placeholder="10-digit number" inputMode="tel" required />
          </div>
          {fieldErrors.mobile ? <span className="error-text">{fieldErrors.mobile}</span> : null}
        </div>
        <button className="btn btn-lg btn-block" disabled={busy}>
          {busy ? "Sending code…" : "Send OTP"}
        </button>
      </form>
      <div className="auth-alt">
        New to INSTOX? <Link href="/register">Create an account</Link>
      </div>
      <p className="help" style={{ marginTop: 14 }}>
        Reviewing this build? <Link href="/demo" style={{ color: "var(--primary)" }}>Open the sandbox demo entry</Link>.
      </p>
      <p className="help" style={{ marginTop: 10 }}>
        By continuing you accept the <Link href="/legal/terms" style={{ color: "var(--primary)" }}>terms</Link> and{" "}
        <Link href="/legal/privacy" style={{ color: "var(--primary)" }}>privacy policy</Link>.
      </p>
    </div>
  );
}

export function AuthShell({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  return (
    <div className="auth-wrap">
      <aside className="auth-aside">
        <Link href="/" className="brand">
          <span className="brand-mark">I</span>
          INSTOX
        </Link>
        <div>
          <p className="auth-quote">Market intelligence, simplified.</p>
          <p className="auth-note" style={{ marginTop: 14 }}>
            Screens, scans and research in one place. Fixture data in this sandbox build. No order placement, no broker access, no guaranteed returns.
          </p>
        </div>
        <p className="auth-note">INSTOX v0.1 sandbox · {mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Verify"}</p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          {children}
          <p className="help" style={{ marginTop: 14 }}>
            <Link href="/">← Back to instox</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

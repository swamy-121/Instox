"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const ACCOUNTS = [
  { mobile: "9876543210", label: "Free user", detail: "Free plan, premium research locked" },
  { mobile: "9876543211", label: "Premium user", detail: "Paid plan with test checkout record" },
  { mobile: "9000000001", label: "Moderator", detail: "Drafts research; publishing needs Owner permission" },
  { mobile: "9000000002", label: "Admin", detail: "Operations console" },
  { mobile: "9000000003", label: "Owner", detail: "Full access, roles and research publishing" },
];

export default function DemoEntryPage() {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function enter(mobile: string) {
    setBusy(mobile);
    setError("");
    try {
      const res = await fetch("/api/v1/auth/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mobile }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Could not sign in.");
      router.push(json.data.redirect || "/app");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }

  return (
    <div className="public" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card card-pad" style={{ width: "100%", maxWidth: 460 }}>
        <Link href="/" className="brand" style={{ marginBottom: 18 }}>
          <span className="brand-mark">I</span>
          INSTOX
        </Link>
        <span className="badge badge-amber">Sandbox demo</span>
        <h1 style={{ fontSize: 22, margin: "12px 0 6px" }}>Demo entry</h1>
        <p className="small muted" style={{ lineHeight: 1.65 }}>
          These accounts open fixed sample data for review. A customer signs in with a mobile number on the{" "}
          <Link href="/login" style={{ color: "var(--primary)" }}>sign-in page</Link>. The Free account returns to the
          Free plan at every sign-in.
        </p>
        {error ? <div className="alertbar bad" role="alert" style={{ marginTop: 14 }}>{error}</div> : null}
        <div className="stack" style={{ gap: 8, marginTop: 16 }}>
          {ACCOUNTS.map((a) => (
            <button
              key={a.mobile}
              type="button"
              className="btn btn-ghost btn-block"
              style={{ justifyContent: "space-between", textAlign: "left" }}
              onClick={() => enter(a.mobile)}
              disabled={!!busy}
            >
              <span>{busy === a.mobile ? "Opening…" : a.label}</span>
              <span className="xs faint">{a.detail}</span>
            </button>
          ))}
        </div>
        <p className="help" style={{ marginTop: 14 }}>
          Demo only. Do not use these accounts for real customer, payment or research records.
        </p>
      </div>
    </div>
  );
}

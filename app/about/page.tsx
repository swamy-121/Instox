import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter, PublicNav } from "@/components/public";

export const metadata: Metadata = {
  title: "About INSTOX",
  description: "How INSTOX builds market intelligence for Indian equities and F&O, and the limits of this sandbox build.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="public">
      <PublicNav />
      <div className="legal-page">
        <span className="eyebrow">About</span>
        <h1 style={{ marginTop: 12 }}>Market intelligence, built in the open</h1>
        <p>
          INSTOX is a market analytics product for Indian equities and F&amp;O. It reads market structure, scores the
          Nifty universe with transparent rules, and publishes research ideas through a controlled review workflow. It is
          not a broker and does not advise you to buy or sell a security.
        </p>

        <h2>Mission and vision</h2>
        <p>
          Most retail tools hide their logic. INSTOX shows the indicator values, the data timestamp and the rule that
          produced every signal. The goal is a workspace where a claim can be checked, not trusted.
        </p>

        <h2>How INSTOX works</h2>
        <ul>
          <li>Market data is normalised into one instrument model, keyed by exchange and instrument identifier.</li>
          <li>Indicators are computed on closed candles only. Missing values stay empty and never become zero.</li>
          <li>Scans are versioned. A change to a rule creates a new strategy version.</li>
          <li>Research ideas move through draft, review, publish and tracking. Amendments append history.</li>
        </ul>

        <h2>Research methodology</h2>
        <p>
          The Pulse v1 baseline uses EMA20 and EMA50, Wilder RSI14, and the previous session&apos;s central pivot range.
          BUY needs price above both averages, RSI between 55 and 70, and price above the CPR upper bound. SELL is the
          mirror. SIDEWAYS needs RSI between 45 and 55 with price inside the CPR. Anything else is NO_SIGNAL. Each rule is
          shown with the values that produced it.
        </p>

        <h2>Team and contact</h2>
        <p>
          This is a sandbox build. Company identity, support contact and the research publisher are owner decisions that
          must be approved before any public launch. Support requests open at{" "}
          <a href="mailto:support@example.com" style={{ color: "var(--primary)" }}>support@example.com</a>.
        </p>

        <h2>Limits of this build</h2>
        <p>
          All market values are deterministic fixture data. No market-data provider, payment provider, SMS gateway or AI
          provider is connected. Live data, real money and public launch remain blocked until the release gates in the
          blueprint are signed off.
        </p>
        <div className="row wrap" style={{ marginTop: 18 }}>
          <Link href="/register" className="btn">Explore the platform</Link>
          <Link href="/legal/risk" className="btn btn-ghost">Read the risk disclosure</Link>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
}

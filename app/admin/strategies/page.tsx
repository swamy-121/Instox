import Link from "next/link";
import { getSignals } from "@/lib/market";

export const dynamic = "force-dynamic";

export default async function StrategiesPage() {
  const rows = getSignals();
  const counts = {
    buy: rows.filter((r) => r.direction === "BUY").length,
    sell: rows.filter((r) => r.direction === "SELL").length,
    sideways: rows.filter((r) => r.direction === "SIDEWAYS").length,
    none: rows.filter((r) => r.direction === "NO_SIGNAL").length,
  };

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Pulse strategy</h1>
          <p>Immutable revisions. A saved change becomes a new version; signals keep the version that produced them.</p>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head"><h3>Version pulse-v1.0</h3><span className="badge badge-green">Active</span></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>Universe</dt><b>Nifty 100 (40 loaded)</b></div>
              <div><dt>Interval</dt><b>1 day, closed bars</b></div>
              <div><dt>Warmup</dt><b>100 bars, minimum 60 valid</b></div>
              <div><dt>Trend</dt><b>EMA20 and EMA50</b></div>
              <div><dt>Momentum</dt><b>RSI14 Wilder 55–70 / 30–45</b></div>
              <div><dt>Structure</dt><b>Previous session CPR bounds</b></div>
            </div>
            <div className="divider" />
            <h4 className="section-title">Rule precedence</h4>
            <p className="small muted" style={{ lineHeight: 1.7 }}>
              BUY is evaluated first, then SELL, then SIDEWAYS. If no rule set passes, the result is NO_SIGNAL. The engine never
              invents a confidence score: the score is derived from the number of passed predicates.
            </p>
            <div className="alertbar info" style={{ marginTop: 12 }}>
              Editing rules is disabled in this sandbox. Production requires a dry run against golden fixtures before
              activation, plus a rollback path.
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 10 }}>Dry run against today&apos;s fixture</h3>
            <div className="grid g2" style={{ gap: 10 }}>
              <div><div className="xs faint">BUY</div><div className="stat-value gain" style={{ fontSize: 20 }}>{counts.buy}</div></div>
              <div><div className="xs faint">SELL</div><div className="stat-value loss" style={{ fontSize: 20 }}>{counts.sell}</div></div>
              <div><div className="xs faint">SIDEWAYS</div><div className="stat-value" style={{ fontSize: 20 }}>{counts.sideways}</div></div>
              <div><div className="xs faint">NO_SIGNAL</div><div className="stat-value" style={{ fontSize: 20 }}>{counts.none}</div></div>
            </div>
            <Link href="/app/pulse" className="btn btn-sm btn-ghost" style={{ marginTop: 12 }}>Open scanner output</Link>
          </div>
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 10 }}>Options thresholds</h3>
            <div className="kv">
              <div><dt>CE delta</dt><b>0.15 – 0.30 inclusive</b></div>
              <div><dt>Gamma</dt><b>&lt; 0.05</b></div>
              <div><dt>IV floor</dt><b>≥ 20%</b></div>
              <div><dt>Premium floor</dt><b>≥ ₹50</b></div>
              <div><dt>PE sign convention</dt><b>Absolute delta</b></div>
            </div>
            <p className="help" style={{ marginTop: 10 }}>PE rules activate only after owner review.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { getSignals, marketStatus } from "@/lib/market";
import { ModeBadge } from "@/components/common";
import { dateTimeLabel } from "@/lib/format";
import { ScanRunner } from "@/components/client/actions";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

const TABS = ["ALL", "BUY", "SELL", "SIDEWAYS", "OPTIONS"];

export default async function PulsePage({ searchParams }: { searchParams: Promise<{ direction?: string }> }) {
  const sp = await searchParams;
  const tab = sp.direction && TABS.includes(sp.direction) ? sp.direction : "ALL";
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const rows = getSignals();
  const status = marketStatus();
  const counts = {
    buy: rows.filter((r) => r.direction === "BUY").length,
    sell: rows.filter((r) => r.direction === "SELL").length,
    side: rows.filter((r) => r.direction === "SIDEWAYS").length,
    none: rows.filter((r) => r.direction === "NO_SIGNAL").length,
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>INSTOX Pulse</h1>
            <ModeBadge />
            <span className={`badge ${status.open ? "badge-green" : "badge-gray"}`}>{status.label}</span>
          </div>
          <p>Rule-based scanner · EMA20/50, Wilder RSI14, previous-session CPR · completed daily sessions</p>
        </div>
        <div className="head-actions">
          <Link href="/app/pulse/custom" className="btn btn-ghost">Custom scan</Link>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        {[
          { k: "BUY", v: counts.buy, tone: "gain" },
          { k: "SELL", v: counts.sell, tone: "loss" },
          { k: "SIDEWAYS", v: counts.side, tone: "" },
          { k: "No setup", v: counts.none, tone: "" },
        ].map((c) => (
          <div key={c.k} className="card stat">
            <div className="stat-label">{c.k}</div>
            <div className={`stat-value ${c.tone}`}>{c.v}</div>
            <div className="stat-sub muted">of {rows.length} instruments</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h2>Scan results</h2>
            <div className="hint">Pulse v1 · Nifty 100 universe (40 loaded) · uses the last 60 completed sessions</div>
          </div>
          <span className="badge badge-gray">Scanned {rows[0] ? dateTimeLabel(rows[0].asOf) : "—"}</span>
        </div>
        <div className="card-body">
          <ScanRunner key={tab} initialRows={rows} premium={ent.premium} initialTab={tab} asOfLabel={rows[0] ? dateTimeLabel(rows[0].asOf) : undefined} />
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <div className="alertbar info">
            <Icon name="shield" size={15} />
            <span>
              How to read this: BUY needs close above EMA20 and EMA50, RSI14 in 55–70, and close above the CPR upper
              bound. SELL is the mirror. SIDEWAYS needs RSI 45–55 inside the CPR. Nothing here is a recommendation.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

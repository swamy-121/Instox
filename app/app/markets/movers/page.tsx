import Link from "next/link";
import { getMovers, marketStatus } from "@/lib/market";
import { inr, pct, compact } from "@/lib/format";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function MoversPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const sp = await searchParams;
  const kind = (["gainers", "losers", "volume"].includes(sp.kind || "") ? sp.kind : "gainers") as "gainers" | "losers" | "volume";
  const rows = getMovers(kind, 20);
  const status = marketStatus();

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="breadcrumb"><Link href="/app/markets">Markets</Link> / Top movers</div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Top movers</h1>
            <ModeBadge />
          </div>
          <p>Ranked against previous close · {status.label} · Nifty fixture universe</p>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 14 }}>
        {[
          { k: "gainers", l: "Gainers" },
          { k: "losers", l: "Losers" },
          { k: "volume", l: "By volume" },
        ].map((t) => (
          <Link key={t.k} href={`/app/markets/movers?kind=${t.k}`} className={`tab ${kind === t.k ? "active" : ""}`}>{t.l}</Link>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th style={{ width: 42 }}>#</th>
                <th>Instrument</th>
                <th className="num">LTP</th>
                <th className="num">Change</th>
                <th className="num">%</th>
                <th className="num">Volume</th>
                <th className="num">Day range</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.instrumentId}>
                  <td className="faint tnum">{i + 1}</td>
                  <td>
                    <Link href={`/app/stocks/${encodeURIComponent(r.instrumentId)}`} className="sym">{r.symbol}</Link>
                    <div className="sym-sub">{r.sector}</div>
                  </td>
                  <td className="num">{inr(r.ltp)}</td>
                  <td className={`num ${r.changePct >= 0 ? "gain" : "loss"}`}>{r.change >= 0 ? "+" : ""}{inr(r.change)}</td>
                  <td className={`num strong ${r.changePct >= 0 ? "gain" : "loss"}`}>{pct(r.changePct)}</td>
                  <td className="num muted">{compact(r.volume)}</td>
                  <td className="num muted">{inr(r.low)} – {inr(r.high)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="help" style={{ marginTop: 10 }}>
        Ties are broken by symbol so that the order is stable. Coverage: {rows.length} eligible instruments. Data is
        synthetic; do not read it as a real session.
      </p>
    </div>
  );
}

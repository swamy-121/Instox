import Link from "next/link";
import { getAllQuotes, getOverview, marketStatus } from "@/lib/market";
import { getSectors } from "@/lib/market";
import { inr, pct, compact } from "@/lib/format";
import { ModeBadge } from "@/components/common";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function MarketsPage({ searchParams }: { searchParams: Promise<{ q?: string; sector?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q || "").toUpperCase();
  const sector = sp.sector || "";
  const overview = getOverview();
  const sectors = getSectors();
  const all = getAllQuotes();
  const rows = all
    .filter((r) => (q ? r.symbol.includes(q) || r.name.toUpperCase().includes(q) : true))
    .filter((r) => (sector ? r.sector === sector : true))
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
  const status = marketStatus();

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Markets</h1>
            <span className={`badge ${status.open ? "badge-green" : "badge-gray"}`}>{status.label}</span>
            <ModeBadge />
          </div>
          <p>NSE equity universe · {status.session} · breadth {overview.breadth.advances} up / {overview.breadth.declines} down</p>
        </div>
        <div className="head-actions">
          <Link href="/app/markets/movers" className="btn btn-ghost">Top movers</Link>
          <Link href="/app/markets/sectors" className="btn btn-ghost">Sector heatmap</Link>
        </div>
      </div>

      <div className="grid g3" style={{ marginBottom: 16 }}>
        {overview.indices.map((i) => (
          <div key={i.instrumentId} className="card stat">
            <div className="stat-label">{i.symbol}</div>
            <div className="stat-value">{inr(i.ltp)}</div>
            <div className={`stat-sub ${i.changePct >= 0 ? "gain" : "loss"}`}>
              {i.change >= 0 ? "+" : ""}{inr(i.change)} ({pct(i.changePct)})
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head" style={{ flexWrap: "wrap" }}>
          <form action="/app/markets" className="search" style={{ margin: 0, maxWidth: 320, flex: "1 1 220px" }} role="search">
            <Icon name="search" size={15} className="faint" />
            <input name="q" defaultValue={sp.q || ""} placeholder="Search a symbol or company, then press Enter" aria-label="Search instruments" />
            {sector ? <input type="hidden" name="sector" value={sector} /> : null}
          </form>
          <span className="hint">{rows.length} instruments · {sector || "all sectors"}</span>
        </div>
        <div className="card-body" style={{ paddingBottom: 10 }}>
          <div className="chips">
            <Link href="/app/markets" className={`chip ${!sector ? "active" : ""}`}>All</Link>
            {sectors.map((s) => (
              <Link key={s.sector} href={`/app/markets?sector=${encodeURIComponent(s.sector)}`} className={`chip ${sector === s.sector ? "active" : ""}`}>
                {s.sector} <span className={s.changePct >= 0 ? "gain" : "loss"}>{pct(s.changePct)}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Instrument</th>
                <th>Sector</th>
                <th className="num">LTP</th>
                <th className="num">Change</th>
                <th className="num">Day range</th>
                <th className="num">Volume</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.instrumentId}>
                  <td>
                    <Link href={`/app/stocks/${encodeURIComponent(r.instrumentId)}`} className="sym">{r.symbol}</Link>
                    <div className="sym-sub">{r.name}</div>
                  </td>
                  <td><span className="badge badge-gray">{r.sector}</span></td>
                  <td className="num strong">{inr(r.ltp)}</td>
                  <td className={`num ${r.changePct >= 0 ? "gain" : "loss"}`}>
                    {r.changePct >= 0 ? "+" : ""}{inr(r.change)} ({pct(r.changePct)})
                  </td>
                  <td className="num muted">{inr(r.low)} – {inr(r.high)}</td>
                  <td className="num muted">{compact(r.volume)}</td>
                  <td className="num"><Link href={`/app/charts/${encodeURIComponent(r.instrumentId)}`} className="btn-link">Chart</Link></td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr><td colSpan={7}><div className="empty"><h3>No instruments match</h3><p>Try another symbol or clear the sector filter.</p><Link href="/app/markets" className="btn btn-sm">Clear filters</Link></div></td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
      <p className="help" style={{ marginTop: 10 }}>Quote timestamp {all[0]?.sourceTs.slice(0, 10)} · source: fixture engine · mode FIXTURE. Suspended or unknown prices stay empty, never zero.</p>
    </div>
  );
}

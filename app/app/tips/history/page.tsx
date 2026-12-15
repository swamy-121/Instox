import Link from "next/link";
import { readDb, tipPerformance } from "@/lib/store";
import { TipStatusBadge } from "@/components/tipparts";
import { getQuote } from "@/lib/market";
import { inr } from "@/lib/format";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const days = sp.days === "90" ? 90 : 30;
  const db = await readDb();
  const perf = tipPerformance(db.tips, days);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="breadcrumb"><Link href="/app/tips">Trade ideas</Link> / Performance</div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Research performance</h1>
            <ModeBadge />
          </div>
          <p>All eligible published calls in the window, including stopped and expired ideas.</p>
        </div>
        <div className="head-actions">
          <Link href="/app/tips/history" className={`btn ${days === 30 ? "" : "btn-ghost"}`}>30 days</Link>
          <Link href="/app/tips/history?days=90" className={`btn ${days === 90 ? "" : "btn-ghost"}`}>90 days</Link>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Published calls</div><div className="stat-value">{perf.total}</div><div className="stat-sub muted">denominator for all counts</div></div>
        <div className="card stat"><div className="stat-label">Closed</div><div className="stat-value">{perf.closed}</div><div className="stat-sub muted">{perf.hit} at final target · {perf.stopped} stopped</div></div>
        <div className="card stat"><div className="stat-label">Unresolved</div><div className="stat-value">{perf.active}</div><div className="stat-sub muted">active or partially done</div></div>
        <div className="card stat"><div className="stat-label">Win rate (closed)</div><div className="stat-value">{perf.winRate == null ? "N/A" : `${perf.winRate}%`}</div><div className="stat-sub muted">auto-tracked calls only · {perf.manualTotal} manual</div></div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Historical calls</h3><span className="hint">window {days} days</span></div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Idea</th><th>Visibility</th><th>Side</th><th>Published</th><th>Status</th><th className="num">Entry zone</th><th className="num">Target 1</th></tr>
            </thead>
            <tbody>
              {perf.rows.map((t) => {
                const q = getQuote(t.instrumentId);
                return (
                  <tr key={t.id}>
                    <td><Link href={`/app/tips/${t.id}`} className="sym">{q?.symbol}</Link><div className="sym-sub">{t.category}</div></td>
                    <td><span className={`badge ${t.visibility === "premium" ? "badge-amber" : "badge-gray"}`}>{t.visibility}</span></td>
                    <td><span className={`badge ${t.side === "BUY" ? "badge-green" : "badge-red"}`}>{t.side}</span></td>
                    <td className="muted">{(t.publishedAt || "").slice(0, 10)}</td>
                    <td><TipStatusBadge status={t.status} /><div className="sym-sub">expiry {new Date(t.expiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" })}</div></td>
                    <td className="num">{inr(t.entryMin)}–{inr(t.entryMax)}</td>
                    <td className="num">{inr(t.targets[0])}</td>
                  </tr>
                );
              })}
              {perf.rows.length === 0 ? <tr><td colSpan={7}><div className="empty"><h3>No calls in this window</h3><p>Widen the date range to see older ideas.</p></div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 13, marginBottom: 8 }}>Methodology and unknowns</h3>
        <p className="small muted" style={{ lineHeight: 1.7 }}>
          {perf.note} Ratios use the stated denominator and never exclude losing calls. Costs, slippage and taxes are not
          modelled in this sandbox. Sample size is small and does not establish an edge.
        </p>
      </div>
    </div>
  );
}

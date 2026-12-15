import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { portfolioValuation } from "@/lib/store";
import { INSTRUMENTS, getQuote } from "@/lib/market";
import { inr, pct } from "@/lib/format";
import { Donut } from "@/components/charts";
import { PaperForm } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

const COLORS = ["#087d43", "#3aa66f", "#7cc4a0", "#c8a24a", "#b42318", "#536174"];

export default async function PortfolioPage() {
  const user = (await getSessionUser())!;
  const p = await portfolioValuation(user.id);
  const instruments = INSTRUMENTS.map((i) => ({ id: i.id, symbol: i.symbol }));
  const slices = [
    ...p.holdings.map((h, i) => ({ label: h.symbol, value: h.value, color: COLORS[i % COLORS.length] })),
    { label: "Cash", value: Math.max(0, p.cash), color: "#dde5e9" },
  ];

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Paper portfolio</h1>
            <ModeBadge />
            <span className="badge badge-blue">Simulation only</span>
          </div>
          <p>Starting capital ₹5,00,000 · fills use the fixture last price plus a model fee. No broker order is placed.</p>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Equity</div><div className="stat-value">{inr(p.equity, 0)}</div><div className="stat-sub muted">cash + holdings</div></div>
        <div className="card stat"><div className="stat-label">Cash</div><div className="stat-value">{inr(p.cash, 0)}</div><div className="stat-sub muted">available to simulate</div></div>
        <div className="card stat"><div className="stat-label">Holdings value</div><div className="stat-value">{inr(p.holdingsValue, 0)}</div><div className="stat-sub muted">{p.holdings.length} positions</div></div>
        <div className="card stat">
          <div className="stat-label">Unrealised P&amp;L</div>
          <div className={`stat-value ${p.unrealised >= 0 ? "gain" : "loss"}`}>{p.unrealised >= 0 ? "+" : ""}{inr(p.unrealised, 0)}</div>
          <div className="stat-sub muted">against cost basis</div>
        </div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-head"><h3>Holdings</h3><span className="hint">marked to fixture last price</span></div>
          {p.holdings.length ? (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Symbol</th><th className="num">Qty</th><th className="num">Avg cost</th><th className="num">LTP</th><th className="num">Value</th><th className="num">P&amp;L</th></tr></thead>
                <tbody>
                  {p.holdings.map((h) => (
                    <tr key={h.instrumentId}>
                      <td><Link href={`/app/stocks/${encodeURIComponent(h.instrumentId)}`} className="sym">{h.symbol}</Link></td>
                      <td className="num">{h.qty}</td>
                      <td className="num">{inr(h.avg)}</td>
                      <td className="num">{inr(h.ltp)}</td>
                      <td className="num strong">{inr(h.value, 0)}</td>
                      <td className={`num ${h.pnl >= 0 ? "gain" : "loss"}`}>{h.pnl >= 0 ? "+" : ""}{inr(h.pnl, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty"><h3>No positions</h3><p>Add a simulated transaction to see holdings and an allocation chart.</p></div>
          )}
          <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
            <h4 className="section-title">Transactions</h4>
            <div className="stack" style={{ gap: 7 }}>
              {p.txs.slice().reverse().map((t) => {
                const q = getQuote(t.instrumentId);
                return (
                  <div key={t.id} className="between small"><span><span className={`badge ${t.side === "BUY" ? "badge-green" : "badge-red"}`}>{t.side}</span> {q?.symbol} × {t.qty}</span><span className="tnum muted">₹{inr(t.price)} · fee ₹{inr(t.fee)} · {t.at.slice(0, 10)}</span></div>
                );
              })}
              {p.txs.length === 0 ? <p className="small muted">No simulated transactions yet.</p> : null}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Allocation</h3><span className="hint">by market value</span></div>
            <div className="card-body" style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <Donut slices={slices} />
              <div className="stack" style={{ gap: 6, flex: 1 }}>
                {slices.map((s) => (
                  <div key={s.label} className="between small">
                    <span className="row" style={{ gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 2, background: s.color, display: "inline-block" }} />{s.label}</span>
                    <span className="tnum muted">{p.equity ? pct((s.value / p.equity) * 100) : "—"}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><h3>Add simulated trade</h3><span className="hint">no real order</span></div>
            <div className="card-body"><PaperForm instruments={instruments} /></div>
          </div>
        </div>
      </div>

      <div className="alertbar info">
        Paper trading is a simulation. Cash and quantity reconcile to recorded transactions. No negative holdings, no real
        money, no broker connectivity.
      </div>
    </div>
  );
}

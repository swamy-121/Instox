import Link from "next/link";
import { getInstrumentOptions } from "@/lib/options-helpers";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { inr } from "@/lib/format";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function GreeksPage({ searchParams }: { searchParams: Promise<{ underlyingId?: string; expiry?: string; strike?: string }> }) {
  const sp = await searchParams;
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const data = getInstrumentOptions(sp.underlyingId, sp.expiry);
  const strikes = Array.from(new Set(data.chain.rows.map((r) => r.strike))).sort((a, b) => a - b);
  const strike = sp.strike && strikes.includes(Number(sp.strike)) ? Number(sp.strike) : data.chain.atm;
  const contracts = data.chain.rows.filter((r) => r.strike === strike);

  if (!ent.premium) {
    return (
      <div>
        <div className="page-head"><div><h1>Options Greeks</h1><p>Delta, gamma, theta, vega and implied volatility by contract.</p></div></div>
        <div className="card card-pad" style={{ textAlign: "center", padding: 48 }}>
          <span className="badge badge-amber">Premium</span>
          <h2 style={{ fontSize: 18, margin: "12px 0 8px" }}>Greeks are part of the Premium desk</h2>
          <p className="small muted" style={{ maxWidth: 460, margin: "0 auto 16px" }}>
            The server checks the entitlement before it builds the response, so free accounts never receive greeks values
            or a partially hidden payload.
          </p>
          <Link href="/app/plans" className="btn">Compare plans</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Options Greeks</h1>
            <ModeBadge />
          </div>
          <p>{data.chain.underlying.symbol} · spot {inr(data.chain.quote.ltp)} · expiry {data.chain.expiry}</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-body" style={{ display: "grid", gap: 10 }}>
          <div className="chips">
            {data.underlyings.map((u) => (
              <Link
                key={u.id}
                href={`/app/options/greeks?underlyingId=${encodeURIComponent(u.id)}${u.id === data.chain.underlying.id ? `&expiry=${encodeURIComponent(data.chain.expiry)}&strike=${strike}` : ""}`}
                className={`chip ${u.id === data.chain.underlying.id ? "active" : ""}`}
              >
                {u.symbol}
              </Link>
            ))}
          </div>
          <div className="chips">
            {data.chain.expiries.map((e) => (
              <Link key={e} href={`/app/options/greeks?underlyingId=${encodeURIComponent(data.chain.underlying.id)}&expiry=${e}&strike=${strike}`} className={`chip ${e === data.chain.expiry ? "active" : ""}`}>
                {new Date(e).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
              </Link>
            ))}
          </div>
          <div className="chips">
            {strikes.filter((s) => Math.abs(s - data.chain.quote.ltp) / data.chain.quote.ltp < 0.035).map((s) => (
              <Link key={s} href={`/app/options/greeks?underlyingId=${encodeURIComponent(data.chain.underlying.id)}&expiry=${data.chain.expiry}&strike=${s}`} className={`chip ${s === strike ? "active" : ""}`}>
                {s}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head"><h3>Contracts at {strike}</h3><span className="hint">provider: model-derived</span></div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Right</th><th className="num">LTP</th><th className="num">Delta</th><th className="num">Gamma</th><th className="num">Theta/day</th><th className="num">Vega</th><th className="num">IV</th></tr></thead>
              <tbody>
                {contracts.map((c) => (
                  <tr key={c.contractId}>
                    <td><span className={`badge ${c.right === "CE" ? "badge-green" : "badge-red"}`}>{c.right}</span></td>
                    <td className="num strong">{inr(c.ltp)}</td>
                    <td className={`num ${c.delta >= 0 ? "gain" : "loss"}`}>{c.delta.toFixed(3)}</td>
                    <td className="num">{c.gamma.toFixed(5)}</td>
                    <td className="num loss">{c.theta.toFixed(2)}</td>
                    <td className="num">{c.vega.toFixed(2)}</td>
                    <td className="num">{c.iv.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
            <p className="help">
              CE delta is positive and PE delta is negative by convention. IV is annualised. Missing inputs are flagged,
              not inferred. These values come from a fixture model, not a licensed feed.
            </p>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Model and assumptions</h3></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>Model</dt><b>Black-Scholes</b></div>
              <div><dt>Risk-free rate</dt><b>6.5%</b></div>
              <div><dt>Day count</dt><b>Calendar / 365</b></div>
              <div><dt>Expiry</dt><b>{data.chain.expiry}</b></div>
              <div><dt>Strike</dt><b>{strike}</b></div>
              <div><dt>Spot</dt><b>{inr(data.chain.quote.ltp)}</b></div>
            </div>
            <div className="divider" />
            <p className="small muted" style={{ lineHeight: 1.65 }}>
              Delta measures the change in premium per ₹1 move in the underlying. Gamma is the change in delta. Theta is
              the daily time decay. Vega is the change per 1 percentage point of implied volatility.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

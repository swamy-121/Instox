import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { oiAnalysis, optionUnderlyings, expiries } from "@/lib/market";
import { inr, compact } from "@/lib/format";
import { ModeBadge } from "@/components/common";
import { OiBars } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function OiPage({ searchParams }: { searchParams: Promise<{ underlyingId?: string; expiry?: string }> }) {
  const sp = await searchParams;
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const list = optionUnderlyings();
  const chosen = sp.underlyingId && list.some((u) => u.id === sp.underlyingId) ? sp.underlyingId : list[0].id;
  const data = oiAnalysis(chosen, sp.expiry);

  if (!ent.premium) {
    return (
      <div>
        <div className="page-head"><div><h1>Open interest analysis</h1><p>Call vs put OI by strike, PCR, max pain.</p></div></div>
        <div className="card card-pad" style={{ textAlign: "center", padding: 48 }}>
          <span className="badge badge-amber">Premium</span>
          <h2 style={{ fontSize: 18, margin: "12px 0 8px" }}>OI analysis is a Premium tool</h2>
          <p className="small muted" style={{ maxWidth: 440, margin: "0 auto 16px" }}>
            Open interest positioning, PCR and the max-pain estimate are Premium features.
          </p>
          <Link href="/app/plans" className="btn">Compare plans</Link>
        </div>
      </div>
    );
  }
  if (!data) return <div className="card empty"><h3>OI data unavailable</h3><p>No chain exists for this contract.</p></div>;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Open interest analysis</h1>
            <ModeBadge />
            <span className="badge badge-amber">Premium</span>
          </div>
          <p>{data.underlying.symbol} · spot {inr(data.quote.ltp)} · expiry {data.expiry}</p>
        </div>
      </div>

      <div className="chips" style={{ marginBottom: 10 }}>
        {list.map((u) => (
          <Link
            key={u.id}
            href={`/app/options/oi?underlyingId=${encodeURIComponent(u.id)}${u.id === chosen ? `&expiry=${encodeURIComponent(data.expiry)}` : ""}`}
            className={`chip ${u.id === chosen ? "active" : ""}`}
          >
            {u.symbol}
          </Link>
        ))}
      </div>
      <div className="chips" style={{ marginBottom: 14 }}>
        {expiries(chosen).map((e) => (
          <Link
            key={e}
            href={`/app/options/oi?underlyingId=${encodeURIComponent(chosen)}&expiry=${encodeURIComponent(e)}`}
            className={`chip ${e === data.expiry ? "active" : ""}`}
          >
            {new Date(e).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} expiry
          </Link>
        ))}
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">PCR (OI)</div><div className="stat-value">{data.pcr ?? "N/A"}</div><div className="stat-sub muted">puts / calls, same expiry</div></div>
        <div className="card stat"><div className="stat-label">Max pain</div><div className="stat-value">{data.maxPain}</div><div className="stat-sub muted">theoretical estimate</div></div>
        <div className="card stat"><div className="stat-label">Call OI</div><div className="stat-value" style={{ fontSize: 18 }}>{compact(data.points.reduce((s, p) => s + p.callOi, 0))}</div><div className="stat-sub gain">■ green bars</div></div>
        <div className="card stat"><div className="stat-label">Put OI</div><div className="stat-value" style={{ fontSize: 18 }}>{compact(data.points.reduce((s, p) => s + p.putOi, 0))}</div><div className="stat-sub loss">■ red bars</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Call vs put open interest</h3><span className="hint">contracts across {data.points.length} strikes</span></div>
        <div className="card-body">
          <OiBars points={data.points} />
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>OI change by strike</h3><span className="hint">same expiry baseline</span></div>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Strike</th><th className="num">Call OI</th><th className="num">Call Δ</th><th className="num">Put OI</th><th className="num">Put Δ</th><th>Bias</th></tr></thead>
            <tbody>
              {data.points.map((p) => (
                <tr key={p.strike} style={p.strike === data.maxPain ? { background: "#fffbea" } : undefined}>
                  <td className="strong">{p.strike}{p.strike === data.maxPain ? <span className="badge badge-amber" style={{ marginLeft: 6 }}>max pain</span> : null}</td>
                  <td className="num">{compact(p.callOi)}</td>
                  <td className={`num ${p.callOiChange >= 0 ? "gain" : "loss"}`}>{compact(p.callOiChange)}</td>
                  <td className="num">{compact(p.putOi)}</td>
                  <td className={`num ${p.putOiChange >= 0 ? "gain" : "loss"}`}>{compact(p.putOiChange)}</td>
                  <td><span className={`badge ${p.putOi > p.callOi ? "badge-green" : "badge-red"}`}>{p.putOi > p.callOi ? "Put heavy" : "Call heavy"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">{data.note}</p>
        </div>
      </div>
    </div>
  );
}

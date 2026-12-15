import Link from "next/link";
import { getInstrumentOptions } from "@/lib/options-helpers";
import { inr, compact } from "@/lib/format";
import { ModeBadge } from "@/components/common";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ChainPage({ searchParams }: { searchParams: Promise<{ underlyingId?: string; expiry?: string; side?: string }> }) {
  const sp = await searchParams;
  const side = sp.side === "CE" || sp.side === "PE" ? sp.side : "BOTH";
  const showCE = side !== "PE";
  const showPE = side !== "CE";
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const data = getInstrumentOptions(sp.underlyingId, sp.expiry);
  const strikes = Array.from(new Set(data.chain.rows.map((r) => r.strike))).sort((a, b) => a - b);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Option chain</h1>
            <ModeBadge />
            <span className={`badge ${ent.premium ? "badge-amber" : "badge-gray"}`}>{ent.plan}</span>
          </div>
          <p>Spot {inr(data.chain.quote.ltp)} · ATM {data.chain.atm} · PCR {data.chain.pcr ?? "N/A"} · snapshot {new Date(data.chain.asOf).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-body" style={{ display: "grid", gap: 10 }}>
          <div className="chips">
            {data.underlyings.map((u) => (
              <Link
                key={u.id}
                href={`/app/options/chain?underlyingId=${encodeURIComponent(u.id)}${u.id === data.chain.underlying.id ? `&expiry=${encodeURIComponent(data.chain.expiry)}` : ""}`}
                className={`chip ${u.id === data.chain.underlying.id ? "active" : ""}`}
              >
                {u.symbol}
              </Link>
            ))}
          </div>
          <div className="chips">
            {data.chain.expiries.map((e) => (
              <Link key={e} href={`/app/options/chain?underlyingId=${encodeURIComponent(data.chain.underlying.id)}&expiry=${e}`} className={`chip ${e === data.chain.expiry ? "active" : ""}`}>
                {new Date(e).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} expiry
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="chips mobile-only" style={{ marginBottom: 10 }}>
        {[
          { k: "BOTH", l: "Calls + Puts" },
          { k: "CE", l: "Calls only" },
          { k: "PE", l: "Puts only" },
        ].map((o) => (
          <Link
            key={o.k}
            href={`/app/options/chain?underlyingId=${encodeURIComponent(data.chain.underlying.id)}&expiry=${encodeURIComponent(data.chain.expiry)}${o.k === "BOTH" ? "" : `&side=${o.k}`}`}
            className={`chip ${side === o.k ? "active" : ""}`}
          >
            {o.l}
          </Link>
        ))}
      </div>

      <div className="card">
        <div className="card-head">
          <h3>{data.chain.expiry} contracts</h3>
          <div className="row" style={{ gap: 10 }}>
            <span className="xs faint"><span style={{ color: "#087d43" }}>■</span> Calls</span>
            <span className="xs faint"><span style={{ color: "#b42318" }}>■</span> Puts</span>
          </div>
        </div>
        <p className="xs faint mobile-only" style={{ padding: "8px 14px 0" }}>The strike column stays fixed. Swipe sideways for the rest.</p>
        <div className="table-wrap">
          <table className="data" style={{ minWidth: side === "BOTH" ? 720 : 380 }}>
            <thead>
              <tr>
                {showCE ? <th className="num" colSpan={4} style={{ textAlign: "center", background: "#f2faf5" }}>CALLS (CE)</th> : null}
                <th style={{ textAlign: "center", background: "#fafcfd", position: "sticky", left: 0 }}>Strike</th>
                {showPE ? <th className="num" colSpan={4} style={{ textAlign: "center", background: "#fef6f5" }}>PUTS (PE)</th> : null}
              </tr>
              <tr>
                {showCE ? <><th className="num">OI</th><th className="num">Vol</th><th className="num">IV</th><th className="num">LTP</th></> : null}
                <th style={{ textAlign: "center", position: "sticky", left: 0, background: "#fafcfd" }}>₹</th>
                {showPE ? <><th className="num">LTP</th><th className="num">IV</th><th className="num">Vol</th><th className="num">OI</th></> : null}
              </tr>
            </thead>
            <tbody>
              {strikes.map((strike) => {
                const ce = data.chain.rows.find((r) => r.strike === strike && r.right === "CE")!;
                const pe = data.chain.rows.find((r) => r.strike === strike && r.right === "PE")!;
                const atm = strike === data.chain.atm;
                return (
                  <tr key={strike} style={atm ? { background: "#fffbea" } : undefined}>
                    {showCE ? <>
                      <td className="num">{compact(ce.oi)}</td>
                      <td className="num muted">{compact(ce.volume)}</td>
                      <td className="num">{(ce.iv ?? 0).toFixed(1)}%</td>
                      <td className="num strong">{inr(ce.ltp)}</td>
                    </> : null}
                    <td className="strong" style={{ textAlign: "center", position: "sticky", left: 0, background: atm ? "#fffbea" : "var(--surface)" }}>
                      {strike}{atm ? <span className="badge badge-amber" style={{ marginLeft: 6 }}>ATM</span> : null}
                    </td>
                    {showPE ? <>
                      <td className="num strong">{inr(pe.ltp)}</td>
                      <td className="num">{(pe.iv ?? 0).toFixed(1)}%</td>
                      <td className="num muted">{compact(pe.volume)}</td>
                      <td className="num">{compact(pe.oi)}</td>
                    </> : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <div className="between wrap">
            <p className="help" style={{ maxWidth: 520 }}>
              Greeks are model-derived (Black-Scholes, r = 6.5%) on fixture inputs and are labelled as such. Expired
              contracts are excluded and missing IV shows N/A, never a substitute value.
            </p>
            <div className="row">
              <Link
                href={`/app/options/greeks?underlyingId=${encodeURIComponent(data.chain.underlying.id)}&expiry=${encodeURIComponent(data.chain.expiry)}&strike=${data.chain.atm}`}
                className="btn btn-sm btn-ghost"
              >
                Greeks analysis
              </Link>
              <Link
                href={`/app/options/oi?underlyingId=${encodeURIComponent(data.chain.underlying.id)}&expiry=${encodeURIComponent(data.chain.expiry)}`}
                className="btn btn-sm btn-ghost"
              >
                OI analysis
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

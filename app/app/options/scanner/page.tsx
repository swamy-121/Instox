import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { SaveFilter } from "@/components/client/scanner";
import { optionScan, optionUnderlyings, optionChain } from "@/lib/market";
import { inr, compact } from "@/lib/format";
import { ModeBadge } from "@/components/common";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function OptionsScannerPage({
  searchParams,
}: {
  searchParams: Promise<{ underlyingId?: string; right?: string; minDelta?: string; maxDelta?: string; maxGamma?: string; minIv?: string; minPremium?: string }>;
}) {
  const sp = await searchParams;
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const underlyingId = sp.underlyingId || "ALL";
  const right = sp.right === "CE" || sp.right === "PE" ? sp.right : undefined;
  const minDelta = Number(sp.minDelta ?? 0.15);
  const maxDelta = Number(sp.maxDelta ?? 0.3);
  const maxGamma = Number(sp.maxGamma ?? 0.05);
  const minIv = Number(sp.minIv ?? 20);
  const minPremium = Number(sp.minPremium ?? 50);

  if (!ent.premium) {
    return (
      <div>
        <div className="page-head"><div><h1>Options scanner</h1><p>Filter CE and PE contracts by delta, gamma, IV and premium.</p></div></div>
        <div className="card card-pad" style={{ textAlign: "center", padding: 48 }}>
          <span className="badge badge-amber">Premium</span>
          <h2 style={{ fontSize: 18, margin: "12px 0 8px" }}>The options screener is a Premium tool</h2>
          <p className="small muted" style={{ maxWidth: 440, margin: "0 auto 16px" }}>
            Free plans keep the option chain. Contract filters, greeks and OI analysis are Premium.
          </p>
          <Link href="/app/plans" className="btn">Compare plans</Link>
        </div>
      </div>
    );
  }

  const rows = optionScan({ underlyingId: underlyingId === "ALL" ? undefined : underlyingId, right, minDelta, maxDelta, maxGamma, minIv, minPremium });
  const db = await readDb();
  const saved = (db.scans ?? []).filter((s) => s.userId === user.id && s.kind === "options");
  const currentRules = { underlyingId, right: right ?? "ALL", minDelta, maxDelta, maxGamma, minIv, minPremium };
  const usedExpiry = (underlyingId !== "ALL" ? optionChain(underlyingId)?.expiry : optionChain(optionUnderlyings()[0].id)?.expiry) ?? "";

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Options scanner</h1>
            <ModeBadge />
            <span className="badge badge-amber">Premium</span>
          </div>
          <p>Expiry {usedExpiry} · rules applied: |delta| {minDelta}–{maxDelta}, gamma &lt; {maxGamma}, IV ≥ {minIv}%, premium ≥ ₹{minPremium}</p>
        </div>
      </div>

      <form className="card card-pad" style={{ marginBottom: 14 }} action="/app/options/scanner">
        <div className="grid g4 stats" style={{ gap: 10 }}>
          <div className="field">
            <label htmlFor="sc-u">Underlying</label>
            <select id="sc-u" name="underlyingId" className="input" defaultValue={underlyingId}>
              <option value="ALL">All supported</option>
              {optionUnderlyings().map((u) => <option key={u.id} value={u.id}>{u.symbol}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sc-r">Right</label>
            <select id="sc-r" name="right" className="input" defaultValue={right ?? "ALL"}>
              <option value="ALL">CE and PE</option>
              <option value="CE">CE only</option>
              <option value="PE">PE only</option>
            </select>
          </div>
          <div className="field"><label htmlFor="sc-min">Min |delta|</label><input id="sc-min" name="minDelta" type="number" step="0.01" className="input" defaultValue={minDelta} /></div>
          <div className="field"><label htmlFor="sc-max">Max |delta|</label><input id="sc-max" name="maxDelta" type="number" step="0.01" className="input" defaultValue={maxDelta} /></div>
          <div className="field"><label htmlFor="sc-g">Max gamma</label><input id="sc-g" name="maxGamma" type="number" step="0.01" className="input" defaultValue={maxGamma} /></div>
          <div className="field"><label htmlFor="sc-iv">Min IV %</label><input id="sc-iv" name="minIv" type="number" className="input" defaultValue={minIv} /></div>
          <div className="field"><label htmlFor="sc-p">Min premium ₹</label><input id="sc-p" name="minPremium" type="number" className="input" defaultValue={minPremium} /></div>
          <div className="field" style={{ alignSelf: "end" }}><button className="btn" type="submit">Run scan</button></div>
        </div>
      </form>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <SaveFilter rules={currentRules} />
        {saved.length ? (
          <div className="chips" style={{ marginTop: 10 }}>
            <span className="xs faint">Saved:</span>
            {saved.map((s) => {
              const q = new URLSearchParams();
              for (const [k, v] of Object.entries(s.rules)) q.set(k, String(v));
              return <Link key={s.id} href={`/app/options/scanner?${q.toString()}`} className="chip">{s.name}</Link>;
            })}
          </div>
        ) : null}
      </div>

      <div className="card">
        <div className="card-head"><h3>Matching contracts</h3><span className="hint">{rows.length} results · liquidity filter applied</span></div>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Contract</th><th>Underlying</th><th className="num">LTP</th><th className="num">|Delta|</th><th className="num">Gamma</th><th className="num">IV</th><th className="num">OI</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.contractId}>
                  <td><span className={`badge ${r.right === "CE" ? "badge-green" : "badge-red"}`}>{r.right}</span> <span className="strong tnum">{r.strike}</span><div className="sym-sub">{r.expiry} · lot {r.lotSize}</div></td>
                  <td className="small">{r.underlyingId.split(":").pop()}</td>
                  <td className="num strong">{inr(r.ltp)}</td>
                  <td className="num">{Math.abs(r.delta).toFixed(3)}</td>
                  <td className="num">{r.gamma.toFixed(5)}</td>
                  <td className="num">{r.iv.toFixed(1)}%</td>
                  <td className="num muted">{compact(r.oi)}</td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr><td colSpan={7}><div className="empty"><h3>No contracts match</h3><p>Widen the delta band or lower the premium floor. Missing greeks exclude a candidate instead of guessing.</p></div></td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="alertbar info" style={{ marginTop: 14 }}>
        <Icon name="shield" size={15} />
        <span>Boundary check: delta 0.15 and 0.30 are inclusive. Gamma must be below the limit. Stale or expired contracts are excluded.</span>
      </div>
    </div>
  );
}

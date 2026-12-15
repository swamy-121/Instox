import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { inr } from "@/lib/format";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const plan = db.plans[0];

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Plans and pricing</h1>
            <ModeBadge />
            <span className={`badge ${ent.premium ? "badge-amber" : "badge-gray"}`}>You are on {ent.plan}</span>
          </div>
          <p>Prices are set by the admin console. Billing is in sandbox mode: no card is collected and no money moves.</p>
        </div>
      </div>

      <div className="price-grid" style={{ maxWidth: "none", marginBottom: 16 }}>
        <div className="price-card">
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ fontSize: 17 }}>Free</h2>
            {!ent.premium ? <span className="badge badge-green">Current plan</span> : null}
          </div>
          <div className="price-amt">₹0 <small>/ always</small></div>
          <ul className="price-feats">
            <li><span className="check">✓</span> Market overview, movers and sector heatmap</li>
            <li><span className="check">✓</span> Charts, indicator summary and watchlists</li>
            <li><span className="check">✓</span> Pulse BUY / SELL / SIDEWAYS scanner</li>
            <li><span className="check">✓</span> Free research ideas and call history</li>
            <li><span className="check">✓</span> Option chain view (no greeks)</li>
            <li><span className="check">✓</span> 3 AI tip checks per day</li>
          </ul>
          {!ent.premium ? <button className="btn btn-ghost btn-block" disabled>Your current plan</button> : <Link href="/app" className="btn btn-ghost btn-block">Back to dashboard</Link>}
        </div>

        <div className="price-card hl">
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ fontSize: 17 }}>{plan.name}</h2>
            {ent.premium ? <span className="badge badge-green">Active</span> : <span className="badge badge-amber">Recommended</span>}
          </div>
          <div className="price-amt">₹{inr(plan.pricePaise / 100, 0)} <small>/ {plan.durationDays} days</small></div>
          <ul className="price-feats">
            {plan.features.map((f) => <li key={f}><span className="check">✓</span> {f}</li>)}
            <li><span className="check">✓</span> Everything in Free</li>
          </ul>
          {ent.premium ? (
            <div className="alertbar good" style={{ display: "block" }}>
              Active until {sub ? new Date(sub.endAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "staff access"}.
            </div>
          ) : (
            <Link href={`/app/checkout?planId=${plan.id}`} className="btn btn-block">Continue to checkout</Link>
          )}
          <p className="help" style={{ marginTop: 8 }}>Plan version {plan.version}. Changing the price creates a new version; existing subscribers keep their snapshot.</p>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head"><h3>What is included, precisely</h3></div>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Feature</th><th>Free</th><th>Premium</th></tr></thead>
              <tbody>
                {[
                  ["Pulse scanner (BUY/SELL/SIDEWAYS)", "Yes", "Yes"],
                  ["Custom scans, run on demand", "No", "Yes"],
                  ["Options chain", "Yes", "Yes"],
                  ["Greeks and OI analysis", "No", "Yes"],
                  ["Premium research ideas", "Locked", "Yes"],
                  ["AI messages per IST day", "3", "25"],
                  ["Paper portfolio and alerts", "Yes", "Yes"],
                ].map((r) => (
                  <tr key={r[0]}><td>{r[0]}</td><td className="muted">{r[1]}</td><td className="strong">{r[2]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card card-pad">
          <h3 style={{ fontSize: 13, marginBottom: 8 }}>Renewal and refund terms</h3>
          <p className="small muted" style={{ lineHeight: 1.7 }}>
            The plan runs for {plan.durationDays} days from the verified payment. Prices include applicable taxes unless the
            checkout states otherwise. Refund and cancellation terms are published in the{" "}
            <Link href="/legal/refund" style={{ color: "var(--primary)" }}>refund policy</Link> and must be approved by the
            owner before real payments start.
          </p>
          <div className="alertbar warn" style={{ marginTop: 12 }}>
            Market data and research are informational. No plan includes guaranteed returns or personal advice.
          </div>
        </div>
      </div>
    </div>
  );
}

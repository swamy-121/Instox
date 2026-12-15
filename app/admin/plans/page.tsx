import { readDb } from "@/lib/store";
import { inr } from "@/lib/format";
import { PlanEditor } from "@/components/client/admin";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdminPlans() {
  const db = await readDb();
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const plan = db.plans[0];
  const subs = db.subscriptions.filter((s) => s.status === "active");

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Subscription plans</h1>
          <p>Price changes create a new version. Existing paid entitlements keep their snapshot.</p>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head"><h3>{plan.name}</h3><span className="badge badge-gray">{plan.version}</span></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>Price</dt><b>₹{inr(plan.pricePaise / 100, 0)}</b></div>
              <div><dt>Duration</dt><b>{plan.durationDays} days</b></div>
              <div><dt>Status</dt><b>{plan.active ? "Active for new purchases" : "Disabled"}</b></div>
              <div><dt>Active subscribers</dt><b>{subs.length}</b></div>
            </div>
            <div className="divider" />
            <h4 className="section-title">Entitlements</h4>
            <ul className="small muted" style={{ display: "grid", gap: 6, paddingLeft: 16, listStyle: "disc" }}>
              {plan.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h3>Edit plan</h3><span className="hint">admin only</span></div>
          <div className="card-body">
            {ent.canBilling ? <PlanEditor plan={{ id: plan.id, version: plan.version, pricePaise: plan.pricePaise, durationDays: plan.durationDays }} /> : <p className="small muted">The moderator role cannot change billing configuration.</p>}
            <div className="divider" />
            <div className="kv">
              <div><dt>Tax configuration</dt><b>Owner review required</b></div>
              <div><dt>Currency</dt><b>INR</b></div>
              <div><dt>Free plan edits</dt><b>Not available</b></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

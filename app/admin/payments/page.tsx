import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { inr, dateLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminPayments() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  if (!ent.canBilling) {
    return (
      <div className="card card-pad" style={{ padding: 36, textAlign: "center" }}>
        <span className="badge badge-gray">Restricted</span>
        <h2 style={{ fontSize: 16, margin: "10px 0 6px" }}>Revenue is visible to the admin role only</h2>
        <p className="small muted">Moderators manage research, not billing. This is a server-side permission check.</p>
      </div>
    );
  }
  const paid = db.orders.filter((o) => o.status === "paid");
  const pending = db.orders.filter((o) => o.status === "created");
  const total = paid.reduce((s, o) => s + o.amountPaise, 0);

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Payment ledger</h1>
          <p>Verified totals only. Sandbox orders are clearly marked and never counted as real revenue.</p>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Verified (sandbox)</div><div className="stat-value" style={{ fontSize: 19 }}>₹{inr(total / 100, 0)}</div><div className="stat-sub muted">{paid.length} orders</div></div>
        <div className="card stat"><div className="stat-label">Pending</div><div className="stat-value">{pending.length}</div><div className="stat-sub muted">not granted</div></div>
        <div className="card stat"><div className="stat-label">Refunds</div><div className="stat-value">{db.orders.filter((o) => o.status === "refunded").length}</div><div className="stat-sub muted">provider outcome recorded</div></div>
        <div className="card stat"><div className="stat-label">Webhook mode</div><div className="stat-value" style={{ fontSize: 15 }}>Simulated</div><div className="stat-sub muted">signature check not wired</div></div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Orders</h3><span className="hint">{db.orders.length} total</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Order</th><th>User</th><th>Plan</th><th className="num">Amount</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {db.orders.slice().reverse().map((o) => (
                <tr key={o.id}>
                  <td className="tnum small">{o.id}</td>
                  <td className="small">{db.users.find((u) => u.id === o.userId)?.name ?? "—"}</td>
                  <td className="muted">{o.planVersion}</td>
                  <td className="num strong">₹{inr(o.amountPaise / 100, 0)}</td>
                  <td><span className={`badge ${o.status === "paid" ? "badge-green" : o.status === "refunded" ? "badge-red" : "badge-gray"}`}>{o.status}</span></td>
                  <td className="muted">{dateLabel(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {db.orders.slice().reverse().map((o) => (
            <div key={o.id} className="tipcard">
              <div className="between">
                <div>
                  <div className="sym">{db.users.find((u) => u.id === o.userId)?.name ?? "—"}</div>
                  <div className="sym-sub tnum">{o.id}</div>
                </div>
                <span className={`badge ${o.status === "paid" ? "badge-green" : o.status === "refunded" ? "badge-red" : "badge-gray"}`}>{o.status}</span>
              </div>
              <div className="kv">
                <div><dt>Amount</dt><b>₹{inr(o.amountPaise / 100, 0)}</b></div>
                <div><dt>Plan</dt><b>{o.planVersion}</b></div>
                <div><dt>Created</dt><b>{dateLabel(o.createdAt)}</b></div>
              </div>
            </div>
          ))}
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">
            Duplicate webhook events must not extend a subscription twice. A refund failure is never labelled a success. No
            card data is stored.
          </p>
        </div>
      </div>
    </div>
  );
}

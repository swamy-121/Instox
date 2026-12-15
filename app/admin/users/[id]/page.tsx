import Link from "next/link";
import { notFound } from "next/navigation";
import { readDb } from "@/lib/store";
import { maskMobile, dateLabel, inr } from "@/lib/format";
import { getSessionUser } from "@/lib/auth";
import { UserAction } from "@/components/client/admin";

export const dynamic = "force-dynamic";

export default async function AdminUserDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await readDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) notFound();
  const me = (await getSessionUser())!;
  const sub = db.subscriptions.find((s) => s.userId === id && s.status === "active");
  const orders = db.orders.filter((o) => o.userId === id);
  const alerts = db.alerts.filter((a) => a.userId === id);
  const txs = db.paperTx.filter((t) => t.userId === id);
  const invited = db.users.filter((u) => u.referredBy === id);
  const audit = db.audit.filter((a) => a.resourceId === id || a.actorId === id).slice(-6).reverse();
  const isStaff = user.role !== "user";
  const postsTips = user.role === "superadmin" || user.canPublishTips !== false;
  const tipsLabel = user.role === "superadmin" ? "Can publish research · always" : postsTips ? "Can publish research" : "Cannot publish research";

  return (
    <div>
      <div className="breadcrumb"><Link href="/admin/users">Users</Link> / {user.name}</div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>{user.name}</h1>
            <span className="badge badge-blue">{user.role}</span>
            <span className={`badge ${user.status === "active" ? "badge-green" : "badge-red"}`}>{user.status}</span>
            {isStaff ? (
              <span className={`badge ${postsTips ? "badge-green" : "badge-gray"}`} title="The Owner sets this on the Roles page">{tipsLabel}</span>
            ) : null}
          </div>
          <p>Joined {dateLabel(user.createdAt)} · referral code {user.referralCode}</p>
        </div>
        <div className="head-actions">
          {me.role === "admin" || me.role === "superadmin" ? <UserAction userId={user.id} status={user.status} /> : null}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Identity and verification</h3></div>
            <div className="card-body">
              <div className="kv">
                <div><dt>Mobile</dt><b>{maskMobile(user.mobile)}</b></div>
                <div><dt>Email</dt><b>{user.email ?? "Not added"}</b></div>
                <div><dt>Consent</dt><b>Terms and privacy v1.0</b></div>
                <div><dt>Referred by</dt><b>{user.referredBy ? db.users.find((u) => u.id === user.referredBy)?.name ?? "—" : "None"}</b></div>
                <div><dt>Invited</dt><b>{invited.length}</b></div>
              </div>
              <p className="help" style={{ marginTop: 10 }}>No password is stored or shown. Sessions can be revoked by suspending the account.</p>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Plan and payments</h3><Link href="/admin/payments" className="card-link">Ledger</Link></div>
            <div className="card-body">
              <div className="between" style={{ marginBottom: 10 }}>
                <span className="strong">{sub ? `Premium (${sub.planVersion})` : "Free"}</span>
                {sub ? <span className="badge badge-green">until {dateLabel(sub.endAt)}</span> : <span className="badge badge-gray">no subscription</span>}
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {orders.map((o) => (
                  <div key={o.id} className="between small">
                    <span className="tnum">{o.id}</span>
                    <span>₹{inr(o.amountPaise / 100, 0)}</span>
                    <span className={`badge ${o.status === "paid" ? "badge-green" : "badge-gray"}`}>{o.status}</span>
                  </div>
                ))}
                {orders.length === 0 ? <span className="small muted">No orders.</span> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Activity</h3></div>
            <div className="card-body">
              <div className="kv">
                <div><dt>Alerts</dt><b>{alerts.length}</b></div>
                <div><dt>Paper transactions</dt><b>{txs.length}</b></div>
                <div><dt>AI checks today</dt><b>{Object.entries(db.aiUsage).filter(([k]) => k.startsWith(user.id)).reduce((s, [, v]) => s + v, 0)}</b></div>
                <div><dt>Audit entries</dt><b>{audit.length}</b></div>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><h3>Role and audit</h3><span className="hint">superadmin only for role edits</span></div>
            <div className="card-body">
              <div className="stack" style={{ gap: 7 }}>
                {audit.map((a) => (
                  <div key={a.id} className="small"><span className="strong">{a.action}</span><div className="xs faint">{a.at.slice(0, 16)} · {a.reason ?? "no reason"}</div></div>
                ))}
                {audit.length === 0 ? <p className="small muted">No audit entries.</p> : null}
              </div>
              <p className="help" style={{ marginTop: 10 }}>Every mutation records the actor, resource, reason and timestamp. An admin cannot grant a higher role to themselves.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

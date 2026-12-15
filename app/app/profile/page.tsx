import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { maskMobile, dateTimeLabel } from "@/lib/format";
import { ProfileForm, LogoutButton } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const activity = db.audit.filter((a) => a.actorId === user.id).slice(-6).reverse();
  const orders = db.orders.filter((o) => o.userId === user.id).slice(-3).reverse();

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>My profile</h1>
            <ModeBadge />
            <span className="badge badge-gray">{user.role}</span>
          </div>
          <p>Your identity, plan and recent account activity.</p>
        </div>
        <div className="head-actions">
          <LogoutButton />
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Identity</h3><span className="hint">role is read-only</span></div>
            <div className="card-body">
              <div className="row" style={{ gap: 12, marginBottom: 16 }}>
                <span className="avatar" style={{ width: 44, height: 44, fontSize: 15 }}>{user.name.slice(0, 2).toUpperCase()}</span>
                <div>
                  <div className="strong">{user.name}</div>
                  <div className="xs faint">Member since {user.createdAt.slice(0, 10)}</div>
                </div>
              </div>
              <ProfileForm name={user.name} />
              <div className="divider" />
              <div className="kv">
                <div><dt>Mobile</dt><b>{maskMobile(user.mobile)}</b></div>
                <div><dt>Email</dt><b>{user.email ?? "Not added"}</b></div>
                <div><dt>Role</dt><b>{user.role}</b></div>
              </div>
              <p className="help" style={{ marginTop: 10 }}>A changed contact needs verification before it replaces the old value. You cannot edit your own role or entitlement.</p>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Plan</h3><Link href="/app/plans" className="card-link">Manage</Link></div>
            <div className="card-body">
              <div className="between">
                <div>
                  <div className="strong">{ent.plan}</div>
                  <div className="xs faint">{sub ? `Active until ${dateTimeLabel(sub.endAt)}` : "No paid subscription"}</div>
                </div>
                <span className={`badge ${ent.premium ? "badge-amber" : "badge-gray"}`}>{ent.premium ? "Active" : "Free"}</span>
              </div>
              <div className="divider" />
              <div className="stack" style={{ gap: 6 }}>
                {orders.map((o) => (
                  <div key={o.id} className="between small"><span className="tnum">{o.id}</span><span className="badge badge-green">{o.status}</span></div>
                ))}
                {orders.length === 0 ? <span className="small muted">No orders.</span> : null}
              </div>
              <p className="help" style={{ marginTop: 10 }}>
                Order rows are the record of test checkouts. This demo account returns to the Free plan at each sign-in.
              </p>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Account activity</h3><span className="hint">audit trail</span></div>
            <div className="card-body">
              {activity.length ? (
                <div className="timeline">
                  {activity.map((a) => (
                    <div key={a.id} className="tl-item">
                      <div className="tl-dot gray" />
                      <div>
                        <div className="tl-title">{a.action}</div>
                        <div className="tl-meta">{a.at.slice(0, 10)} · {a.resourceId.slice(0, 18)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="small muted">No recorded activity yet.</p>
              )}
            </div>
          </div>

          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 6 }}>Referrals</h3>
            <p className="small muted">Your code is <strong>{user.referralCode}</strong>.</p>
            <Link href="/app/referrals" className="btn btn-sm btn-ghost" style={{ marginTop: 10 }}>Open referral page</Link>
          </div>

          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 6 }}>Support</h3>
            <p className="small muted">Account or data question? Write to support@example.com. Include your user id, not your OTP.</p>
            <Link href="/legal/privacy" className="btn btn-sm btn-ghost" style={{ marginTop: 10 }}>Privacy controls</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

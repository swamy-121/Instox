import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { CopyText } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";
import { dateLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReferralsPage() {
  const user = (await getSessionUser())!;
  const db = await readDb();
  const invited = db.users.filter((u) => u.referredBy === user.id);
  const link = `https://instox.example/r/${user.referralCode}`;

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Refer a friend</h1>
            <ModeBadge />
          </div>
          <p>Share your code. Attribution is recorded once and cannot be reassigned. This build pays no reward.</p>
        </div>
      </div>

      <div className="grid g3 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Invited</div><div className="stat-value">{invited.length}</div><div className="stat-sub muted">attributed accounts</div></div>
        <div className="card stat"><div className="stat-label">Reward status</div><div className="stat-value" style={{ fontSize: 16 }}>Disabled</div><div className="stat-sub muted">owner rule not configured</div></div>
        <div className="card stat"><div className="stat-label">Your code</div><div className="stat-value" style={{ fontSize: 18, letterSpacing: "0.06em" }}>{user.referralCode}</div><div className="stat-sub muted">single use per invitee</div></div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Share your link</h3></div>
            <div className="card-body">
              <div className="field">
                <label>Referral link</label>
                <div className="row" style={{ gap: 8 }}>
                  <input className="input" value={link} readOnly aria-label="Referral link" />
                  <CopyText text={link} />
                </div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <CopyText text={user.referralCode} label="Copy code" />
                <span className="badge badge-gray">No reward is promised</span>
              </div>
              <p className="help" style={{ marginTop: 10 }}>Self-referral and duplicate attribution are rejected and flagged for review.</p>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Invited accounts</h3><span className="hint">{invited.length}</span></div>
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Name</th><th>Joined</th><th>Status</th></tr></thead>
                <tbody>
                  {invited.map((u) => (
                    <tr key={u.id}>
                      <td className="small">{u.name.split(" ")[0]} {u.name.split(" ")[1]?.[0] ?? ""}.</td>
                      <td className="muted">{dateLabel(u.createdAt)}</td>
                      <td><span className="badge badge-green">Attributed</span></td>
                    </tr>
                  ))}
                  {invited.length === 0 ? <tr><td colSpan={3}><div className="empty" style={{ padding: 24 }}><h3>No invites yet</h3><p>Share your link to attribute a new account.</p></div></td></tr> : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card card-pad">
          <h3 style={{ fontSize: 13, marginBottom: 8 }}>Reward rules</h3>
          <ul className="small muted" style={{ display: "grid", gap: 8, paddingLeft: 16, listStyle: "disc", lineHeight: 1.65 }}>
            <li>Attribution is written once, at registration, and is immutable.</li>
            <li>Invitee names are masked on this page.</li>
            <li>No reward is issued until the owner configures a rule and approves it.</li>
            <li>The reward ledger is idempotent: one entry per rule and attribution.</li>
          </ul>
          <div className="alertbar warn" style={{ marginTop: 12 }}>
            Referral rewards are disabled in this build. Nothing on this page is a promise of payment.
          </div>
        </div>
      </div>
    </div>
  );
}

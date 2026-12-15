import { readDb } from "@/lib/store";
import { dateLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminReferrals() {
  const db = await readDb();
  const attributed = db.users.filter((u) => u.referredBy);
  const flags = attributed.filter((u) => u.referredBy === u.id).length;

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Referral operations</h1>
          <p>Attribution is immutable. Rewards stay disabled until a rule is configured and approved.</p>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Attributed</div><div className="stat-value">{attributed.length}</div><div className="stat-sub muted">accounts with a referrer</div></div>
        <div className="card stat"><div className="stat-label">Referrers</div><div className="stat-value">{new Set(attributed.map((u) => u.referredBy)).size}</div><div className="stat-sub muted">distinct codes used</div></div>
        <div className="card stat"><div className="stat-label">Fraud flags</div><div className="stat-value">{flags}</div><div className="stat-sub muted">self-referrals detected</div></div>
        <div className="card stat"><div className="stat-label">Reward ledger</div><div className="stat-value" style={{ fontSize: 15 }}>Disabled</div><div className="stat-sub muted">no rule configured</div></div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Attribution list</h3><span className="hint">{attributed.length} {attributed.length === 1 ? "row" : "rows"}</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Invitee</th><th>Referrer</th><th>Code</th><th>Joined</th><th>Review</th></tr></thead>
            <tbody>
              {attributed.map((u) => {
                const ref = db.users.find((x) => x.id === u.referredBy);
                return (
                  <tr key={u.id}>
                    <td className="small">{u.name.split(" ")[0]} {u.name.split(" ")[1]?.[0] ?? ""}.</td>
                    <td className="small">{ref?.name ?? "—"}</td>
                    <td className="muted tnum">{ref?.referralCode ?? "—"}</td>
                    <td className="muted">{dateLabel(u.createdAt)}</td>
                    <td><span className="badge badge-amber">Pending rule</span></td>
                  </tr>
                );
              })}
              {attributed.length === 0 ? <tr><td colSpan={5}><div className="empty"><p>No attributed accounts.</p></div></td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {attributed.map((u) => {
            const ref = db.users.find((x) => x.id === u.referredBy);
            return (
              <div key={u.id} className="tipcard">
                <div className="between">
                  <div>
                    <div className="sym">{u.name.split(" ")[0]} {u.name.split(" ")[1]?.[0] ?? ""}.</div>
                    <div className="sym-sub">joined {dateLabel(u.createdAt)}</div>
                  </div>
                  <span className="badge badge-amber">Pending rule</span>
                </div>
                <div className="kv">
                  <div><dt>Referrer</dt><b>{ref?.name ?? "—"}</b></div>
                  <div><dt>Code</dt><b>{ref?.referralCode ?? "—"}</b></div>
                </div>
              </div>
            );
          })}
          {attributed.length === 0 ? <div className="empty"><p>No attributed accounts.</p></div> : null}
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">Rewards require a configured rule and a recorded approval. No reward is shown as earned before then.</p>
        </div>
      </div>
    </div>
  );
}

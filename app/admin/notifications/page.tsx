import { readDb } from "@/lib/store";
import { TestSend } from "@/components/client/admin";

export const dynamic = "force-dynamic";

const TEMPLATES = [
  ["Tip entry alert", "Followers of the idea", "Push + in-app", "Draft"],
  ["Target reached", "Followers of the idea", "Push + in-app", "Draft"],
  ["Weekly research summary", "Consented users", "Email", "Draft"],
  ["New premium feature", "All consented", "In-app", "Draft"],
];

export default async function NotificationsPage() {
  const db = await readDb();
  const optedIn = db.users.length - 1; // fixture consent count, one account opted out
  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Notification centre</h1>
          <p>Opt-in audiences only. Bulk sends need approval; the test button reaches staff accounts only.</p>
        </div>
        <div className="head-actions"><TestSend /></div>
      </div>

      <div className="grid g3 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Consent count</div><div className="stat-value">{optedIn}</div><div className="stat-sub muted">of {db.users.length} accounts</div></div>
        <div className="card stat"><div className="stat-label">Push delivery</div><div className="stat-value" style={{ fontSize: 15 }}>Disabled</div><div className="stat-sub muted">VAPID keys missing</div></div>
        <div className="card stat"><div className="stat-label">Queued</div><div className="stat-value">0</div><div className="stat-sub muted">outbox empty</div></div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Templates</h3><span className="hint">draft only</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Template</th><th>Audience</th><th>Channel</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {TEMPLATES.map((r) => (
                <tr key={r[0]}>
                  <td className="small strong">{r[0]}</td>
                  <td className="muted">{r[1]}</td>
                  <td className="muted">{r[2]}</td>
                  <td><span className="badge badge-gray">{r[3]}</span></td>
                  <td className="num"><button className="btn btn-ghost btn-sm" disabled title="Bulk send requires approval">Schedule</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {TEMPLATES.map((r) => (
            <div key={r[0]} className="tipcard">
              <div className="between">
                <span className="small strong">{r[0]}</span>
                <span className="badge badge-gray">{r[3]}</span>
              </div>
              <div className="kv">
                <div><dt>Audience</dt><b>{r[1]}</b></div>
                <div><dt>Channel</dt><b>{r[2]}</b></div>
              </div>
            </div>
          ))}
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">
            Opted-out users are excluded from every audience. A delivered notification is not sent twice on retry. Preview
            is mandatory before dispatch.
          </p>
        </div>
      </div>
    </div>
  );
}

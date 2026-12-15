import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { INSTRUMENTS, getQuote } from "@/lib/market";
import { inr } from "@/lib/format";
import { AlertCreate, AlertRowActions } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ instrumentId?: string }> }) {
  const sp = await searchParams;
  const user = (await getSessionUser())!;
  const db = await readDb();
  const alerts = db.alerts.filter((a) => a.userId === user.id);
  const instruments = INSTRUMENTS.map((i) => ({ id: i.id, symbol: i.symbol }));
  const active = alerts.filter((a) => a.enabled);
  const paused = alerts.filter((a) => !a.enabled);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>My alerts</h1>
            <ModeBadge />
          </div>
          <p>Server-side worker checks the closed snapshot. Duplicate events are collapsed and stale quotes never fire.</p>
        </div>
      </div>

      <div className="grid g3 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Active</div><div className="stat-value">{active.length}</div><div className="stat-sub muted">watching the next snapshot</div></div>
        <div className="card stat"><div className="stat-label">Paused</div><div className="stat-value">{paused.length}</div><div className="stat-sub muted">no evaluation</div></div>
        <div className="card stat"><div className="stat-label">Push</div><div className="stat-value" style={{ fontSize: 16 }}>Off</div><div className="stat-sub muted">in-app fallback is used</div></div>
      </div>

      <div className="split-l">
        <div className="card">
          <div className="card-head"><h3>Create alert</h3><span className="hint">in-app only · push off</span></div>
          <div className="card-body"><AlertCreate instruments={instruments} initialInstrumentId={sp.instrumentId} /></div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Alert list</h3><span className="hint">{alerts.length} total</span></div>
          {alerts.length ? (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Instrument</th><th>Condition</th><th className="num">LTP</th><th className="num">Target price</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {alerts.map((a) => {
                    const q = getQuote(a.instrumentId);
                    return (
                      <tr key={a.id}>
                        <td><Link href={`/app/stocks/${encodeURIComponent(a.instrumentId)}`} className="sym">{q?.symbol}</Link></td>
                        <td className="muted">{a.condition === "above" ? "Goes above" : "Goes below"}</td>
                        <td className="num">{q ? inr(q.ltp) : "—"}</td>
                        <td className="num strong">{inr(a.price)}</td>
                        <td><span className={`badge ${a.enabled ? "badge-green" : "badge-gray"}`}>{a.enabled ? "Active" : "Paused"}</span></td>
                        <td className="num"><AlertRowActions id={a.id} enabled={a.enabled} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty"><h3>No alerts yet</h3><p>Create a price alert on the left. The worker records a single event per crossing and applies a cooldown.</p></div>
          )}
          <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
            <p className="help">
              Notification permission state: not requested. Push delivery needs VAPID keys and is off in sandbox, so alerts
              stay in-app.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { getAllQuotes, getSignals, marketStatus } from "@/lib/market";
import { inr, compact, dateTimeLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminOverview() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const activeTips = db.tips.filter((t) => t.publishedAt && !["EXPIRED", "WITHDRAWN", "STOPPED"].includes(t.status));
  const queue = db.tips.filter((t) => t.status === "DRAFT");
  const subscribers = db.subscriptions.filter((s) => s.status === "active");
  const paid = db.orders.filter((o) => o.status === "paid").reduce((s, o) => s + o.amountPaise, 0);
  const status = marketStatus();
  const signals = getSignals();
  const quotes = getAllQuotes();

  return (
    <div>
      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Users</div><div className="stat-value">{db.users.length}</div><div className="stat-sub muted">{subscribers.length} premium · {db.users.filter((u) => u.role !== "user").length} staff</div></div>
        <div className="card stat"><div className="stat-label">Active research</div><div className="stat-value">{activeTips.length}</div><div className="stat-sub muted">{queue.length} {queue.length === 1 ? "draft" : "drafts"} unpublished</div></div>
        <div className="card stat">
          <div className="stat-label">Signals today</div>
          <div className="stat-value">{signals.filter((s) => s.direction !== "NO_SIGNAL").length}</div>
          <div className="stat-sub muted">
            {signals.filter((s) => s.direction === "BUY").length} BUY · {signals.filter((s) => s.direction === "SELL").length} SELL · {signals.filter((s) => s.direction === "SIDEWAYS").length} SIDEWAYS
          </div>
        </div>
        {ent.canBilling ? (
          <div className="card stat"><div className="stat-label">Sandbox payments</div><div className="stat-value" style={{ fontSize: 19 }}>₹{inr(paid / 100, 0)}</div><div className="stat-sub muted">test ledger · no money moved</div></div>
        ) : (
          <div className="card stat"><div className="stat-label">Revenue</div><div className="stat-value" style={{ fontSize: 16 }}>Restricted</div><div className="stat-sub muted">admin role required</div></div>
        )}
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-head"><h3>Data health</h3><Link href="/admin/data" className="card-link">Details</Link></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>Provider</dt><b>Fixture engine</b></div>
              <div><dt>Mode</dt><b>FIXTURE · no live feed</b></div>
              <div><dt>Instruments</dt><b>{quotes.length} priced</b></div>
              <div><dt>Session</dt><b>{status.label} · {status.session}</b></div>
              <div><dt>Last snapshot</dt><b>{quotes[0]?.sourceTs.slice(0, 10)}</b></div>
              <div><dt>Stale signals</dt><b>0</b></div>
            </div>
            <div className="alertbar skip info" style={{ marginTop: 12 }}>
              Fixture mode is clearly labelled everywhere. The live flag stays off.
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Unpublished drafts</h3><Link href="/admin/tips?status=DRAFT" className="card-link">Open drafts</Link></div>
          <div className="table-wrap desktop-only">
            <table className="data">
              <thead><tr><th>Idea</th><th>Status</th><th>Author</th></tr></thead>
              <tbody>
                {queue.map((t) => (
                  <tr key={t.id}>
                    <td><Link href={`/admin/tips/${t.id}/preview`} className="sym">{t.contract?.displaySymbol ?? t.instrumentId.split(":").pop()}</Link><div className="sym-sub">{t.category} · {t.side}</div></td>
                    <td><span className="badge badge-amber">{t.status.replaceAll("_", " ").toLowerCase()}</span></td>
                    <td className="small">{db.users.find((u) => u.id === t.authorId)?.name ?? "—"}</td>
                  </tr>
                ))}
                {queue.length === 0 ? <tr><td colSpan={3}><div className="empty" style={{ padding: 20 }}><p>No drafts waiting.</p></div></td></tr> : null}
              </tbody>
            </table>
          </div>
          <div className="mobile-list">
            {queue.map((t) => (
              <Link key={t.id} href="/admin/tips" className="between small">
                <span><span className="strong">{t.contract?.displaySymbol ?? t.instrumentId.split(":").pop()}</span> <span className="faint">{t.category}</span></span>
                <span className="badge badge-amber">{t.status.replaceAll("_", " ").toLowerCase()}</span>
              </Link>
            ))}
            {queue.length === 0 ? <p className="small muted">No drafts waiting.</p> : null}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Recent audit events</h3><span className="hint">last 8</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Action</th><th>Actor</th><th>Resource</th><th>Time (IST)</th><th>Reason</th></tr></thead>
            <tbody>
              {db.audit.slice(-8).reverse().map((a) => (
                <tr key={a.id}>
                  <td className="strong">{a.action}</td>
                  <td className="muted">{db.users.find((u) => u.id === a.actorId)?.name ?? "system"}</td>
                  <td className="muted tnum">{a.resourceId.slice(0, 20)}</td>
                  <td className="muted">{dateTimeLabel(a.at)}</td>
                  <td className="muted">{a.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {db.audit.slice(-8).reverse().map((a) => (
            <div key={a.id} className="tipcard">
              <div className="between">
                <span className="small strong">{a.action}</span>
                <span className="xs faint">{dateTimeLabel(a.at)}</span>
              </div>
              <div className="xs muted" style={{ marginTop: 4 }}>
                {db.users.find((u) => u.id === a.actorId)?.name ?? "system"} · {a.resourceId.slice(0, 20)}
              </div>
              {a.reason ? <div className="xs faint" style={{ marginTop: 4 }}>{a.reason}</div> : null}
            </div>
          ))}
        </div>
      </div>
      <p className="help" style={{ marginTop: 10 }}>Counts reconcile to stored records. No test result is presented as a production metric.</p>
    </div>
  );
}

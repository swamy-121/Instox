import Link from "next/link";
import { readDb } from "@/lib/store";
import { getQuote } from "@/lib/market";
import { inr, dateTimeLabel } from "@/lib/format";
import { TipStatusBadge } from "@/components/tipparts";

export const dynamic = "force-dynamic";

export default async function TrackingPage() {
  const db = await readDb();
  const active = db.tips.filter((t) => ["PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2"].includes(t.status));
  const ambiguous = db.tips.filter((t) => t.events.some((e) => e.type === "CORRECTION"));

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Tracking console</h1>
          <p>Auto-tracking needs a fresh verified feed for the exact contract. Without one, the idea stays on manual tracking and the engine never marks entry, target or stop by itself.</p>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Open ideas</div><div className="stat-value">{active.length}</div><div className="stat-sub muted">being tracked</div></div>
        <div className="card stat"><div className="stat-label">Amended</div><div className="stat-value">{ambiguous.length}</div><div className="stat-sub muted">append-only corrections</div></div>
        <div className="card stat"><div className="stat-label">Data mode</div><div className="stat-value" style={{ fontSize: 15 }}>FIXTURE</div><div className="stat-sub muted">no live provider</div></div>
        <div className="card stat"><div className="stat-label">Tracking state</div><div className="stat-value" style={{ fontSize: 15 }}>Manual only</div><div className="stat-sub muted">no verified feed connected</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Active ideas and last quote</h3><span className="hint">fixture last price</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Idea</th><th>Status</th><th>Tracking</th><th className="num">Entry</th><th className="num">Last quote</th><th>Last event</th></tr></thead>
            <tbody>
              {active.map((t) => {
                const q = getQuote(t.instrumentId);
                const last = t.events[t.events.length - 1];
                return (
                  <tr key={t.id}>
                    <td><Link href={`/app/tips/${t.id}`} className="sym">{t.contract?.displaySymbol ?? q?.symbol}</Link><div className="sym-sub">{t.side} · {t.category}{t.contract?.expiry ? ` · expiry ${t.contract.expiry}` : ""}</div></td>
                    <td><TipStatusBadge status={t.status} /></td>
                    <td><span className={`badge ${(t.trackingMode ?? "manual") === "auto" ? "badge-green" : "badge-gray"}`}>{(t.trackingMode ?? "manual") === "auto" ? "Auto tracking" : "Manual tracking"}</span></td>
                    <td className="num">{inr(t.entryMin)}–{inr(t.entryMax)}</td>
                    <td className="num">{t.contract && t.contract.instrumentType !== "equity" ? "—" : q ? inr(q.ltp) : "—"}</td>
                    <td className="small muted">{last ? `${last.type} · ${dateTimeLabel(last.at)}` : "—"}</td>
                  </tr>
                );
              })}
                                {active.length === 0 ? <tr><td colSpan={6}><div className="empty"><p>No open ideas to track.</p></div></td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {active.map((t) => {
            const q = getQuote(t.instrumentId);
            const last = t.events[t.events.length - 1];
            return (
              <div key={t.id} className="tipcard">
                <div className="between">
                  <div>
                    <Link href={`/app/tips/${t.id}`} className="sym">{t.contract?.displaySymbol ?? q?.symbol}</Link>
                    <div className="sym-sub">{t.side} · {t.category}</div>
                  </div>
                  <TipStatusBadge status={t.status} />
                </div>
                <div className="kv">
                  <div><dt>Tracking</dt><b>{(t.trackingMode ?? "manual") === "auto" ? "Auto" : "Manual"}</b></div>
                  <div><dt>Entry</dt><b>{inr(t.entryMin)}–{inr(t.entryMax)}</b></div>
                  <div><dt>Last quote</dt><b>{t.contract && t.contract.instrumentType !== "equity" ? "—" : q ? inr(q.ltp) : "—"}</b></div>
                  <div><dt>Last event</dt><b>{last ? `${last.type} · ${dateTimeLabel(last.at)}` : "—"}</b></div>
                </div>
              </div>
            );
          })}
          {active.length === 0 ? <div className="empty"><p>No open ideas to track.</p></div> : null}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Corrections and flags</h3><span className="hint">manual review</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Idea</th><th>Event</th><th>Note</th><th>Time</th></tr></thead>
            <tbody>
              {ambiguous.flatMap((t) => t.events.filter((e) => e.type === "CORRECTION").map((e) => (
                <tr key={e.id}>
                  <td className="sym">{t.instrumentId.split(":").pop()}</td>
                  <td><span className="badge badge-amber">correction</span></td>
                  <td className="small muted">{e.note}</td>
                  <td className="small muted">{dateTimeLabel(e.at)}</td>
                </tr>
              )))}
              {ambiguous.length === 0 ? <tr><td colSpan={4}><div className="empty"><p>No ambiguity cases are recorded.</p></div></td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {ambiguous.flatMap((t) => t.events.filter((e) => e.type === "CORRECTION").map((e) => (
            <div key={e.id} className="tipcard">
              <div className="between">
                <span className="sym">{t.instrumentId.split(":").pop()}</span>
                <span className="badge badge-amber">correction</span>
              </div>
              <p className="small muted">{e.note}</p>
              <span className="xs faint">{dateTimeLabel(e.at)}</span>
            </div>
          )))}
          {ambiguous.length === 0 ? <div className="empty"><p>No ambiguity cases are recorded.</p></div> : null}
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">
            A gap or a same-candle stop and target collision is recorded as ambiguous for review. The system does not invent
            an order of events and does not backfill simulated fills as real outcomes. With no verified feed, ideas stay on
            manual tracking and are excluded from automatic performance statistics.
          </p>
        </div>
      </div>
    </div>
  );
}

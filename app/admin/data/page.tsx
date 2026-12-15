import { getAllQuotes, getSignals, marketStatus } from "@/lib/market";

export const dynamic = "force-dynamic";

const JOBS = [
  ["Ingest quotes", "IDLE", 0],
  ["Build candles", "IDLE", 0],
  ["Run Pulse scan", "IDLE", 0],
  ["Track tip events", "PAUSED", 0],
  ["Expire subscriptions", "IDLE", 0],
];

export default async function DataHealthPage() {
  const quotes = getAllQuotes();
  const signals = getSignals();
  const status = marketStatus();

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Market data engine</h1>
          <p>Provider health, freshness and coverage. Fixture mode is labelled, never shown as live.</p>
        </div>
      </div>

      <div className="grid g4 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Provider</div><div className="stat-value" style={{ fontSize: 15 }}>Fixture engine</div><div className="stat-sub muted">no external calls</div></div>
        <div className="card stat"><div className="stat-label">Mode</div><div className="stat-value" style={{ fontSize: 15 }}>FIXTURE</div><div className="stat-sub muted">live flag off</div></div>
        <div className="card stat"><div className="stat-label">Coverage</div><div className="stat-value">{quotes.length}</div><div className="stat-sub muted">priced instruments</div></div>
        <div className="card stat"><div className="stat-label">Session</div><div className="stat-value" style={{ fontSize: 15 }}>{status.label}</div><div className="stat-sub muted">{status.session}</div></div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-head"><h3>Freshness and latency</h3><span className="badge badge-gray">fixture</span></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>Quote age SLA</dt><b>60s during session (proposed)</b></div>
              <div><dt>Chain age SLA</dt><b>180s (proposed)</b></div>
              <div><dt>Last snapshot</dt><b>{quotes[0]?.sourceTs.slice(0, 10)}</b></div>
              <div><dt>Signals suppressed as stale</dt><b>0</b></div>
              <div><dt>Signals produced</dt><b>{signals.filter((s) => s.direction !== "NO_SIGNAL").length}</b></div>
            </div>
            <div className="alertbar info" style={{ marginTop: 12 }}>
              A provider outage during session would show DEGRADED, not a false green. Circuit breaker, backoff and rate caps
              are specified in the blueprint.
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Job queue</h3><span className="hint">worker not deployed</span></div>
          <div className="table-wrap desktop-only">
            <table className="data">
              <thead><tr><th>Job</th><th>Status</th><th className="num">Errors</th><th>Next run</th></tr></thead>
              <tbody>
                {JOBS.map(([name, st, err]) => (
                  <tr key={String(name)}>
                    <td className="small strong">{name}</td>
                    <td><span className={`badge ${st === "PAUSED" ? "badge-amber" : "badge-gray"}`}>{st}</span></td>
                    <td className="num">{err}</td>
                    <td className="muted">on demand</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-list">
            {JOBS.map(([name, st, err]) => (
              <div key={String(name)} className="tipcard">
                <div className="between">
                  <span className="small strong">{name}</span>
                  <span className={`badge ${st === "PAUSED" ? "badge-amber" : "badge-gray"}`}>{st}</span>
                </div>
                <div className="kv">
                  <div><dt>Errors</dt><b>{err}</b></div>
                  <div><dt>Next run</dt><b>on demand</b></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <h3 style={{ fontSize: 13, marginBottom: 8 }}>Provider adapter settings</h3>
        <div className="kv">
          <div><dt>Provider id</dt><b>fixture</b></div>
          <div><dt>API key</dt><b>•••••••• (not configured)</b></div>
          <div><dt>Entitlement</dt><b>Synthetic data only</b></div>
          <div><dt>Rate limit</dt><b>Not applicable</b></div>
        </div>
        <p className="help" style={{ marginTop: 10 }}>Secrets are never returned by the API. A licensed provider requires owner approval and a contract check before enabling.</p>
      </div>
    </div>
  );
}

import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { istDateKey } from "@/lib/market";

export const dynamic = "force-dynamic";

export default async function AiConfigPage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const today = Object.entries(db.aiUsage).filter(([k]) => k.includes(istDateKey()));
  const calls = today.reduce((s, [, v]) => s + v, 0);

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>AI configuration</h1>
          <p>Deterministic mode is the default. No model provider is connected in this build.</p>
        </div>
      </div>

      <div className="grid g3 stats" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="stat-label">Mode</div><div className="stat-value" style={{ fontSize: 15 }}>Deterministic</div><div className="stat-sub muted">template + computed facts</div></div>
        <div className="card stat"><div className="stat-label">Calls today</div><div className="stat-value">{calls}</div><div className="stat-sub muted">per-user quota, IST day</div></div>
        <div className="card stat"><div className="stat-label">Provider key</div><div className="stat-value" style={{ fontSize: 15 }}>Not set</div><div className="stat-sub muted">optional LLM gateway</div></div>
      </div>

      <div className="split">
        <div className="card">
          <div className="card-head"><h3>Settings</h3><span className="badge badge-gray">{ent.canBilling ? "admin" : "read-only"}</span></div>
          <div className="card-body">
            <div className="field">
              <label>Provider</label>
              <select className="input" disabled defaultValue="deterministic">
                <option value="deterministic">Deterministic (built in)</option>
                <option value="llm">LLM gateway (not configured)</option>
              </select>
            </div>
            <div className="field-row">
              <div className="field"><label>Free daily limit</label><input className="input" defaultValue={3} disabled /></div>
              <div className="field"><label>Premium daily limit</label><input className="input" defaultValue={25} disabled /></div>
            </div>
            <div className="form-note">
              The gateway may only call approved read-only market tools. Broker order tools are never exposed. Prompt and
              model versions are logged with evidence IDs.
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Safety controls</h3></div>
          <div className="card-body">
            <ul className="small muted" style={{ display: "grid", gap: 8, paddingLeft: 16, listStyle: "disc", lineHeight: 1.6 }}>
              <li>Refuses return guarantees and personal buy/sell directives.</li>
              <li>Treats news text and model output as untrusted input.</li>
              <li>Returns "data unavailable" instead of a fabricated price.</li>
              <li>Quota is atomic per user and feature for the IST date.</li>
              <li>No secrets or PII are logged or returned.</li>
            </ul>
            <div className="alertbar warn" style={{ marginTop: 12 }}>
              Disabling AI makes every surface show a clear deterministic fallback. It never breaks a screen.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

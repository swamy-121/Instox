import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { IntegrationActions, IntegrationForm } from "@/components/client/admin";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = { market: "Market data", push: "Push notifications", other: "Other" };
const PLATFORM_LABEL: Record<string, string> = { android: "Android", ios: "iPhone / iPad", web: "Web", other: "Other" };

function when(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = (await getSessionUser())!;
  const sp = await searchParams;
  const tab = sp.tab === "push" ? "push" : "keys";

  if (me.role !== "superadmin") {
    return (
      <div className="card card-pad" style={{ padding: 36, textAlign: "center" }}>
        <span className="badge badge-gray">Restricted</span>
        <h2 style={{ fontSize: 16, margin: "10px 0 6px" }}>Provider keys need the Owner Admin</h2>
        <p className="small muted">Staff cannot read or change provider credentials. This is enforced on the server.</p>
      </div>
    );
  }

  const db = await readDb();
  const rows = (db.integrations ?? []).map((i) => ({
    id: i.id,
    provider: i.provider,
    label: i.label,
    kind: i.kind ?? "other",
    keyLast4: i.keyLast4,
    hasSecret: !!i.secretCipher,
    active: i.active,
    updatedAt: i.updatedAt,
    updatedBy: i.updatedBy,
  }));
  const names = new Map(db.users.map((u) => [u.id, u.name]));
  const activeKeys = rows.filter((r) => r.active).length;

  const devices = (db.devices ?? [])
    .slice()
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
    .map((d) => ({
      id: d.id,
      userName: names.get(d.userId) ?? d.userId,
      platform: d.platform,
      appVersion: d.appVersion,
      hasPushToken: !!d.pushToken,
      pushTokenLast4: d.pushToken ? d.pushToken.slice(-4) : null,
      createdAt: d.createdAt,
      lastSeenAt: d.lastSeenAt,
    }));
  const withToken = devices.filter((d) => d.hasPushToken).length;
  const pushKeyOn = rows.some((r) => r.kind === "push" && r.active);
  const flagOn = db.settings.flags.push === true;
  const checklist = [
    {
      title: "Push provider key (for example Firebase Cloud Messaging)",
      done: pushKeyOn,
      detail: pushKeyOn
        ? "An active key for push notifications is saved in Provider keys."
        : "Add a key in Provider keys and set “Used for” to Push notifications.",
    },
    {
      title: "At least one device with a push token",
      done: withToken > 0,
      detail:
        withToken > 0
          ? `${withToken} device${withToken === 1 ? "" : "s"} can receive push.`
          : "No device has a push token yet. The Android build needs a Firebase project and google-services.json, and the app needs a push token call.",
    },
    {
      title: "Push feature flag is on",
      done: flagOn,
      detail: flagOn ? "Push is switched on in System settings." : "Turn on the push flag in System settings after the steps above are done.",
    },
    {
      title: "Server send job",
      done: false,
      detail: "Not built yet. A scheduled worker is needed to call the push provider when an idea or an alert fires.",
    },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const canPushNow = doneCount === checklist.length;

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Integrations</h1>
          <p>Provider keys, app devices and the steps needed before real push notifications can be sent.</p>
        </div>
      </div>

      <div className="chips" style={{ marginBottom: 16 }}>
        <Link href="/admin/integrations" className={`chip ${tab === "keys" ? "active" : ""}`}>Provider keys ({rows.length})</Link>
        <Link href="/admin/integrations?tab=push" className={`chip ${tab === "push" ? "active" : ""}`}>Devices &amp; app push</Link>
      </div>

      {tab === "keys" ? (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-head">
              <h3>Saved keys</h3>
              <span className="hint">Owner Admin only · every change is audited · {activeKeys} on</span>
            </div>
            <div className="table-wrap desktop-only">
              <table className="data">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Label</th>
                    <th>Used for</th>
                    <th>Key</th>
                    <th>Secret</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="sym">{r.provider}</span>
                        <div className="sym-sub">{r.id}</div>
                      </td>
                      <td className="small">{r.label}</td>
                      <td className="small">{KIND_LABEL[r.kind] ?? r.kind}</td>
                      <td className="small tnum">•••• {r.keyLast4}</td>
                      <td className="small">{r.hasSecret ? "Saved" : "Not set"}</td>
                      <td>
                        <span className={`badge ${r.active ? "badge-green" : "badge-gray"}`}>{r.active ? "On" : "Off"}</span>
                      </td>
                      <td className="small muted">
                        {new Date(r.updatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                        <div className="sym-sub">{names.get(r.updatedBy) ?? r.updatedBy}</div>
                      </td>
                      <td className="num">
                        <IntegrationActions row={r} />
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <div className="empty">
                          <h3>No provider keys yet</h3>
                          <p>Add a key below. The app reads market data through the server, so a key never reaches a phone.</p>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="mobile-list">
              {rows.map((r) => (
                <div key={r.id} className="tipcard">
                  <div className="between">
                    <div>
                      <div className="sym">{r.provider}</div>
                      <div className="sym-sub">{r.label} · {KIND_LABEL[r.kind] ?? r.kind}</div>
                    </div>
                    <span className={`badge ${r.active ? "badge-green" : "badge-gray"}`}>{r.active ? "On" : "Off"}</span>
                  </div>
                  <div className="kv">
                    <div><dt>Key</dt><b>•••• {r.keyLast4}</b></div>
                    <div><dt>Secret</dt><b>{r.hasSecret ? "Saved" : "Not set"}</b></div>
                    <div><dt>Updated</dt><b>{new Date(r.updatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</b></div>
                  </div>
                  <IntegrationActions row={r} />
                </div>
              ))}
              {rows.length === 0 ? (
                <div className="empty">
                  <h3>No provider keys yet</h3>
                  <p>Add a key below. The app reads market data through the server, so a key never reaches a phone.</p>
                </div>
              ) : null}
            </div>
          </div>

          <IntegrationForm />
          <p className="help" style={{ marginTop: 10 }}>
            A saved key does not start a feed by itself. The server uses it only for the provider you name, and a contract
            stays on manual tracking until its provider mapping is verified. For push notifications, set “Used for” to Push
            notifications and check the Devices &amp; app push tab.
          </p>
        </>
      ) : (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-head">
              <h3>Real push notifications</h3>
              <span className="hint">{doneCount} of {checklist.length} steps done</span>
            </div>
            <div className="card-body">
              <div className={`alertbar ${canPushNow ? "good" : "warn"}`} style={{ marginBottom: 12 }}>
                {canPushNow
                  ? "Every step is done. Real push can now be switched on for the app."
                  : "Real push cannot start yet. The app uses a local check every 15 minutes until the steps below are done."}
              </div>
              <div className="stack" style={{ gap: 8 }}>
                {checklist.map((c, i) => (
                  <div key={c.title} className="between" style={{ alignItems: "flex-start", gap: 10, padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="small strong">{i + 1}. {c.title}</div>
                      <div className="xs faint" style={{ marginTop: 2 }}>{c.detail}</div>
                    </div>
                    <span className={`badge ${c.done ? "badge-green" : "badge-amber"}`}>{c.done ? "Done" : "Not yet"}</span>
                  </div>
                ))}
              </div>
              <p className="help" style={{ marginTop: 12 }}>
                The app already registers each signed-in device below. It does not collect a push token in this build, so
                the second step stays open until a Firebase project is connected to the Android build.
              </p>
            </div>
          </div>

          <div className="grid g4" style={{ marginBottom: 16 }}>
            <div className="card stat"><div className="stat-label">Devices</div><div className="stat-value">{devices.length}</div><div className="stat-sub muted">{devices.length === 0 ? "none signed in yet" : "signed in to the app"}</div></div>
            <div className="card stat"><div className="stat-label">Android</div><div className="stat-value">{devices.filter((d) => d.platform === "android").length}</div><div className="stat-sub muted">phones</div></div>
            <div className="card stat"><div className="stat-label">iPhone / iPad</div><div className="stat-value">{devices.filter((d) => d.platform === "ios").length}</div><div className="stat-sub muted">not built yet</div></div>
            <div className="card stat"><div className="stat-label">With push token</div><div className="stat-value">{withToken}</div><div className="stat-sub muted">{withToken === 0 ? "push not active in the app" : "ready to receive"}</div></div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>App devices</h3>
              <span className="hint">up to 10 per account · tokens are masked</span>
            </div>
            <div className="table-wrap desktop-only">
              <table className="data">
                <thead>
                  <tr><th>Account</th><th>Device</th><th>App version</th><th>Push token</th><th>First seen</th><th>Last seen</th></tr>
                </thead>
                <tbody>
                  {devices.map((d) => (
                    <tr key={d.id}>
                      <td className="small strong">{d.userName}</td>
                      <td className="small">{PLATFORM_LABEL[d.platform] ?? d.platform}</td>
                      <td className="small tnum">{d.appVersion}</td>
                      <td className="small">{d.hasPushToken ? <span className="tnum">•••• {d.pushTokenLast4}</span> : <span className="muted">No push token</span>}</td>
                      <td className="small muted">{when(d.createdAt)}</td>
                      <td className="small muted">{when(d.lastSeenAt)}</td>
                    </tr>
                  ))}
                  {devices.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <div className="empty">
                          <h3>No app device yet</h3>
                          <p>A phone appears here after it signs in to the Flutter app. Push needs a device with a push token.</p>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="mobile-list">
              {devices.map((d) => (
                <div key={d.id} className="tipcard">
                  <div className="between">
                    <div>
                      <div className="sym">{d.userName}</div>
                      <div className="sym-sub">{PLATFORM_LABEL[d.platform] ?? d.platform} · app {d.appVersion}</div>
                    </div>
                    <span className={`badge ${d.hasPushToken ? "badge-green" : "badge-gray"}`}>{d.hasPushToken ? `•••• ${d.pushTokenLast4}` : "No push token"}</span>
                  </div>
                  <div className="kv">
                    <div><dt>First seen</dt><b>{when(d.createdAt)}</b></div>
                    <div><dt>Last seen</dt><b>{when(d.lastSeenAt)}</b></div>
                  </div>
                </div>
              ))}
              {devices.length === 0 ? (
                <div className="empty">
                  <h3>No app device yet</h3>
                  <p>A phone appears here after it signs in to the Flutter app. Push needs a device with a push token.</p>
                </div>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

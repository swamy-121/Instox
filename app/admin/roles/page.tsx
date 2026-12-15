import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { dateLabel } from "@/lib/format";
import { PublishPermissionToggle } from "@/components/client/admin";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const me = (await getSessionUser())!;
  const db = await readDb();
  const staff = db.users.filter((u) => u.role !== "user");

  if (me.role !== "superadmin") {
    return (
      <div className="card card-pad" style={{ padding: 36, textAlign: "center" }}>
        <span className="badge badge-gray">Restricted</span>
        <h2 style={{ fontSize: 16, margin: "10px 0 6px" }}>Staff roles need the superadmin role</h2>
        <p className="small muted">Admins cannot change roles or promote themselves. This is enforced on the server.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Roles and permissions</h1>
          <p>Least privilege. Staff publication starts OFF. Only the Owner turns “Can publish research” on or off. The last superadmin cannot be removed.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Staff</h3><span className="hint">{staff.length} {staff.length === 1 ? "account" : "accounts"} · publishing changes are audited</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Can publish research</th><th>Joined</th><th>MFA</th></tr></thead>
            <tbody>
              {staff.map((u) => (
                <tr key={u.id}>
                  <td className="small strong">{u.name}</td>
                  <td className="muted small">{u.email ?? "—"}</td>
                  <td><span className={`badge ${u.role === "superadmin" ? "badge-amber" : "badge-blue"}`}>{u.role}</span></td>
                  <td>
                    <PublishPermissionToggle
                      userId={u.id}
                      name={u.name}
                      role={u.role}
                      canPublish={u.role === "superadmin" || u.canPublishTips === true}
                    />
                  </td>
                  <td className="muted">{dateLabel(u.createdAt)}</td>
                  <td><span className="badge badge-gray">Not enrolled</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {staff.map((u) => (
            <div key={u.id} className="tipcard">
              <div className="between">
                <div>
                  <div className="sym">{u.name}</div>
                  <div className="sym-sub">{u.email ?? "—"}</div>
                </div>
                <span className={`badge ${u.role === "superadmin" ? "badge-amber" : "badge-blue"}`}>{u.role}</span>
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className="xs faint">joined {dateLabel(u.createdAt)}</span>
                <span className="badge badge-gray">MFA not enrolled</span>
              </div>
              <PublishPermissionToggle
                userId={u.id}
                name={u.name}
                role={u.role}
                canPublish={u.role === "superadmin" || u.canPublishTips === true}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Permission matrix</h3><span className="hint">enforced server-side</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Capability</th><th>Moderator</th><th>Admin</th><th>Superadmin</th></tr></thead>
            <tbody>
              {[
                ["Draft research", "Yes", "Yes", "Yes"],
                ["Publish research directly (Owner grant)", "If granted", "If granted", "Yes"],
                ["Publish only own ideas", "Yes", "Yes", "Yes"],
                ["Manage instruments", "No", "No", "Yes"],
                ["Manage users and suspend", "No", "Yes", "Yes"],
                ["Billing and plans", "No", "Yes", "Yes"],
                ["Strategy versions", "No", "Yes", "Yes"],
                ["Change staff roles", "No", "No", "Yes"],
                ["Critical system flags", "No", "No", "Yes"],
              ].map((r) => (
                <tr key={r[0]}>
                  <td>{r[0]}</td>
                  {r.slice(1).map((v, i) => (
                    <td key={i}><span className={`badge ${v === "Yes" ? "badge-green" : "badge-gray"}`}>{v}</span></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {[
            ["Draft research", "Yes", "Yes", "Yes"],
            ["Publish research directly (Owner grant)", "If granted", "If granted", "Yes"],
            ["Publish only own ideas", "Yes", "Yes", "Yes"],
            ["Manage instruments", "No", "No", "Yes"],
            ["Manage users and suspend", "No", "Yes", "Yes"],
            ["Billing and plans", "No", "Yes", "Yes"],
            ["Strategy versions", "No", "Yes", "Yes"],
            ["Change staff roles", "No", "No", "Yes"],
            ["Critical system flags", "No", "No", "Yes"],
          ].map((r) => (
            <div key={r[0]} className="tipcard">
              <div className="small strong">{r[0]}</div>
              <div className="row wrap" style={{ gap: 6 }}>
                {["Moderator", "Admin", "Superadmin"].map((role, i) => (
                  <span key={role} className={`badge ${r[i + 1] === "Yes" ? "badge-green" : "badge-gray"}`}>{role}: {r[i + 1]}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">MFA is required for privileged roles in production. Session revocation takes effect on the next request.</p>
          <p className="help">With publication off, a staff member can still draft and edit their own ideas. They cannot publish them. Publishing permission does not grant billing, settings, staff management or control over another person&apos;s posts. The check runs on the server at publish time, so a revocation applies to an open session at once.</p>
        </div>
      </div>
    </div>
  );
}

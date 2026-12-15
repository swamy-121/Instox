import Link from "next/link";
import { readDb } from "@/lib/store";
import { maskMobile, dateLabel } from "@/lib/format";
import { getSessionUser } from "@/lib/auth";
import type { User } from "@/lib/store";

function PostTipsBadge({ user }: { user: User }) {
  if (user.role === "superadmin") return <span className="badge badge-amber">Can publish · always</span>;
  if (user.role === "user") return <span className="xs faint">Not staff</span>;
  return user.canPublishTips === false ? (
    <span className="badge badge-gray">Cannot publish</span>
  ) : (
    <span className="badge badge-green">Can publish</span>
  );
}

export const dynamic = "force-dynamic";

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; plan?: string }> }) {
  const sp = await searchParams;
  const db = await readDb();
  const me = (await getSessionUser())!;
  const q = (sp.q || "").toLowerCase();
  const subs = new Map(db.subscriptions.filter((s) => s.status === "active").map((s) => [s.userId, s]));
  const rows = db.users
    .filter((u) => (q ? u.name.toLowerCase().includes(q) || u.mobile.includes(q) : true))
    .filter((u) => (sp.role ? u.role === sp.role : true))
    .filter((u) => (sp.plan === "premium" ? subs.has(u.id) : sp.plan === "free" ? !subs.has(u.id) : true));

  return (
    <div>
      <div className="card" style={{ marginBottom: 14 }}>
        <form className="card-body" action="/admin/users">
          {sp.q || sp.role || sp.plan ? (
            <div className="between" style={{ marginBottom: 10 }}>
              <span className="badge badge-blue">Filtered: {rows.length} of {db.users.length}</span>
              <Link href="/admin/users" className="btn-link small">Clear all</Link>
            </div>
          ) : null}
          <div className="grid g4 stats" style={{ gap: 10 }}>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="au-q">Search</label>
              <input id="au-q" name="q" className="input" defaultValue={sp.q} placeholder="Name or mobile" />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="au-role">Role</label>
              <select id="au-role" name="role" className="input" defaultValue={sp.role ?? ""}>
                <option value="">All roles</option>
                <option value="user">User</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
                <option value="superadmin">Superadmin</option>
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="au-plan">Plan</label>
              <select id="au-plan" name="plan" className="input" defaultValue={sp.plan ?? ""}>
                <option value="">All plans</option>
                <option value="premium">Premium</option>
                <option value="free">Free</option>
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0, alignSelf: "end" }}><button className="btn">Apply filters</button></div>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-head"><h3>Users</h3><span className="hint">{rows.length} {rows.length === 1 ? "row" : "rows"} · PII masked</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Name</th><th>Mobile</th><th>Role</th><th>Can publish research</th><th>Plan</th><th>Status</th><th>Joined</th><th></th></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td><Link href={`/admin/users/${u.id}`} className="sym">{u.name}</Link><div className="sym-sub">{u.email ?? "no email"}</div></td>
                  <td className="tnum muted">{maskMobile(u.mobile)}</td>
                  <td><span className={`badge ${u.role === "user" ? "badge-gray" : "badge-blue"}`}>{u.role}</span></td>
                  <td><PostTipsBadge user={u} /></td>
                  <td>{subs.has(u.id) ? <span className="badge badge-amber">Premium</span> : <span className="badge badge-gray">Free</span>}</td>
                  <td><span className={`badge ${u.status === "active" ? "badge-green" : "badge-red"}`}>{u.status}</span></td>
                  <td className="muted">{dateLabel(u.createdAt)}</td>
                  <td className="num"><Link href={`/admin/users/${u.id}`} className="btn-link">Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mobile-list">
          {rows.map((u) => (
            <div key={u.id} className="tipcard">
              <div className="between">
                <div>
                  <Link href={`/admin/users/${u.id}`} className="sym">{u.name}</Link>
                  <div className="sym-sub">{u.email ?? "no email"} · {maskMobile(u.mobile)}</div>
                </div>
                <span className={`badge ${u.status === "active" ? "badge-green" : "badge-red"}`}>{u.status}</span>
              </div>
              <div className="row wrap" style={{ gap: 6 }}>
                <span className={`badge ${u.role === "user" ? "badge-gray" : "badge-blue"}`}>{u.role}</span>
                {subs.has(u.id) ? <span className="badge badge-amber">Premium</span> : <span className="badge badge-gray">Free</span>}
                <PostTipsBadge user={u} />
                <span className="xs faint">joined {dateLabel(u.createdAt)}</span>
              </div>
              <Link href={`/admin/users/${u.id}`} className="btn btn-ghost btn-sm">Open account</Link>
            </div>
          ))}
          {rows.length === 0 ? (
            <div className="empty">
              <h3>No users match</h3>
              <p>No account matches this search, role and plan. Clear the filters to see all {db.users.length} accounts.</p>
              <Link href="/admin/users" className="btn btn-sm">Clear filters</Link>
            </div>
          ) : null}
        </div>
        <div className="card-body" style={{ borderTop: "1px solid var(--border-soft)" }}>
          <p className="help">Export is limited to approved fields and is denied without the admin role. Signed-in staff: {me.name}.</p>
        </div>
      </div>
    </div>
  );
}

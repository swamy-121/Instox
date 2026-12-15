import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { AdminConsoleHead, AdminNav } from "@/components/client/admin";
import { Icon } from "@/components/icons";

const initials = (name: string) =>
  name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub, user.canPublishTips === true);
  if (!ent.staff) redirect("/app");

  return (
    <div style={{ minHeight: "100vh", background: "var(--canvas)" }}>
      <header className="topbar" style={{ position: "sticky" }}>
        <Link href="/app" className="brand" style={{ fontSize: 13 }}>
          <span className="brand-mark" style={{ width: 22, height: 22, fontSize: 11 }}>I</span>
          INSTOX
        </Link>
        <span className="badge badge-gray" style={{ marginLeft: 4 }}>ADMIN</span>
        <div className="topbar-right">
          <span className="badge badge-outline desktop-only">{user.role}</span>
          <Link href="/app" className="btn btn-ghost btn-sm" aria-label="Back to app">
            <Icon name="arrowLeft" size={13} /> <span className="desktop-only">Back to app</span>
          </Link>
          <span className="avatar">{initials(user.name)}</span>
        </div>
      </header>
      <div className="content">
        <AdminConsoleHead name={user.name} role={user.role} />
        <AdminNav role={user.role} />
        {children}
      </div>
    </div>
  );
}

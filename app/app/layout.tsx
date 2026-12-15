import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { BackLink, BottomNav, Sidebar } from "@/components/shell";
import { PwaBoot } from "@/components/pwa";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);

  return (
    <div className="shell">
      <PwaBoot />
      <Sidebar staff={ent.staff} role={user.role} />
      <div className="main">
        <header className="topbar">
          <Link href="/app" className="brand mobile-only" style={{ fontSize: 13 }}>
            <span className="brand-mark" style={{ width: 22, height: 22, fontSize: 11 }}>I</span>
            INSTOX
          </Link>
          <form action="/app/markets" className="search desktop-only" role="search">
            <Icon name="search" size={15} className="faint" />
            <input name="q" placeholder="Search a symbol or sector, then press Enter" aria-label="Search instruments" />
          </form>
          <div className="topbar-right">
            <span className={`badge ${ent.premium ? "badge-amber" : "badge-gray"}`}>{ent.plan}</span>
            <Link href="/app/alerts" className="icon-btn" aria-label="Alerts">
              <Icon name="bell" size={15} />
            </Link>
            <Link href="/app/profile" className="row" style={{ gap: 8 }} aria-label="Open profile">
              <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
              <span className="small strong desktop-only">{user.name.split(" ")[0]}</span>
            </Link>
          </div>
        </header>
        <main className="content">
          <BackLink />
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

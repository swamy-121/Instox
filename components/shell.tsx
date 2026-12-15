"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icon, IconName } from "./icons";

const main: { href: string; label: string; icon: IconName; badge?: string }[] = [
  { href: "/app", label: "Dashboard", icon: "home" },
  { href: "/app/markets", label: "Markets", icon: "markets" },
  { href: "/app/pulse", label: "Pulse", icon: "pulse" },
  { href: "/app/tips", label: "Research", icon: "tips" },
  { href: "/app/options/chain", label: "Options", icon: "options" },
  { href: "/app/ai", label: "Explain a setup", icon: "ai" },
  { href: "/app/watchlist", label: "Watchlist", icon: "watchlist" },
];

const account: { href: string; label: string; icon: IconName }[] = [
  { href: "/app/portfolio", label: "Paper portfolio", icon: "layers" },
  { href: "/app/alerts", label: "Alerts", icon: "bell" },
  { href: "/app/plans", label: "Plans & pricing", icon: "card" },
  { href: "/app/referrals", label: "Referrals", icon: "spark" },
  { href: "/app/profile", label: "Profile", icon: "profile" },
  { href: "/app/settings", label: "Settings", icon: "settings" },
];

function isActive(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ staff, role = "user" }: { staff: boolean; role?: string }) {
  const pathname = usePathname();
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <Link href="/app" className="brand">
        <span className="brand-mark">I</span>
        <span>INSTOX</span>
      </Link>
      <nav style={{ display: "grid", gap: 2, width: "100%" }}>
        {main.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} className={`nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.badge ? <em className="nav-badge">{item.badge}</em> : null}
            </Link>
          );
        })}
        <div className="nav-label">Account</div>
        {account.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link key={item.href} href={item.href} className={`nav-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {staff ? (
          <>
            <div className="nav-label">Operations</div>
            <Link
              href={role === "moderator" ? "/admin/tips" : "/admin"}
              className={`nav-item ${pathname.startsWith("/admin") ? "active" : ""}`}
              aria-current={pathname.startsWith("/admin") ? "page" : undefined}
            >
              <Icon name="shield" />
              <span>{role === "moderator" ? "Staff console" : "Admin console"}</span>
            </Link>
          </>
        ) : null}
      </nav>
      <div className="sidebar-foot">
        <Link href="/app/settings" className="nav-item" aria-current={pathname === "/app/settings" ? "page" : undefined}>
          <Icon name="help" />
          <span>Settings & help</span>
        </Link>
      </div>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const items: { href: string; label: string; icon: IconName }[] = [
    { href: "/app", label: "Home", icon: "home" },
    { href: "/app/markets", label: "Markets", icon: "markets" },
    { href: "/app/pulse", label: "Pulse", icon: "pulse" },
    { href: "/app/tips", label: "Research", icon: "tips" },
    { href: "/app/more", label: "More", icon: "layers" },
  ];
  return (
    <nav className="bottomnav" aria-label="Mobile navigation">
      {items.map((i) => {
        const active = isActive(pathname, i.href);
        return (
          <Link key={i.href} href={i.href} className={`bn-item ${active ? "active" : ""}`} aria-current={active ? "page" : undefined}>
            <Icon name={i.icon} />
            <span>{i.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function BackLink() {
  const pathname = usePathname();
  const router = useRouter();
  const parts = pathname.split("/").filter(Boolean);
  const nested = parts.length > 2;
  if (!nested) return null;
  const fallback = parts[1] === "admin" ? "/admin" : "/app";
  return (
    <button
      type="button"
      className="back-link"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      <span aria-hidden="true">←</span> Back
    </button>
  );
}

export function PwaRegister() {
  return (
    <div className="mobile-only" style={{ marginTop: 8 }}>
      <InstallButton />
    </div>
  );
}

function InstallButton() {
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={() => {
        if (typeof window !== "undefined" && "serviceWorker" in navigator) {
          navigator.serviceWorker.register("/sw.js").catch(() => undefined);
        }
        alert("On Android Chrome use the browser menu → Install app. On iPhone Safari use Share → Add to Home Screen.");
      }}
    >
      <Icon name="download" size={14} /> Install app
    </button>
  );
}

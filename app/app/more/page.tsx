import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor } from "@/lib/store";
import { Icon, IconName } from "@/components/icons";

export const dynamic = "force-dynamic";

const tools: { href: string; label: string; desc: string; icon: IconName }[] = [
  { href: "/app/options/chain", label: "Options desk", desc: "Chain, Greeks, OI and the CE/PE screener", icon: "options" },
  { href: "/app/ai", label: "Explain a setup", desc: "Rule-based answers on sample data", icon: "ai" },
  { href: "/app/watchlist", label: "Watchlist", desc: "Stocks you follow", icon: "watchlist" },
  { href: "/app/portfolio", label: "Paper portfolio", desc: "Simulated trades only", icon: "layers" },
  { href: "/app/alerts", label: "Alerts", desc: "Price thresholds on fixture quotes", icon: "bell" },
  { href: "/app/pulse/custom", label: "Custom scan", desc: "Typed rules with saved scans", icon: "pulse" },
  { href: "/app/tips/history", label: "Performance", desc: "Published idea outcomes", icon: "tips" },
  { href: "/app/ai/tip-checker", label: "Tip checker", desc: "Check your own levels", icon: "shield" },
];

const account: { href: string; label: string; desc: string; icon: IconName }[] = [
  { href: "/app/plans", label: "Plans & pricing", desc: "Compare Free and Premium", icon: "card" },
  { href: "/app/referrals", label: "Referrals", desc: "Share your code", icon: "spark" },
  { href: "/app/profile", label: "Profile", desc: "Name and account", icon: "profile" },
  { href: "/app/settings", label: "Settings & help", desc: "Preferences and app install", icon: "settings" },
];

export default async function MorePage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);

  const block = (title: string, items: typeof tools) => (
    <section style={{ marginBottom: 20 }}>
      <h2 className="section-title" style={{ fontSize: 13 }}>{title}</h2>
      <div className="grid g2">
        {items.map((t) => (
          <Link key={t.href} href={t.href} className="card card-pad row" style={{ gap: 12, alignItems: "flex-start" }}>
            <span className="feature-icon" style={{ marginBottom: 0 }}><Icon name={t.icon} size={15} /></span>
            <span>
              <span className="small strong" style={{ display: "block" }}>{t.label}</span>
              <span className="xs faint">{t.desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>More tools</h1>
          <p>{ent.plan} plan · every screen in one place. Use the bottom bar for Home, Markets, Pulse and Research.</p>
        </div>
      </div>
      {block("Market tools", tools)}
      {block("Account", account)}
      {ent.staff ? (
        <p className="help">
          Staff console: <Link href={user.role === "moderator" ? "/admin/tips" : "/admin"} className="btn-link">open admin</Link>
        </p>
      ) : null}
    </div>
  );
}

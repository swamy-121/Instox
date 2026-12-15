import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { TipCard } from "@/components/tipparts";
import { ModeBadge } from "@/components/common";
import { returnStrings } from "@/lib/tiplabels";

export const dynamic = "force-dynamic";

export default async function TipsPage({ searchParams }: { searchParams: Promise<{ view?: string; category?: string; status?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "premium" ? "premium" : "free";
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const href = (patch: { category?: string; status?: string }) => {
    const q = new URLSearchParams();
    q.set("view", view);
    const cat = patch.category !== undefined ? patch.category : sp.category;
    const st = patch.status !== undefined ? patch.status : sp.status;
    if (cat) q.set("category", cat);
    if (st) q.set("status", st);
    return `/app/tips?${q.toString()}`;
  };
  const all = db.tips
    .filter((t) => t.publishedAt && !["DRAFT", "IN_REVIEW", "APPROVED", "WITHDRAWN"].includes(t.status))
    .filter((t) => (sp.status ? true : t.status !== "EXPIRED"))
    .filter((t) => t.visibility === view)
    .filter((t) => (sp.category ? t.category === sp.category : true))
    .filter((t) => (sp.status ? t.status === sp.status : true))
    .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Research ideas</h1>
            <ModeBadge />
            <span className={`badge ${ent.premium ? "badge-amber" : "badge-gray"}`}>{ent.plan} plan</span>
          </div>
          <p>Published research ideas with immutable event history. Entry, stop and up to three targets.</p>
        </div>
        <div className="head-actions">
          <Link href="/app/tips/history" className="btn btn-ghost">Performance history</Link>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 12 }}>
        <Link href="/app/tips?view=free" className={`tab ${view === "free" ? "active" : ""}`}>Free ideas</Link>
        <Link href="/app/tips?view=premium" className={`tab ${view === "premium" ? "active" : ""}`}>Premium ideas {!ent.premium ? "🔒" : ""}</Link>
      </div>

      <div className="chips" style={{ marginBottom: 4 }}>
        <span className="chip-label">Category</span>
        <Link href={href({ category: "" })} className={`chip ${!sp.category ? "active" : ""}`}>All</Link>
        {["Intraday", "Swing", "F&O"].map((c) => (
          <Link key={c} href={href({ category: c })} className={`chip ${sp.category === c ? "active" : ""}`}>{c}</Link>
        ))}
      </div>

      <div className="chips" style={{ marginBottom: 10 }}>
        <span className="chip-label">Status</span>
        <Link href={href({ status: "" })} className={`chip ${!sp.status ? "active" : ""}`}>Any</Link>
        {["ACTIVE", "PUBLISHED_WAIT_ENTRY", "TARGET_1", "STOPPED", "EXPIRED"].map((s) => (
          <Link key={s} href={href({ status: s })} className={`chip ${sp.status === s ? "active" : ""}`}>{returnStrings(s)}</Link>
        ))}
      </div>

      {sp.category || sp.status ? (
        <div className="row wrap" style={{ gap: 8, marginBottom: 16 }}>
          <span className="xs faint">Applied:</span>
          {sp.category ? <Link href={href({ category: "" })} className="chip active">{sp.category} ×</Link> : null}
          {sp.status ? <Link href={href({ status: "" })} className="chip active">{returnStrings(sp.status)} ×</Link> : null}
          <Link href={`/app/tips?view=${view}`} className="btn-link small">Reset all</Link>
        </div>
      ) : <div style={{ marginBottom: 6 }} />}

      {view === "premium" && !ent.premium ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 40 }}>
          <span className="badge badge-amber">Premium</span>
          <h2 style={{ fontSize: 17, margin: "12px 0 8px" }}>Premium ideas need the Premium plan</h2>
          <p className="small muted" style={{ maxWidth: 440, margin: "0 auto 16px" }}>
            Entry, stop and target values are omitted from the API response on the free plan. This is a server-side
            entitlement check, not a visual blur.
          </p>
          <Link href="/app/plans" className="btn">Compare plans</Link>
        </div>
      ) : (
        <div className="grid g2">
          {all.map((t) => <TipCard key={t.id} tip={t} locked={t.visibility === "premium" && !ent.premium} />)}
        </div>
      )}
      {view !== "premium" && all.length === 0 ? (
        <div className="card empty">
          <h3>No ideas match these filters</h3>
          <p>Clear the category or status filter to see all published free ideas.</p>
          <Link href="/app/tips" className="btn btn-sm">Clear filters</Link>
        </div>
      ) : null}

      <div className="alertbar info" style={{ marginTop: 16 }}>
        Research ideas are general observations, not personal advice. Status changes come from recorded price events on
        closed data. An idea closes automatically at its expiry time and moves to performance history.
      </div>
    </div>
  );
}

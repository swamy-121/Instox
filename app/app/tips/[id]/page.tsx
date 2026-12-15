import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { getQuote, relatedNews } from "@/lib/market";
import { contractQuote } from "@/lib/instruments";
import { inr, dateTimeLabel } from "@/lib/format";
import { TipStatusBadge } from "@/components/tipparts";
import { WatchButton } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

const EVENT_LABEL: Record<string, string> = {
  PUBLISHED: "Published",
  ENTRY: "Entry zone observed",
  T1: "Target 1 reached",
  T2: "Target 2 reached",
  T3: "Target 3 reached",
  SL: "Stop loss reached",
  EXPIRED: "Idea expired",
  CORRECTION: "Correction recorded",
};

export default async function TipDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const tip = db.tips.find((t) => t.id === id);
  if (!tip) notFound();
  const published = tip.publishedAt && !["DRAFT", "IN_REVIEW", "APPROVED", "WITHDRAWN"].includes(tip.status);
  if (!published && !ent.staff) notFound();

  const locked = tip.visibility === "premium" && !ent.premium;
  const q = getQuote(tip.instrumentId);
  const watched = db.watchlists.some((w) => w.userId === user.id && w.items.includes(tip.instrumentId));
  const author = db.users.find((u) => u.id === tip.authorId);
  const publisher = db.users.find((u) => u.id === tip.publisherId);
  const c = tip.contract;
  const title = c?.displaySymbol ?? q?.symbol ?? tip.instrumentId;
  const inst = db.instruments.find((i) => i.id === tip.instrumentId);
  const cq = inst ? contractQuote(inst) : null;
  const ltp = cq?.price ?? q?.ltp ?? null;
  const news = relatedNews(q?.symbol ?? c?.underlyingSymbol ?? "");

  return (
    <div>
      <div className="breadcrumb"><Link href="/app/tips">Trade ideas</Link> / <span>{title}</span></div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 5 }}>
            <h1>{title} · {tip.side}</h1>
            <TipStatusBadge status={tip.status} />
            <span className="badge badge-outline">{tip.category}</span>
            <span className={`badge ${tip.visibility === "premium" ? "badge-amber" : "badge-gray"}`}>{tip.visibility}</span>
            <ModeBadge />
          </div>
          <p>
            {c
              ? [c.venue, c.instrumentType, c.underlyingSymbol ?? (c.baseAsset ? `${c.baseAsset}/${c.quoteAsset}` : null), c.expiry ? `expiry ${c.expiry}` : null, c.instrumentType === "option" ? `${c.strike} ${c.right}` : null].filter(Boolean).join(" · ")
              : q?.name}{" "}
            · LTP {ltp != null ? inr(ltp) : "—"} · version {tip.version} · published {tip.publishedAt ? dateTimeLabel(tip.publishedAt) : "not yet"}
          </p>
        </div>
        <div className="head-actions">
          <WatchButton instrumentId={tip.instrumentId} initial={watched} />
          <Link href={`/app/alerts?instrumentId=${encodeURIComponent(tip.instrumentId)}`} className="btn btn-ghost"><Icon name="bell" size={14} /> Set alert</Link>
        </div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <div className="stack">
          <section className="card">
            <div className="card-head"><h3>Levels</h3><span className="hint">Entry first, then targets</span></div>
            <div className="card-body">
              {locked ? (
                <div>
                  <div className="locked" style={{ minHeight: 118 }}>
                    <div className="tipline locked-blur" aria-hidden="true">
                      {["Entry zone", "Stop", "Target 1", "Target 2", "Target 3"].map((k, i) => (
                        <div key={k}><div className="k">{k}</div><div className="v">{["1,240–1,255", "1,198", "1,302", "1,338", "1,372"][i]}</div></div>
                      ))}
                    </div>
                    <div className="lock-overlay">
                      <div>
                        <span className="badge badge-amber">Premium research</span>
                        <div className="small strong" style={{ marginTop: 6 }}>Levels are removed from the free response</div>
                      </div>
                    </div>
                  </div>
                  <div className="row wrap" style={{ marginTop: 12 }}>
                    <Link href="/app/plans" className="btn btn-sm">Unlock with Premium</Link>
                    <span className="help">Server-side entitlement check, not a visual blur.</span>
                  </div>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Level</th><th className="num">Price</th><th className="num hide-sm">Distance from LTP</th></tr></thead>
                    <tbody>
                      <tr><td className="strong">Entry zone</td><td className="num strong">{inr(tip.entryMin)} – {inr(tip.entryMax)}</td><td className="num muted hide-sm">{q ? `${(((tip.entryMin - q.ltp) / q.ltp) * 100).toFixed(2)}%` : "—"}</td></tr>
                      <tr><td className="strong">Stop loss</td><td className="num loss strong">{inr(tip.sl)}</td><td className="num muted hide-sm">{q ? `${(((tip.sl - q.ltp) / q.ltp) * 100).toFixed(2)}%` : "—"}</td></tr>
                      {tip.targets.map((t, i) => (
                        <tr key={t}><td>Target {i + 1}</td><td className="num gain strong">{inr(t)}</td><td className="num muted hide-sm">{q ? `${(((t - q.ltp) / q.ltp) * 100).toFixed(2)}%` : "—"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {tip.status === "EXPIRED" ? (
                <div className="alertbar bad" style={{ marginTop: 12 }}>
                  This idea expired on {new Date(tip.expiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}.
                  The levels below are the historical record. Do not treat them as an entry now.
                </div>
              ) : (
                <div className="alertbar warn" style={{ marginTop: 12 }}>
                  Risk is the distance from entry to stop. Position size is your decision. The idea closes automatically on{" "}
                  {new Date(tip.expiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} if it is still open.
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Research rationale</h3><span className="hint">v{tip.version} · author {author?.name}</span></div>
            <div className="card-body">
              {locked ? (
                <p className="small muted">The full rationale is part of the premium research record. A summary is visible to free plans.</p>
              ) : (
                <p className="small" style={{ lineHeight: 1.75 }}>{tip.rationale}</p>
              )}
              <div className="divider" />
              <div className="kv">
                <div><dt>Author</dt><b>{author?.name ?? "—"}</b></div>
                <div><dt>Published by</dt><b>{publisher?.name ?? author?.name ?? "—"}</b></div>
                {c ? <div><dt>Contract ID</dt><b style={{ wordBreak: "break-all" }}>{c.instrumentId}</b></div> : null}
                {c ? <div><dt>Lot / quote unit</dt><b>{c.lotSize} · {c.quoteUnit}</b></div> : null}
                <div><dt>Price basis</dt><b>Contract price / premium</b></div>
                <div><dt>Tracking</dt><b>{(tip.trackingMode ?? "manual") === "auto" ? "Automatic (verified feed)" : "Manual tracking"}</b></div>
                <div><dt>Data basis</dt><b>Closed daily candles · FIXTURE</b></div>
                <div><dt>Amendments</dt><b>Append-only</b></div>
              </div>
              <p className="help" style={{ marginTop: 12 }}>
                No order button is provided. INSTOX is not a broker. Historical performance includes stopped and expired
                ideas.
              </p>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h3>Status timeline</h3><span className="hint">{tip.events.length} events</span></div>
            <div className="card-body">
              <div className="timeline">
                {[...tip.events].reverse().map((e) => (
                  <div key={e.id} className="tl-item">
                    <div className={`tl-dot ${e.type === "SL" ? "gray" : ""}`} />
                    <div>
                      <div className="tl-title">{EVENT_LABEL[e.type] ?? e.type}</div>
                      <div className="tl-meta">
                        {dateTimeLabel(e.at)}{e.price ? ` · ₹${inr(e.price)}` : ""}{e.note ? ` · ${e.note}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
                {tip.events.length === 0 ? <p className="small muted">No events recorded yet.</p> : null}
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Related news</h3><span className="hint">Fixture wire</span></div>
            <div className="card-body">
              <div className="stack" style={{ gap: 9 }}>
                {news.map((n) => (
                  <div key={n.title}><div className="small">{n.title}</div><div className="xs faint">{n.min}m ago</div></div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

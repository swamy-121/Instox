import Link from "next/link";
import { notFound } from "next/navigation";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { dateTimeLabel, inr } from "@/lib/format";
import { TipStatusBadge } from "@/components/tipparts";
import { PublishNowButton } from "@/components/client/admin";

export const dynamic = "force-dynamic";

export default async function PreviewTipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = (await getSessionUser())!;
  const db = await readDb();
  const tip = db.tips.find((t) => t.id === id);
  if (!tip) notFound();
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub, user.canPublishTips === true);
  const inst = db.instruments.find((i) => i.id === tip.instrumentId);
  const c = tip.contract;
  const author = db.users.find((u) => u.id === tip.authorId);
  const draft = tip.status === "DRAFT";
  const mayPublish = ent.canPublish && (user.role === "superadmin" || tip.authorId === user.id);
  const contractExpired = c?.expiry ? c.expiry < new Date().toISOString().slice(0, 10) : false;
  const ideaExpired = new Date(tip.expiresAt).getTime() <= Date.now();

  return (
    <div>
      <div className="breadcrumb"><Link href="/admin/tips">Research</Link> / Preview</div>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 19 }}>Preview · {c?.displaySymbol ?? inst?.symbol ?? tip.instrumentId}</h1>
          <p>This is exactly what a user will see. Check the contract, levels, expiry and audience before you publish.</p>
        </div>
        <div className="head-actions">
          <Link href="/admin/tips" className="btn btn-ghost btn-sm">Back</Link>
          {draft && tip.authorId === user.id ? <Link href={`/admin/tips/${tip.id}/edit`} className="btn btn-ghost btn-sm">Edit</Link> : null}
        </div>
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head">
            <h3>Published idea card</h3>
            <TipStatusBadge status={tip.status} />
          </div>
          <div className="card-body">
            <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
              <span className="strong" style={{ fontSize: 15 }}>{c?.displaySymbol ?? inst?.symbol}</span>
              <span className={`badge ${tip.side === "BUY" ? "badge-green" : "badge-red"}`}>{tip.side}</span>
              <span className="badge badge-outline">{tip.category}</span>
              <span className={`badge ${tip.visibility === "premium" ? "badge-amber" : "badge-gray"}`}>{tip.visibility === "premium" ? "Premium audience" : "Free audience"}</span>
            </div>
            <div className="small muted" style={{ marginBottom: 10 }}>
              {c ? `${c.venue} · ${c.instrumentType}${c.underlyingSymbol ? ` · ${c.underlyingSymbol}` : ""}${c.expiry ? ` · expiry ${c.expiry}` : ""}${c.instrumentType === "option" ? ` · ${c.strike} ${c.right}` : ""}` : "Contract snapshot missing"}
            </div>
            <div className="tipline">
              <div><div className="k">Entry zone</div><div className="v">{inr(tip.entryMin)}–{inr(tip.entryMax)}</div></div>
              <div><div className="k">Stop</div><div className="v loss">{inr(tip.sl)}</div></div>
              {tip.targets.map((t, i) => (
                <div key={`${t}-${i}`}><div className="k">Target {i + 1}</div><div className="v gain">{inr(t)}</div></div>
              ))}
            </div>
            <p className="small" style={{ marginTop: 12, lineHeight: 1.7 }}>{tip.rationale}</p>
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h3>Exact publication record</h3><span className="hint">v{tip.version}</span></div>
            <div className="card-body">
              <div className="kv">
                <div><dt>Contract ID</dt><b style={{ wordBreak: "break-all" }}>{tip.instrumentId}</b></div>
                <div><dt>Venue</dt><b>{c?.venue ?? "—"}</b></div>
                <div><dt>Instrument type</dt><b>{c?.instrumentType ?? "—"}</b></div>
                <div><dt>Underlying / assets</dt><b>{c?.underlyingSymbol ?? (c?.baseAsset ? `${c.baseAsset}/${c.quoteAsset}` : "—")}</b></div>
                <div><dt>Expiry</dt><b>{c?.expiry ?? "No expiry"}</b></div>
                {c?.instrumentType === "option" ? <div><dt>Strike / right</dt><b>{c.strike} {c.right}</b></div> : null}
                <div><dt>Lot size</dt><b>{c?.lotSize ?? "—"}</b></div>
                <div><dt>Quote unit</dt><b>{c?.quoteUnit ?? "—"}</b></div>
                <div><dt>Price basis</dt><b>Contract price / premium</b></div>
                <div><dt>Tracking</dt><b>{(tip.trackingMode ?? "manual") === "auto" ? "Automatic (verified feed)" : "Manual tracking"}</b></div>
                <div><dt>Idea validity ends</dt><b>{dateTimeLabel(tip.expiresAt)}</b></div>
                <div><dt>Author</dt><b>{author?.name ?? "—"}</b></div>
                <div><dt>Published by</dt><b>{tip.publisherId ? db.users.find((u) => u.id === tip.publisherId)?.name ?? tip.publisherId : "Not yet"}</b></div>
              </div>
              <p className="help" style={{ marginTop: 10 }}>
                {c?.instrumentType === "option"
                  ? "Entry, stop and targets are option premium levels. The premium is not inferred from the underlying price."
                  : "Entry, stop and targets are contract price levels."}
              </p>
            </div>
          </section>

          <section className="card card-pad">
            {draft ? (
              mayPublish ? (
                <>
                  <div className="small strong" style={{ marginBottom: 8 }}>Publish now</div>
                  {contractExpired || ideaExpired ? (
                    <div className="alertbar bad">This contract or idea has expired. It cannot be published.</div>
                  ) : inst && !inst.active ? (
                    <div className="alertbar bad">This instrument is deactivated. It cannot be published.</div>
                  ) : (
                    <PublishNowButton tipId={tip.id} symbol={c?.displaySymbol ?? tip.instrumentId} audience={tip.visibility} />
                  )}
                  <p className="help" style={{ marginTop: 8 }}>Publishing makes the idea public at once. One version and one audit event are written. A retry does not duplicate it.</p>
                </>
              ) : (
                <div className="alertbar warn">
                  {user.role === "superadmin" ? "Only the author can publish this draft." : "Publishing needs the Owner's permission for your account. Ask the Owner to turn it on in Roles."}
                </div>
              )
            ) : (
              <div className="alertbar info">This idea is already {tip.status.toLowerCase().replaceAll("_", " ")}. Nothing to publish.</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

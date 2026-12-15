import Link from "next/link";
import { returnStrings } from "@/lib/tiplabels";
import type { Tip } from "@/lib/store";
import { getQuote } from "@/lib/market";
import { inr } from "@/lib/format";

export function TipStatusBadge({ status }: { status: string }) {
  const tone =
    status === "ACTIVE" || status === "TARGET_1" || status === "TARGET_2" || status === "TARGET_3"
      ? "badge-green"
      : status === "STOPPED"
        ? "badge-red"
        : status === "IN_REVIEW" || status === "APPROVED" || status === "PUBLISHED_WAIT_ENTRY"
          ? "badge-amber"
          : "badge-gray";
  return <span className={`badge ${tone}`}>{returnStrings(status)}</span>;
}

export function TipCard({ tip, locked }: { tip: Tip; locked: boolean }) {
  const q = getQuote(tip.instrumentId);
  const c = tip.contract;
  const title = c?.displaySymbol ?? q?.symbol ?? tip.instrumentId;
  const contractText = c
    ? [c.venue, c.instrumentType, c.underlyingSymbol ?? (c.baseAsset ? `${c.baseAsset}/${c.quoteAsset}` : null), c.expiry ? `expiry ${c.expiry}` : null, c.instrumentType === "option" ? `${c.strike} ${c.right}` : null]
        .filter(Boolean)
        .join(" · ")
    : q?.name;
  const status = tip.status;
  return (
    <article className="tipcard">
      <div className="tipcard-top">
        <div>
          <div className="row" style={{ gap: 8 }}>
            <span className="strong" style={{ fontSize: 14 }}>{title}</span>
            <span className={`badge ${tip.side === "BUY" ? "badge-green" : "badge-red"}`}>{tip.side}</span>
            <span className="badge badge-outline">{tip.category}</span>
            {tip.visibility === "premium" ? <span className="badge badge-amber">Premium</span> : <span className="badge badge-gray">Free</span>}
          </div>
          <div className="xs faint" style={{ marginTop: 3 }}>
            {contractText} · published {tip.publishedAt ? new Date(tip.publishedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" }) : "—"}
          </div>
        </div>
        <div className="right">
          <TipStatusBadge status={status} />
          <div className="xs faint" style={{ marginTop: 4, whiteSpace: "nowrap" }}>
            {status === "EXPIRED" ? "Closed" : "Closes"}{" "}
            {new Date(tip.expiresAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "Asia/Kolkata" })}
          </div>
        </div>
      </div>

      {locked ? (
        <div className="locked">
          <div className="tipline locked-blur" aria-hidden="true">
            {["Entry zone", "Stop", "Target 1", "Target 2", "Target 3"].map((k, i) => (
              <div key={k}>
                <div className="k">{k}</div>
                <div className="v">{["1,240–1,255", "1,198", "1,302", "1,338", "1,372"][i]}</div>
              </div>
            ))}
          </div>
          <div className="lock-overlay">
            <div>
              <span className="badge badge-amber"><span aria-hidden="true">🔒</span> Premium idea</span>
              <div className="small strong">Levels are hidden on the free plan</div>
              <Link href="/app/plans" className="btn btn-sm" style={{ marginTop: 8 }}>Unlock with Premium</Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="tipline">
          <div><div className="k">Entry zone</div><div className="v">{inr(tip.entryMin)}–{inr(tip.entryMax)}</div></div>
          <div><div className="k">Stop</div><div className="v loss">{inr(tip.sl)}</div></div>
          {tip.targets.map((target, i) => (
            <div key={`${target}-${i}`}><div className="k">Target {i + 1}</div><div className="v gain">{inr(target)}</div></div>
          ))}
        </div>
      )}

      <div className="between">
        <span className="xs faint">
          {c ? `lot ${c.lotSize} · ${c.quoteUnit} · ` : ""}{(tip.trackingMode ?? "manual") === "auto" ? "auto tracking" : "manual tracking"} · v{tip.version}
        </span>
        <Link href={`/app/tips/${tip.id}`} className="btn-link">View idea →</Link>
      </div>
    </article>
  );
}

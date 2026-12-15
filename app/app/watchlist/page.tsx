import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { INSTRUMENTS, getQuote } from "@/lib/market";
import { inr, pct, compact } from "@/lib/format";
import { WatchlistAdd, WatchRemove } from "@/components/client/actions";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function WatchlistPage() {
  const user = (await getSessionUser())!;
  const db = await readDb();
  const lists = db.watchlists.filter((w) => w.userId === user.id);
  const main = lists[0];
  const items = (main?.items ?? []).map((id) => getQuote(id)).filter((q): q is NonNullable<typeof q> => !!q);
  const instruments = INSTRUMENTS.map((i) => ({ id: i.id, symbol: i.symbol }));

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>My watchlist</h1>
            <ModeBadge />
          </div>
          <p>{lists.length} list{lists.length === 1 ? "" : "s"} · {items.length} instruments · quotes are cached and timestamped</p>
        </div>
      </div>

      <div className="split-l">
        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Add an instrument</h3></div>
            <div className="card-body">
              <WatchlistAdd instruments={instruments} />
            </div>
          </div>
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 6 }}>Lists</h3>
            <div className="chips">
              <span className="chip active">{main?.name ?? "Core"}</span>
              {lists.slice(1).map((l) => <span key={l.id} className="chip">{l.name}</span>)}
            </div>
            <p className="help" style={{ marginTop: 10 }}>One default list per account in this build. Duplicate adds are idempotent.</p>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>{main?.name ?? "Core"} watchlist</h3><span className="hint">{items.length} rows</span></div>
          {items.length ? (
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Symbol</th><th className="num">LTP</th><th className="num">Change</th><th className="num">Volume</th><th className="num">Updated</th><th></th></tr></thead>
                <tbody>
                  {items.map((q) => (
                    <tr key={q.instrumentId}>
                      <td>
                        <Link href={`/app/stocks/${encodeURIComponent(q.instrumentId)}`} className="sym">{q.symbol}</Link>
                        <div className="sym-sub">{q.sector}</div>
                      </td>
                      <td className="num strong">{inr(q.ltp)}</td>
                      <td className={`num ${q.changePct >= 0 ? "gain" : "loss"}`}>{pct(q.changePct)}</td>
                      <td className="num muted">{compact(q.volume)}</td>
                      <td className="num xs faint">{q.sourceTs.slice(0, 10)}</td>
                      <td className="num"><WatchRemove instrumentId={q.instrumentId} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <h3>Your watchlist is empty</h3>
              <p>Search for a symbol on the left and add it. Quotes refresh with the market snapshot.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

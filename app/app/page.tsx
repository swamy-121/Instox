import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { analyze, getCandles, getMovers, getOverview, getSignals, getQuote, istNow, marketStatus } from "@/lib/market";
import { dateTimeLabel, inr, pct } from "@/lib/format";
import { CandleChart, Sparkline } from "@/components/charts";
import { Icon } from "@/components/icons";
import { ModeBadge } from "@/components/common";
import { TipCard } from "@/components/tipparts";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const overview = getOverview();
  const signals = getSignals();
  const movers = getMovers("gainers", 6);
  const db = await readDb();
  const tips = db.tips
    .filter((t) => t.publishedAt && ["PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2", "TARGET_3"].includes(t.status))
    .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""))
    .slice(0, 2);
  const nifty = getQuote("NSE:INDEX:NIFTY50")!;
  const niftyBars = getCandles("NSE:INDEX:NIFTY50");
  const niftyAnalysis = analyze("NSE:INDEX:NIFTY50");
  const status = marketStatus();
  const hour = istNow().getUTCHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const buys = signals.filter((s) => s.direction === "BUY");
  const sells = signals.filter((s) => s.direction === "SELL");
  const watch = db.watchlists.find((w) => w.userId === user.id);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>{greeting}, {user.name.split(" ")[0]}</h1>
            <span className={`badge ${status.open ? "badge-green" : "badge-gray"}`}>{status.label}</span>
            <ModeBadge />
          </div>
          <p>{status.session} · NSE equity and F&amp;O workspace · {ent.plan} plan</p>
        </div>
        <div className="head-actions">
          <Link href="/app/pulse" className="btn"><Icon name="pulse" size={15} /> Run Pulse</Link>
          <Link href="/app/tips" className="btn btn-ghost">View tips</Link>
        </div>
      </div>

      <div className="grid g3 index-strip" style={{ marginBottom: 16 }}>
        {overview.indices.map((q) => {
          const bars = getCandles(q.instrumentId).slice(-24).map((b) => b.c);
          return (
            <Link key={q.instrumentId} href={`/app/stocks/${encodeURIComponent(q.instrumentId)}`} className="card stat" style={{ display: "block" }}>
              <div className="between">
                <div>
                  <div className="stat-label" style={{ marginBottom: 4 }}>{q.symbol}</div>
                  <div className="stat-value">{inr(q.ltp)}</div>
                </div>
                <span className="index-spark"><Sparkline points={bars} width={92} height={38} positive={q.changePct >= 0} /></span>
              </div>
              <div className="stat-sub">
                <span className={q.changePct >= 0 ? "gain strong" : "loss strong"}>{q.change >= 0 ? "+" : ""}{inr(q.change)} ({pct(q.changePct)})</span>
                <span className="faint">today</span>
              </div>
            </Link>
          );
        })}
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div>
            <h2 style={{ fontSize: 15 }}>Today&apos;s shortlist</h2>
            <div className="hint">Why each stock qualified · {signals[0] ? dateTimeLabel(signals[0].asOf) : "—"}</div>
          </div>
          <Link href="/app/pulse" className="card-link">Open Pulse</Link>
        </div>
        <div className="card-body">
          <div className="grid g2" style={{ gap: 10 }}>
            {[...buys.slice(0, 2), ...sells.slice(0, 2)].map((s) => (
              <Link key={s.id} href={`/app/pulse/${s.id}`} className="card card-pad" style={{ padding: 12 }}>
                <div className="between">
                  <span className="small strong">{s.symbol}</span>
                  <span className={`badge ${s.direction === "BUY" ? "badge-green" : "badge-red"}`}>{s.direction}</span>
                </div>
                <div className="xs faint tnum" style={{ marginTop: 4, lineHeight: 1.65 }}>
                  Close {inr(s.close)} · RSI14 {s.rsi14} · EMA20 {inr(s.ema20)} · CPR {inr(s.cprLower)}–{inr(s.cprUpper)}
                </div>
                <div className="xs faint" style={{ marginTop: 2 }}>{s.rules.filter((r) => r.passed).length}/4 rules passed</div>
              </Link>
            ))}
          </div>
          {buys.length === 0 && sells.length === 0 ? (
            <p className="small muted" style={{ marginTop: 10 }}>No qualified setups in this session. The engine stays quiet when the filters disagree.</p>
          ) : null}
          <div className="between" style={{ marginTop: 10 }}>
            <span className="xs faint">BUY {buys.length} · SELL {sells.length} · breadth {overview.breadth.advances}/{overview.breadth.declines}</span>
            <span className="xs faint">Sample data · completed daily sessions</span>
          </div>
        </div>
      </section>

      <div className="split" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>NIFTY 50</h2>
              <div className="hint">Daily completed sessions · {new Date(niftyBars[niftyBars.length - 1]?.t ?? Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <span className="badge badge-gray">1D</span>
              <Link href="/app/charts/NSE%3AINDEX%3ANIFTY50" className="btn-link">Advanced chart</Link>
            </div>
          </div>
          <div className="card-body" style={{ paddingTop: 6 }}>
            <CandleChart bars={niftyBars.slice(-64)} height={272} title="NIFTY 50" />
            <div className="between" style={{ marginTop: 4 }}>
              <span className="xs faint">Volume bars scaled to session maximum. Fixture engine.</span>
              <span className="xs faint">As of {nifty.sourceTs.slice(0, 10)}</span>
            </div>
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h3>NIFTY read</h3>
              <span className="badge badge-gray">Rule-based</span>
            </div>
            <div className="card-body">
              <p className="small" style={{ lineHeight: 1.65 }}>
                {niftyAnalysis?.signal
                  ? `NIFTY 50 shows ${niftyAnalysis.signal.direction === "NO_SIGNAL" ? "no setup" : niftyAnalysis.signal.direction.toLowerCase()} on the Pulse rules. Trend is ${niftyAnalysis.facts.trend.toLowerCase()} with RSI14 at ${niftyAnalysis.facts.rsi14} and price ${niftyAnalysis.facts.cprLower < nifty.ltp && nifty.ltp < niftyAnalysis.facts.cprUpper ? "inside" : "outside"} the CPR band.`
                  : "Not enough completed sessions for a read today."}
              </p>
              <div className="chips" style={{ marginTop: 12 }}>
                <Link href="/app/ai" className="chip">Explain a stock</Link>
                <Link href="/app/ai/tip-checker" className="chip">Check my idea</Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <section>
          <div className="between" style={{ marginBottom: 10 }}>
            <h2 style={{ fontSize: 15 }}>Latest research ideas</h2>
            <Link href="/app/tips" className="card-link">All ideas</Link>
          </div>
          <div className="stack">
            {tips.map((t) => (
              <TipCard key={t.id} tip={t} locked={t.visibility === "premium" && !ent.premium} />
            ))}
            {tips.length === 0 ? <div className="card empty"><h3>No published ideas yet</h3><p>The Owner Admin publishes ideas directly.</p></div> : null}
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <h3>Top movers</h3>
              <Link href="/app/markets/movers" className="card-link">All movers</Link>
            </div>
            <div className="table-wrap">
              <table className="data">
                <tbody>
                  {movers.slice(0, 5).map((m) => (
                    <tr key={m.instrumentId}>
                      <td><Link href={`/app/stocks/${encodeURIComponent(m.instrumentId)}`} className="sym">{m.symbol}</Link></td>
                      <td className="num">{inr(m.ltp)}</td>
                      <td className="num"><span className={m.changePct >= 0 ? "gain pill-chg" : "loss pill-chg"}>{pct(m.changePct)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h3>My watchlist</h3>
              <Link href="/app/watchlist" className="card-link">Manage</Link>
            </div>
            <div className="card-body">
              {watch && watch.items.length > 0 ? (
                <div className="stack" style={{ gap: 8 }}>
                  {watch.items.map((id) => {
                    const q = getQuote(id);
                    if (!q) return null;
                    return (
                      <Link key={id} href={`/app/stocks/${encodeURIComponent(id)}`} className="between">
                        <span className="small strong">{q.symbol}</span>
                        <span className="xs tnum muted">{inr(q.ltp)}</span>
                        <span className={`xs tnum ${q.changePct >= 0 ? "gain" : "loss"}`}>{pct(q.changePct)}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="empty" style={{ padding: "18px 0" }}>
                  <p style={{ marginBottom: 10 }}>Your watchlist is empty.</p>
                  <Link href="/app/watchlist" className="btn btn-sm">Add a stock</Link>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <div className="alertbar info">
        <Icon name="shield" size={15} />
        <span>
          All prices on this page are synthetic fixture values, not live market data. INSTOX does not place orders and does
          not promise returns. Coverage: {overview.breadth.total} instruments of the fixture universe.
        </span>
      </div>
    </div>
  );
}

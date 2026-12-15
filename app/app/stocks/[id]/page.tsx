import Link from "next/link";
import { notFound } from "next/navigation";
import { analyze, findInstrument, getCandles, getQuote, getSignals, relatedNews, optionUnderlyings } from "@/lib/market";
import { activeSubscription, entitlementFor, readDb } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { inr, pct, compact } from "@/lib/format";
import { CandleChart } from "@/components/charts";
import { ModeBadge, TimeframeTabs, sliceBars } from "@/components/common";
import { WatchButton } from "@/components/client/actions";
import { TipCard } from "@/components/tipparts";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function StockPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tf?: string }> }) {
  const { id } = await params;
  const { tf = "3M" } = await searchParams;
  const inst = findInstrument(decodeURIComponent(id));
  const quote = inst ? getQuote(inst.id) : null;
  if (!inst || !quote) notFound();

  const bars = getCandles(inst.id);
  const analysis = analyze(inst.id)!;
  const signals = getSignals().filter((s) => s.instrumentId === inst.id);
  const news = relatedNews(inst.symbol);
  const user = (await getSessionUser())!;
  const sub = await activeSubscription(user.id);
  const ent = entitlementFor(user.role, !!sub);
  const db = await readDb();
  const watched = db.watchlists.some((w) => w.userId === user.id && w.items.includes(inst.id));
  const tips = db.tips.filter((t) => t.instrumentId === inst.id && t.publishedAt);
  const hasOptions = optionUnderlyings().some((u) => u.id === inst.id);
  const high52 = Math.max(...bars.map((b) => b.h));
  const low52 = Math.min(...bars.slice(-250).map((b) => b.l));

  return (
    <div>
      <div className="breadcrumb">
        <Link href="/app/markets">Markets</Link> / <span>{inst.segment === "INDEX" ? "Index" : inst.sector}</span>
      </div>

      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 4 }}>
            <h1>{inst.symbol}</h1>
            <span className="badge badge-outline">{inst.exchange}</span>
            <span className="badge badge-gray">{inst.segment === "INDEX" ? "Index" : inst.sector}</span>
            <ModeBadge />
          </div>
          <p>{inst.name} · {quote.instrumentId}</p>
        </div>
        <div className="head-actions">
          <WatchButton instrumentId={inst.id} initial={watched} />
          <Link href={`/app/charts/${encodeURIComponent(inst.id)}`} className="btn btn-ghost">Advanced chart</Link>
          <Link href={`/app/ai/stocks/${encodeURIComponent(inst.id)}`} className="btn btn-soft"><Icon name="ai" size={14} /> AI analysis</Link>
          {hasOptions ? <Link href={`/app/options/chain?underlyingId=${encodeURIComponent(inst.id)}`} className="btn btn-ghost">Options</Link> : null}
        </div>
      </div>

      <div className="grid g3" style={{ marginBottom: 16 }}>
        <div className="card stat">
          <div className="stat-label">Last price</div>
          <div className="stat-value">{inr(quote.ltp)}</div>
          <div className={`stat-sub ${quote.changePct >= 0 ? "gain" : "loss"}`}>
            {quote.change >= 0 ? "+" : ""}{inr(quote.change)} ({pct(quote.changePct)}) today
          </div>
        </div>
        <div className="card stat">
          <div className="stat-label">Day range</div>
          <div className="stat-value" style={{ fontSize: 17 }}>{inr(quote.low)} – {inr(quote.high)}</div>
          <div className="stat-sub muted">Prev close {inr(quote.prevClose)} · Open {inr(quote.open)}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Volume</div>
          <div className="stat-value" style={{ fontSize: 17 }}>{compact(quote.volume)}</div>
          <div className="stat-sub muted">52W {inr(low52)} – {inr(high52)}</div>
        </div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Price chart</h2>
              <div className="hint">Daily candles · adjusted flag: none · source {quote.source}</div>
            </div>
            <TimeframeTabs current={tf} base={`/app/stocks/${encodeURIComponent(inst.id)}`} />
          </div>
          <div className="card-body" style={{ paddingTop: 6 }}>
            <CandleChart bars={sliceBars(bars, tf)} height={300} title={inst.symbol} />
            <div className="between" style={{ marginTop: 6 }}>
              <span className="xs faint">Closed candles only. No future bars.</span>
              <span className="xs faint">As of {quote.sourceTs.slice(0, 10)} · {quote.mode}</span>
            </div>
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h3>Technical summary</h3><span className="badge badge-gray">Pulse v1.0</span></div>
            <div className="card-body">
              {signals.length ? (
                <div className="stack" style={{ gap: 10 }}>
                  {signals.map((s) => (
                    <div key={s.id}>
                      <div className="between" style={{ marginBottom: 6 }}>
                        <span className={`badge ${s.direction === "BUY" ? "badge-green" : s.direction === "SELL" ? "badge-red" : "badge-blue"}`}>{s.direction}</span>
                        <Link href={`/app/pulse/${s.id}`} className="card-link">Evidence</Link>
                      </div>
                      <div className="kv">
                        <div><dt>RSI14</dt><b>{s.rsi14}</b></div>
                        <div><dt>EMA20 / EMA50</dt><b>{s.ema20} / {s.ema50}</b></div>
                        <div><dt>CPR band</dt><b>{s.cprLower} – {s.cprUpper}</b></div>
                        <div><dt>Score</dt><b>{s.score}</b></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="kv">
                  <div><dt>RSI14</dt><b>{analysis.facts.rsi14}</b></div>
                  <div><dt>EMA20 / EMA50</dt><b>{analysis.facts.ema20} / {analysis.facts.ema50}</b></div>
                  <div><dt>CPR band</dt><b>{analysis.facts.cprLower} – {analysis.facts.cprUpper}</b></div>
                  <div><dt>Pulse read</dt><b>No setup</b></div>
                </div>
              )}
              <p className="help" style={{ marginTop: 12 }}>Indicator values come from closed daily bars. Fundamentals are not available in the fixture provider.</p>
            </div>
          </section>

          <section className="card">
            <div className="card-head"><h3>Related news</h3><span className="hint">Fixture wire</span></div>
            <div className="card-body">
              <div className="stack" style={{ gap: 10 }}>
                {news.map((n) => (
                  <div key={n.title}>
                    <div className="small">{n.title}</div>
                    <div className="xs faint">{n.source} · {n.min}m ago</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>

      {tips.length ? (
        <section style={{ marginBottom: 16 }}>
          <h2 className="section-title">Research ideas on {inst.symbol}</h2>
          <div className="stack">
            {tips.map((t) => <TipCard key={t.id} tip={t} locked={t.visibility === "premium" && !ent.premium} />)}
          </div>
        </section>
      ) : null}

      <div className="alertbar info">
        <Icon name="shield" size={15} />
        <span>
          Fixture quote as of {quote.sourceTs.slice(0, 10)}. A stale quote cannot trigger an alert. This page is information,
          not a recommendation or an order screen.
        </span>
      </div>
    </div>
  );
}

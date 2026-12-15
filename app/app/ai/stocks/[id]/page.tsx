import Link from "next/link";
import { notFound } from "next/navigation";
import { analyze, findInstrument, getCandles } from "@/lib/market";
import { inr, pct } from "@/lib/format";
import { CandleChart } from "@/components/charts";
import { ModeBadge } from "@/components/common";
import { WatchButton } from "@/components/client/actions";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AiStockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inst = findInstrument(decodeURIComponent(id));
  const a = inst ? analyze(inst.id) : null;
  if (!inst || !a) notFound();
  const bars = getCandles(inst.id).slice(-64);

  const summary = a.signal
    ? `${a.symbol} reads ${a.signal.direction} on the Pulse v1 baseline. Trend: ${a.facts.trend.toLowerCase()}. RSI14 at ${a.facts.rsi14}, price ${a.quote.ltp > a.facts.cprUpper ? "above" : a.quote.ltp < a.facts.cprLower ? "below" : "inside"} the CPR band, and EMA20 ${a.facts.ema20} against EMA50 ${a.facts.ema50}.`
    : `${a.symbol} has no qualified signal in this session. Trend: ${a.facts.trend.toLowerCase()}. RSI14 at ${a.facts.rsi14}.`;

  return (
    <div>
      <div className="breadcrumb"><Link href="/app/ai">Explain a setup</Link> / Stock analysis</div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 4 }}>
            <h1>{inst.symbol} analysis</h1>
            <ModeBadge />
            {a.signal ? <span className={`badge ${a.signal.direction === "BUY" ? "badge-green" : a.signal.direction === "SELL" ? "badge-red" : "badge-blue"}`}>{a.signal.direction}</span> : null}
          </div>
          <p>{inst.name} · {inr(a.quote.ltp)} ({pct(a.quote.changePct)}) · as of {a.asOf.slice(0, 10)}</p>
        </div>
        <div className="head-actions">
          <WatchButton instrumentId={inst.id} />
          <Link href={`/app/charts/${encodeURIComponent(inst.id)}`} className="btn btn-ghost">View chart</Link>
        </div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="card-head"><h3>Price context</h3><span className="hint">daily closed bars</span></div>
          <div className="card-body" style={{ paddingTop: 6 }}>
            <CandleChart bars={bars} height={260} title={inst.symbol} />
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h3>Rule summary</h3><span className="hint">facts first</span></div>
          <div className="card-body">
            <p className="small" style={{ lineHeight: 1.75 }}>{summary}</p>
            <div className="divider" />
            <div className="kv">
              <div><dt>RSI14</dt><b>{a.facts.rsi14}</b></div>
              <div><dt>EMA20 / EMA50</dt><b>{a.facts.ema20} / {a.facts.ema50}</b></div>
              <div><dt>CPR band</dt><b>{a.facts.cprLower} – {a.facts.cprUpper}</b></div>
              <div><dt>20-day annualised vol</dt><b>{a.facts.annualisedVolPct}%</b></div>
              <div><dt>52-week range</dt><b>{a.facts.low52} – {a.facts.high52}</b></div>
              <div><dt>From 52-week high</dt><b>{pct(a.facts.distanceFromHighPct)}</b></div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-head"><h3>Rule evidence</h3><span className="hint">{a.signal ? `${a.signal.rules.filter((r) => r.passed).length}/4 passed` : "no rule set"}</span></div>
          <div className="card-body">
            <div className="stack" style={{ gap: 9 }}>
              {(a.signal?.rules ?? []).map((r) => (
                <div key={r.label} className="between" style={{ borderBottom: "1px solid var(--border-soft)", paddingBottom: 7 }}>
                  <div><div className="small">{r.label}</div><div className="xs faint tnum">{r.detail}</div></div>
                  <span className={`badge ${r.passed ? "badge-green" : "badge-red"}`}>{r.passed ? "PASS" : "FAIL"}</span>
                </div>
              ))}
              {!a.signal ? <p className="small muted">Not enough closed bars to evaluate the rule set.</p> : null}
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h3>Risk factors and limits</h3></div>
          <div className="card-body">
            <ul className="small muted" style={{ display: "grid", gap: 8, paddingLeft: 16, listStyle: "disc", lineHeight: 1.6 }}>
              <li>Single-timeframe read: daily bars only, no intraday confirmation.</li>
              <li>No news sentiment, delivery data or fundamentals are in this dataset.</li>
              <li>Volatility of {a.facts.annualisedVolPct}% changes position risk quickly.</li>
              <li>Fixture prices, not a live feed. A stale snapshot cannot trigger an alert.</li>
            </ul>
            <div className="alertbar warn" style={{ marginTop: 12 }}>
              <Icon name="shield" size={15} />
              <span>This is a description of computed facts, not a forecast or a personal recommendation.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

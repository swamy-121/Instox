import Link from "next/link";
import { notFound } from "next/navigation";
import { findInstrument, getCandles, getQuote, analyze } from "@/lib/market";
import { inr } from "@/lib/format";
import { CandleChart } from "@/components/charts";
import { ModeBadge, TimeframeTabs, sliceBars } from "@/components/common";

export const dynamic = "force-dynamic";

export default async function ChartPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tf?: string }> }) {
  const { id } = await params;
  const { tf = "6M" } = await searchParams;
  const inst = findInstrument(decodeURIComponent(id));
  const quote = inst ? getQuote(inst.id) : null;
  if (!inst || !quote) notFound();
  const bars = sliceBars(getCandles(inst.id), tf);
  const a = analyze(inst.id)!;

  return (
    <div>
      <div className="breadcrumb">
        <Link href="/app/markets">Markets</Link> / <Link href={`/app/stocks/${encodeURIComponent(inst.id)}`}>{inst.symbol}</Link> / Advanced chart
      </div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 4 }}>
            <h1>{inst.symbol} chart</h1>
            <ModeBadge />
          </div>
          <p>{inst.name} · {inr(quote.ltp)} · {quote.changePct >= 0 ? "+" : ""}{quote.changePct.toFixed(2)}%</p>
        </div>
        <div className="head-actions">
          <TimeframeTabs current={tf} base={`/app/charts/${encodeURIComponent(inst.id)}`} />
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <h3>Candlestick and volume</h3>
          <span className="hint">Daily interval · overlay: EMA20 / EMA50 (values shown below)</span>
        </div>
        <div className="card-body" style={{ paddingTop: 6 }}>
          <CandleChart bars={bars} height={360} title={inst.symbol} />
          <div className="between" style={{ marginTop: 6 }}>
            <span className="xs faint">Hover values are OHLC for the closed session. Zoom: use the timeframe selector.</span>
            <span className="xs faint">Source fixture engine · {bars[0]?.t.slice(0, 10)} → {bars[bars.length - 1]?.t.slice(0, 10)} · {bars.length} candles</span>
          </div>
        </div>
      </div>

      <div className="grid g3">
        <div className="card">
          <div className="card-head"><h3>Trend</h3><span className="badge badge-gray">EMA</span></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>EMA20</dt><b>{a.facts.ema20}</b></div>
              <div><dt>EMA50</dt><b>{a.facts.ema50}</b></div>
              <div><dt>Structure</dt><b>{a.facts.trend}</b></div>
            </div>
            <p className="help" style={{ marginTop: 10 }}>EMA seeds from an SMA and then uses alpha = 2/(n+1).</p>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h3>Momentum</h3><span className="badge badge-gray">RSI14</span></div>
          <div className="card-body">
            <div className="stat-value" style={{ fontSize: 26 }}>{a.facts.rsi14}</div>
            <p className="small muted" style={{ marginTop: 6 }}>
              Wilder smoothing. 55–70 is the BUY band, 30–45 the SELL band, 45–55 the neutral band.
            </p>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h3>CPR levels</h3><span className="badge badge-gray">Prev session</span></div>
          <div className="card-body">
            <div className="kv">
              <div><dt>Pivot</dt><b>{a.facts.pivot}</b></div>
              <div><dt>Lower bound</dt><b>{a.facts.cprLower}</b></div>
              <div><dt>Upper bound</dt><b>{a.facts.cprUpper}</b></div>
            </div>
            <p className="help" style={{ marginTop: 10 }}>P = (H+L+C)/3, BC = (H+L)/2, TC = 2P − BC.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

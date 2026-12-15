import Link from "next/link";
import { notFound } from "next/navigation";
import { getCandles, getQuote, getSignals, analyze } from "@/lib/market";
import { readDb } from "@/lib/store";
import { getSessionUser } from "@/lib/auth";
import { inr, pct } from "@/lib/format";
import { CandleChart } from "@/components/charts";
import { ModeBadge } from "@/components/common";
import { WatchButton } from "@/components/client/actions";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function SignalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const signal = getSignals().find((s) => s.id === id);
  if (!signal) notFound();
  const quote = getQuote(signal.instrumentId)!;
  const bars = getCandles(signal.instrumentId);
  const a = analyze(signal.instrumentId)!;
  const user = (await getSessionUser())!;
  const db = await readDb();
  const watched = db.watchlists.some((w) => w.userId === user.id && w.items.includes(signal.instrumentId));

  return (
    <div>
      <div className="breadcrumb"><Link href="/app/pulse">Pulse</Link> / <span>Signal</span></div>
      <div className="page-head">
        <div>
          <div className="row wrap" style={{ marginBottom: 4 }}>
            <h1>{signal.symbol}</h1>
            <span className={`badge ${signal.direction === "BUY" ? "badge-green" : signal.direction === "SELL" ? "badge-red" : "badge-blue"}`}>{signal.direction}</span>
            <ModeBadge />
          </div>
          <p>{signal.name} · score {signal.score} · strategy {signal.strategyVersion}</p>
        </div>
        <div className="head-actions">
          <WatchButton instrumentId={signal.instrumentId} initial={watched} />
          <Link href={`/app/charts/${encodeURIComponent(signal.instrumentId)}`} className="btn btn-ghost">Open chart</Link>
        </div>
      </div>

      <div className="split" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="card-head">
            <h3>Snapshot chart</h3>
            <span className="hint">{bars[bars.length - 1].t.slice(0, 10)} · 1D</span>
          </div>
          <div className="card-body" style={{ paddingTop: 6 }}>
            <CandleChart bars={bars.slice(-64)} height={280} title={signal.symbol} />
          </div>
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h3>Rule evidence</h3><span className="hint">{signal.rules.filter((r) => r.passed).length}/4 passed</span></div>
            <div className="card-body">
              <div className="stack" style={{ gap: 10 }}>
                {signal.rules.map((r) => (
                  <div key={r.label} className="between" style={{ borderBottom: "1px solid var(--border-soft)", paddingBottom: 8 }}>
                    <div>
                      <div className="small">{r.label}</div>
                      <div className="xs faint tnum">{r.detail}</div>
                    </div>
                    <span className={`badge ${r.passed ? "badge-green" : "badge-red"}`}>{r.passed ? "PASS" : "FAIL"}</span>
                  </div>
                ))}
              </div>
              <p className="help" style={{ marginTop: 12 }}>
                Levels are not guaranteed outcomes. The snapshot is immutable for this scan; a later scan creates a new
                signal ID.
              </p>
            </div>
          </section>

          <section className="card card-pad">
            <div className="grid g2" style={{ gap: 10 }}>
              <div><div className="xs faint">Close</div><b className="tnum">{inr(signal.close)}</b></div>
              <div><div className="xs faint">Change</div><b className={`tnum ${quote.changePct >= 0 ? "gain" : "loss"}`}>{pct(quote.changePct)}</b></div>
              <div><div className="xs faint">RSI14</div><b className="tnum">{signal.rsi14}</b></div>
              <div><div className="xs faint">EMA20 / EMA50</div><b className="tnum">{signal.ema20} / {signal.ema50}</b></div>
              <div><div className="xs faint">CPR lower</div><b className="tnum">{signal.cprLower}</b></div>
              <div><div className="xs faint">CPR upper</div><b className="tnum">{signal.cprUpper}</b></div>
            </div>
          </section>
        </div>
      </div>

      <div className="alertbar warn">
        <Icon name="shield" size={15} />
        <span>
          {a.facts.trend} structure, annualised 20-day volatility {a.facts.annualisedVolPct}%. Rule-based observation on
          fixture data. Not advice and not a forecast.
        </span>
      </div>
    </div>
  );
}

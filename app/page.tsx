import Link from "next/link";
import { getCandles, getOverview, getMovers, getSignals, marketStatus } from "@/lib/market";
import { readDb } from "@/lib/store";
import { inr, pct } from "@/lib/format";
import { PublicFooter, PublicNav } from "@/components/public";
import { Sparkline } from "@/components/charts";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const overview = getOverview();
  const db = await readDb();
  const plan = db.plans[0];
  const movers = getMovers("gainers", 4);
  const status = marketStatus();
  const signals = getSignals();
  // One real Pulse read, with the exact rules that qualified it. This is the product, so it belongs on screen one.
  const sample = signals.find((s) => s.direction === "BUY") ?? signals[0];
  const samplePassed = sample ? sample.rules.filter((r) => r.passed).length : 0;

  return (
    <div className="public">
      <PublicNav />

      <section className="hero">
        <div>
          <span className="eyebrow"><span className="dot" /> Built for Indian equities &amp; F&amp;O</span>
          <h1>
            Market intelligence, <span>simplified.</span>
          </h1>
          <p className="hero-lede">
            Read the market, then see exactly why a stock is on the list. Each Pulse row shows the EMA, RSI and CPR values
            that passed, with a timestamp. Follow published research ideas and check your own trades against the evidence.
          </p>
          <div className="hero-actions">
            <Link href="/register" className="btn btn-lg">Get started free</Link>
            <Link href="/login" className="btn btn-ghost btn-lg">Sign in</Link>
          </div>
          <div className="hero-trust">
            <span><span className="dot" /> No broker connection</span>
            <span><span className="dot" /> Fixture data, clearly labelled</span>
            <span><span className="dot" /> Free tier available</span>
          </div>
        </div>

        <div className="hero-card" aria-label="Market snapshot preview">
          <div className="hero-card-head">
            <div>
              <div className="small strong">Pulse sample · {sample?.symbol ?? "—"}</div>
              <div className="xs faint">Why this stock is on today&apos;s shortlist</div>
            </div>
            {sample ? (
              <span className={`badge ${sample.direction === "BUY" ? "badge-green" : sample.direction === "SELL" ? "badge-red" : "badge-blue"}`}>{sample.direction}</span>
            ) : null}
          </div>
          <div className="hero-body">
            {sample ? (
              <div className="stack" style={{ gap: 8 }}>
                {sample.rules.map((r) => (
                  <div key={r.label} className="between" style={{ borderBottom: "1px solid var(--border-soft)", paddingBottom: 6 }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="xs strong">{r.label}</div>
                      <div className="xs faint tnum">{r.detail}</div>
                    </div>
                    <span className={`xs strong ${r.passed ? "gain" : "loss"}`}>{r.passed ? "Pass" : "Fail"}</span>
                  </div>
                ))}
                <div className="xs faint">{samplePassed}/4 rules passed · uses 60 completed sessions · sample data</div>
              </div>
            ) : null}

            <div className="divider" style={{ margin: 0 }} />
            <div>
              <div className="xs faint" style={{ marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>Market snapshot</div>
              <div className="stack" style={{ gap: 8 }}>
                {overview.indices.slice(0, 2).map((q) => (
                  <div key={q.instrumentId} className="row between">
                    <div style={{ whiteSpace: "nowrap" }}>
                      <div className="small strong">{q.symbol}</div>
                      <div className="xs faint">{new Date(q.sourceTs).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</div>
                    </div>
                    <Sparkline points={getCandles(q.instrumentId).slice(-24).map((b) => b.c)} width={70} height={22} positive={q.changePct >= 0} />
                    <div className="right">
                      <div className="small strong tnum">{inr(q.ltp)}</div>
                      <div className={`xs tnum ${q.changePct >= 0 ? "gain" : "loss"}`}>{pct(q.changePct)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="xs faint" style={{ marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>Top gainers today</div>
              <div className="stack" style={{ gap: 8 }}>
                {movers.slice(0, 3).map((m) => (
                  <div key={m.instrumentId} className="row between">
                    <span className="small strong">{m.symbol}</span>
                    <span className="xs tnum muted">{inr(m.ltp)}</span>
                    <span className={`xs tnum ${m.changePct >= 0 ? "gain" : "loss"}`}>{pct(m.changePct)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="alertbar info" style={{ fontSize: 11 }}>
              Illustrative fixture values. Not live prices and not recommendations.
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="section-head">
          <span className="eyebrow">The workspace</span>
          <h2>Four tools, one evidence trail</h2>
          <p>Every number links back to a rule, a timestamp and a data source. No hidden confidence, no invented signals.</p>
        </div>
        <div className="feature-grid">
          <div className="feature">
            <div className="feature-icon"><Icon name="pulse" size={17} /></div>
            <h3>Pulse scanner</h3>
            <p>Deterministic BUY, SELL and SIDEWAYS reads across the Nifty universe using EMA, Wilder RSI and previous-session CPR.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><Icon name="tips" size={17} /></div>
            <h3>Published trade ideas</h3>
            <p>The Owner Admin publishes directly, with immutable history. Entry, stop and three targets, tracked on closed data.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><Icon name="options" size={17} /></div>
            <h3>Options desk</h3>
            <p>Chain, Greeks, open interest and a filtered CE/PE screener. Model-derived values are labelled with their assumptions.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><Icon name="ai" size={17} /></div>
            <h3>Ask INSTOX</h3>
            <p>Plain-language answers built from indicator facts, a trade-idea checker and a daily quota. It refuses guarantees.</p>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }} id="pricing">
        <div className="section-head">
          <h2>Simple plans</h2>
          <p>Start free. Upgrade only when you need the options desk, custom scans and premium research.</p>
        </div>
        <div className="price-grid">
          <div className="price-card">
            <div className="between" style={{ marginBottom: 10 }}>
              <h3 style={{ fontSize: 16 }}>Free</h3>
              <span className="badge badge-gray">Free forever</span>
            </div>
            <div className="price-amt">₹0 <small>/ forever</small></div>
            <ul className="price-feats">
              <li><span className="check">✓</span> Market overview, charts and watchlists</li>
              <li><span className="check">✓</span> Pulse BUY / SELL / SIDEWAYS scans</li>
              <li><span className="check">✓</span> Free research ideas and performance history</li>
              <li><span className="check">✓</span> 3 AI tip checks per day</li>
            </ul>
            <Link href="/register" className="btn btn-ghost btn-block">Create free account</Link>
          </div>
          <div className="price-card hl">
            <div className="between" style={{ marginBottom: 10 }}>
              <h3 style={{ fontSize: 16 }}>{plan?.name ?? "Premium"}</h3>
              <span className="badge badge-amber">Full access</span>
            </div>
            <div className="price-amt">
              ₹{plan ? (plan.pricePaise / 100).toLocaleString("en-IN") : "799"} <small>/ {plan?.durationDays ?? 90} days</small>
            </div>
            <ul className="price-feats">
              {plan?.features.map((f) => <li key={f}><span className="check">✓</span> {f}</li>) ?? null}
            </ul>
            <Link href="/login?next=%2Fapp%2Fplans" className="btn btn-block">View Premium plan</Link>
            <p className="help" style={{ marginTop: 8 }}>Price is set by the admin console. Sandbox checkout does not charge money.</p>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <h2>How it works</h2>
        </div>
        <div className="grid g3">
          {[
            { n: "01", t: "Read the market", d: "Indices, breadth, movers and sector rotation with timestamps on every card." },
            { n: "02", t: "Screen with rules", d: "Run Pulse or set a custom scan. Each row shows the indicator values that produced it." },
            { n: "03", t: "Verify the idea", d: "Open a published research idea or check your own levels. Risk, reward and evidence, side by side." },
          ].map((s) => (
            <div key={s.n} className="card card-pad">
              <div className="xs strong" style={{ color: "var(--primary)", letterSpacing: "0.08em" }}>STEP {s.n}</div>
              <h3 style={{ fontSize: 15, margin: "8px 0 6px" }}>{s.t}</h3>
              <p className="small muted" style={{ lineHeight: 1.65 }}>{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <h2>Questions</h2>
          <p>Straight answers, including the limits of this build.</p>
        </div>
        <div className="faq">
          <details open>
            <summary>Is the price data live?</summary>
            <p>No. This build runs on deterministic fixture data so that every screen works without paid keys. Every quote shows a FIXTURE label. A licensed provider must be connected and tested before any live label is shown.</p>
          </details>
          <details>
            <summary>Does INSTOX place trades?</summary>
            <p>No. INSTOX is not a broker. It does not collect broker credentials, place orders or hold funds. The paper portfolio is a simulation and is labelled that way.</p>
          </details>
          <details>
            <summary>Where do the trade ideas come from?</summary>
            <p>The Owner Admin creates, checks and publishes research directly. Staff can draft ideas, and can publish only when the Owner turns that permission on. Ideas are not independently reviewed. Published levels and every later correction stay in an append-only record. Nothing is guaranteed and every idea shows its evidence and risks.</p>
          </details>
          <details>
            <summary>What does Premium unlock?</summary>
            <p>Premium research ideas, the options chain tools including Greeks and OI analysis, custom scans and a higher AI limit. The free plan keeps the core market tools.</p>
          </details>
          <details>
            <summary>Can I cancel?</summary>
            <p>The sandbox checkout grants a test subscription with no charge. Refund and renewal terms are configured by the owner and linked in the footer.</p>
          </details>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}

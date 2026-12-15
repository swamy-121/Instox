import Link from "next/link";
import { getAllQuotes, getSectors } from "@/lib/market";
import { inr, pct } from "@/lib/format";
import { ModeBadge } from "@/components/common";

export const dynamic = "force-dynamic";

function tileColor(change: number) {
  if (change > 1.2) return { background: "#d9f3e4", borderColor: "#b7e3cc" };
  if (change > 0) return { background: "#edf9f2", borderColor: "#d2ecdd" };
  if (change < -1.2) return { background: "#fde8e6", borderColor: "#f8cfca" };
  if (change < 0) return { background: "#fef4f3", borderColor: "#f9dfdb" };
  return { background: "#f5f7f9", borderColor: "var(--border)" };
}

export default async function SectorsPage({ searchParams }: { searchParams: Promise<{ sector?: string }> }) {
  const sp = await searchParams;
  const sectors = getSectors();
  const selected = sp.sector || sectors[0]?.sector || "";
  const quotes = getAllQuotes().filter((q) => q.sector === selected).sort((a, b) => b.changePct - a.changePct);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="breadcrumb"><Link href="/app/markets">Markets</Link> / Sector heatmap</div>
          <div className="row wrap" style={{ marginBottom: 6 }}>
            <h1>Sector heatmap</h1>
            <ModeBadge />
          </div>
          <p>Equal-weighted average of constituent moves. Colour always comes with a signed value.</p>
        </div>
      </div>

      <div className="heat" style={{ marginBottom: 16 }}>
        {sectors.map((s) => (
          <Link key={s.sector} href={`/app/markets/sectors?sector=${encodeURIComponent(s.sector)}`} className="heat-tile" style={{ ...tileColor(s.changePct), borderColor: s.sector === selected ? "var(--primary)" : undefined }}>
            <div className="heat-name">{s.sector}</div>
            <div>
              <div className={`heat-val ${s.changePct >= 0 ? "gain" : "loss"}`}>{pct(s.changePct)}</div>
              <div className="xs muted">{s.advances} up · {s.declines} down</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-head">
            <h3>{selected} constituents</h3>
            <span className="hint">{quotes.length} instruments</span>
          </div>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr><th>Symbol</th><th className="num">LTP</th><th className="num">Change</th></tr>
              </thead>
              <tbody>
                {quotes.map((q) => (
                  <tr key={q.instrumentId}>
                    <td><Link href={`/app/stocks/${encodeURIComponent(q.instrumentId)}`} className="sym">{q.symbol}</Link></td>
                    <td className="num">{inr(q.ltp)}</td>
                    <td className={`num ${q.changePct >= 0 ? "gain" : "loss"}`}>{pct(q.changePct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h3>How this is calculated</h3></div>
          <div className="card-body">
            <p className="small muted" style={{ lineHeight: 1.7 }}>
              Each sector value is the equal-weighted mean of its constituents&apos; percentage change against the previous
              close. One timestamp basis is used for every tile. A sector with a missing constituent is not silently
              reweighted; the count shows how many instruments contributed.
            </p>
            <div className="divider" />
            <div className="kv">
              <div><dt>Sectors covered</dt><b>{sectors.length}</b></div>
              <div><dt>Instruments</dt><b>{getAllQuotes().length}</b></div>
              <div><dt>Data mode</dt><b>FIXTURE</b></div>
            </div>
            <p className="help" style={{ marginTop: 12 }}>
              Sector classification is a product fixture. A production build maps it to an approved instrument master.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

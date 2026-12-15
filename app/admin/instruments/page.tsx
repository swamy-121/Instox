import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { readDb } from "@/lib/store";
import { MARKET_LABEL, TYPE_LABEL, toPickerRows } from "@/lib/instruments";
import { InstrumentForm, InstrumentToggle } from "@/components/client/admin";

export const dynamic = "force-dynamic";

export default async function InstrumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; market?: string; type?: string; venue?: string }>;
}) {
  const me = (await getSessionUser())!;
  const sp = await searchParams;

  if (me.role !== "superadmin") {
    return (
      <div className="card card-pad" style={{ padding: 36, textAlign: "center" }}>
        <span className="badge badge-gray">Restricted</span>
        <h2 style={{ fontSize: 16, margin: "10px 0 6px" }}>The instrument master needs the Owner Admin</h2>
        <p className="small muted">Staff cannot add or deactivate instruments. This is enforced on the server.</p>
      </div>
    );
  }

  const db = await readDb();
  const rows = toPickerRows(db.instruments);
  const term = (sp.q || "").trim().toUpperCase();
  const filtered = rows.filter(
    (i) =>
      (!term || i.symbol.includes(term) || (i.underlyingSymbol ?? "").includes(term) || i.id.toUpperCase().includes(term)) &&
      (!sp.market || i.market === sp.market) &&
      (!sp.type || i.instrumentType === sp.type) &&
      (!sp.venue || i.venue === sp.venue),
  );
  const markets = Array.from(new Set(rows.map((i) => i.market))).sort();
  const types = Array.from(new Set(rows.map((i) => i.instrumentType))).sort();
  const venues = Array.from(new Set(rows.map((i) => i.venue))).sort();
  const active = rows.filter((i) => i.active).length;
  const href = (patch: { market?: string; type?: string; venue?: string }) => {
    const q = new URLSearchParams();
    if (sp.q) q.set("q", sp.q);
    const m = patch.market !== undefined ? patch.market : sp.market;
    const t = patch.type !== undefined ? patch.type : sp.type;
    const v = patch.venue !== undefined ? patch.venue : sp.venue;
    if (m) q.set("market", m);
    if (t) q.set("type", t);
    if (v) q.set("venue", v);
    return `/admin/instruments${q.toString() ? `?${q.toString()}` : ""}`;
  };

  return (
    <div>
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ fontSize: 19 }}>Instrument master</h1>
          <p>Every contract a research idea can use. {rows.length} entries · {active} active. Adding an instrument does not connect a feed or start automatic tracking.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head" style={{ flexWrap: "wrap" }}>
          <form action="/admin/instruments" className="search" style={{ margin: 0, maxWidth: 360, flex: "1 1 220px" }} role="search">
            <input name="q" defaultValue={sp.q || ""} placeholder="Search symbol, underlying or ID" aria-label="Search instruments" />
          </form>
          <span className="hint">{filtered.length} shown</span>
        </div>
        <div className="card-body" style={{ paddingBottom: 10 }}>
          <div className="chips" style={{ marginBottom: 6 }}>
            <span className="chip-label">Market</span>
            <Link href={href({ market: "" })} className={`chip ${!sp.market ? "active" : ""}`}>All</Link>
            {markets.map((m) => (
              <Link key={m} href={href({ market: m })} className={`chip ${sp.market === m ? "active" : ""}`}>{MARKET_LABEL[m as keyof typeof MARKET_LABEL] ?? m}</Link>
            ))}
          </div>
          <div className="chips" style={{ marginBottom: 6 }}>
            <span className="chip-label">Type</span>
            <Link href={href({ type: "" })} className={`chip ${!sp.type ? "active" : ""}`}>All</Link>
            {types.map((t) => (
              <Link key={t} href={href({ type: t })} className={`chip ${sp.type === t ? "active" : ""}`}>{TYPE_LABEL[t as keyof typeof TYPE_LABEL] ?? t}</Link>
            ))}
          </div>
          <div className="chips">
            <span className="chip-label">Venue</span>
            <Link href={href({ venue: "" })} className={`chip ${!sp.venue ? "active" : ""}`}>All</Link>
            {venues.map((v) => (
              <Link key={v} href={href({ venue: v })} className={`chip ${sp.venue === v ? "active" : ""}`}>{v}</Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head"><h3>Contracts</h3><span className="hint">deactivated entries stay in history</span></div>
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead><tr><th>Contract</th><th>Market / type</th><th>Venue</th><th>Expiry</th><th className="num">Lot</th><th className="num">Tick</th><th>Tracking</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id}>
                  <td>
                    <span className="sym">{i.symbol}</span>
                    <div className="sym-sub">{i.id}</div>
                  </td>
                  <td className="small">{MARKET_LABEL[i.market as keyof typeof MARKET_LABEL] ?? i.market}<div className="sym-sub">{TYPE_LABEL[i.instrumentType as keyof typeof TYPE_LABEL] ?? i.instrumentType}{i.instrumentType === "option" ? ` · ${i.strike} ${i.right}` : ""}</div></td>
                  <td className="small">{i.venue}</td>
                  <td className="small muted">{i.expiry ?? "—"}</td>
                  <td className="num">{i.lotSize}</td>
                  <td className="num">{i.tickSize}</td>
                  <td className="small">{i.providerId ? "Auto · verified" : "Manual tracking"}<div className="sym-sub">{i.priceSource}</div></td>
                  <td><span className={`badge ${i.active ? "badge-green" : "badge-gray"}`}>{i.active ? "Active" : "Inactive"}</span></td>
                  <td className="num"><InstrumentToggle inst={i} /></td>
                </tr>
              ))}
              {filtered.length === 0 ? <tr><td colSpan={9}><div className="empty"><h3>No contracts match</h3><p>Clear a filter to see the master again.</p></div></td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="mobile-list">
          {filtered.slice(0, 40).map((i) => (
            <div key={i.id} className="tipcard">
              <div className="between">
                <div>
                  <div className="sym">{i.symbol}</div>
                  <div className="sym-sub">{i.venue} · {TYPE_LABEL[i.instrumentType as keyof typeof TYPE_LABEL] ?? i.instrumentType}{i.expiry ? ` · ${i.expiry}` : ""}</div>
                </div>
                <span className={`badge ${i.active ? "badge-green" : "badge-gray"}`}>{i.active ? "Active" : "Inactive"}</span>
              </div>
              <div className="kv">
                <div><dt>Market</dt><b>{MARKET_LABEL[i.market as keyof typeof MARKET_LABEL] ?? i.market}</b></div>
                <div><dt>Lot / tick</dt><b>{i.lotSize} / {i.tickSize}</b></div>
                <div><dt>Tracking</dt><b>{i.providerId ? "Auto" : "Manual"}</b></div>
                <div><dt>Quote unit</dt><b>{i.quoteUnit}</b></div>
              </div>
              <InstrumentToggle inst={i} />
            </div>
          ))}
          {filtered.length === 0 ? <div className="empty"><h3>No contracts match</h3><p>Clear a filter to see the master again.</p></div> : null}
          {filtered.length > 40 ? <p className="help">Showing the first 40 of {filtered.length}. Use a filter to narrow.</p> : null}
        </div>
      </div>

      <InstrumentForm />
      <p className="help" style={{ marginTop: 10 }}>
        Staging fixture examples are labelled. Commodity, currency, forex and crypto entries have no feed, so their ideas stay on Manual tracking.
      </p>
    </div>
  );
}

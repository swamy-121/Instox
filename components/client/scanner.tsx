"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
async function api(path: string, body: Record<string, unknown>, method = "POST") {
  const res = await fetch(`/api/v1/${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || "Request failed.");
  return json.data as { name?: string };
}

type Row = {
  id: string;
  symbol: string;
  direction: string;
  rsi14: number;
  ema20: number;
  ema50: number;
  close: number;
  cprLower: number;
  cprUpper: number;
  sector: string;
};

type Saved = { id: string; name: string; rules: Record<string, string | number | boolean>; createdAt: string };

export function SaveFilter({ rules }: { rules: Record<string, string | number | boolean> }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="row wrap" style={{ gap: 8, alignItems: "flex-end" }}>
      <div className="field" style={{ margin: 0, minWidth: 200 }}>
        <label htmlFor="of-name">Save these filters</label>
        <input id="of-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. ATM calls, IV over 20" maxLength={40} />
      </div>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setMsg("");
          try {
            await api("saved-scans", { name, kind: "options", rules });
            setName("");
            setMsg("Saved.");
            router.refresh();
          } catch (e) {
            setMsg((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Saving…" : "Save filter"}
      </button>
      {msg ? <span className="xs muted">{msg}</span> : null}
    </div>
  );
}

export function CustomScanner({ rows, premium, saved: initialSaved = [] }: { rows: Row[]; premium: boolean; saved?: Saved[] }) {
  const router = useRouter();
  const [minRsi, setMinRsi] = useState(45);
  const [maxRsi, setMaxRsi] = useState(70);
  const [direction, setDirection] = useState("ANY");
  const [trendOnly, setTrendOnly] = useState(true);
  const [sector, setSector] = useState("ALL");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const rules = { minRsi, maxRsi, direction, trendOnly, sector };

  async function save() {
    setSaving(true);
    setErr("");
    setNote("");
    try {
      const data = await api("saved-scans", { name, kind: "equity", rules });
      setNote(`Saved “${data.name}”. It stays in this account.`);
      setName("");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function load(s: Saved) {
    const r = s.rules;
    if (typeof r.minRsi === "number") setMinRsi(r.minRsi);
    if (typeof r.maxRsi === "number") setMaxRsi(r.maxRsi);
    if (typeof r.direction === "string") setDirection(r.direction);
    if (typeof r.trendOnly === "boolean") setTrendOnly(r.trendOnly);
    if (typeof r.sector === "string") setSector(r.sector);
    setNote(`Loaded “${s.name}”.`);
  }

  async function remove(s: Saved) {
    if (!confirm(`Delete the saved scan “${s.name}”?`)) return;
    try {
      await api(`saved-scans/${s.id}`, {}, "DELETE");
      setNote(`Deleted “${s.name}”.`);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function rename(s: Saved) {
    const next = prompt("New name for this scan:", s.name);
    if (!next) return;
    try {
      await api(`saved-scans/${s.id}`, { name: next }, "PATCH");
      setNote("Name updated.");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const sectors = useMemo(() => Array.from(new Set(rows.map((r) => r.sector))).sort(), [rows]);
  const results = rows.filter((r) => {
    if (r.rsi14 < minRsi || r.rsi14 > maxRsi) return false;
    if (direction !== "ANY" && r.direction !== direction) return false;
    if (trendOnly && !(r.close > r.ema20 && r.ema20 > r.ema50)) return false;
    if (sector !== "ALL" && r.sector !== sector) return false;
    return true;
  });

  if (!premium) {
    return (
      <div className="card card-pad" style={{ textAlign: "center", padding: 40 }}>
        <span className="badge badge-amber">Premium</span>
        <h2 style={{ fontSize: 17, margin: "12px 0 8px" }}>Custom scans are a Premium feature</h2>
        <p className="small muted" style={{ maxWidth: 460, margin: "0 auto 16px" }}>
          Build typed rules with bounded thresholds, save them and re-run them on the same strategy version. Entitlement
          is checked on the server; free plans never receive the result rows.
        </p>
        <Link href="/app/plans" className="btn">View Premium plan</Link>
      </div>
    );
  }

  return (
    <div className="split-l">
      <div className="card">
        <div className="card-head"><h3>Scan rules</h3><span className="badge badge-gray">pulse-v1.0</span></div>
        <div className="card-body">
          <div className="field">
            <label>Universe</label>
            <select className="input" value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="ALL">Nifty fixture universe</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Direction</label>
            <select className="input" value={direction} onChange={(e) => setDirection(e.target.value)}>
              <option value="ANY">Any</option>
              <option value="BUY">BUY</option>
              <option value="SELL">SELL</option>
              <option value="SIDEWAYS">SIDEWAYS</option>
            </select>
          </div>
          <div className="field-row">
            <div className="field">
              <label>RSI14 minimum</label>
              <input type="number" className="input" value={minRsi} min={0} max={100} onChange={(e) => setMinRsi(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>RSI14 maximum</label>
              <input type="number" className="input" value={maxRsi} min={0} max={100} onChange={(e) => setMaxRsi(Number(e.target.value))} />
            </div>
          </div>
          <label className="checkbox" style={{ marginBottom: 14 }}>
            <input type="checkbox" checked={trendOnly} onChange={(e) => setTrendOnly(e.target.checked)} />
            <span>Require price &gt; EMA20 &gt; EMA50</span>
          </label>
          {minRsi > maxRsi ? <div className="error-text" style={{ marginBottom: 10 }}>RSI minimum must not exceed the maximum.</div> : null}
          <div className="form-note">
            Rules are evaluated against the latest closed candle snapshot. The API accepts typed operators and bounds; it
            never executes arbitrary code.
          </div>
          <div className="divider" />
          <div className="field">
            <label htmlFor="scan-name">Save this scan</label>
            <div className="row" style={{ gap: 8 }}>
              <input id="scan-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Trend pullback" maxLength={40} />
              <button className="btn btn-sm" type="button" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save"}</button>
            </div>
            {note ? <span className="help">{note}</span> : null}
            {err ? <span className="error-text">{err}</span> : null}
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <div className="xs faint">Saved scans ({initialSaved.length} of 10)</div>
            {initialSaved.length === 0 ? <p className="small muted">No saved scans yet. Set the rules, then name and save them.</p> : null}
            {initialSaved.map((s) => (
              <div key={s.id} className="between small">
                <button type="button" className="btn-link" onClick={() => load(s)}>{s.name}</button>
                <span className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn-link" onClick={() => rename(s)}>Rename</button>
                  <button type="button" className="btn-link" style={{ color: "var(--loss)" }} onClick={() => remove(s)}>Delete</button>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Preview</h3>
          <span className="hint">{results.length} matches</span>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr><th>Symbol</th><th>Read</th><th className="num">RSI14</th><th className="num">Close</th><th className="num">CPR band</th></tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id}>
                  <td><Link href={`/app/pulse/${r.id}`} className="sym">{r.symbol}</Link></td>
                  <td><span className={`badge ${r.direction === "BUY" ? "badge-green" : r.direction === "SELL" ? "badge-red" : "badge-blue"}`}>{r.direction}</span></td>
                  <td className="num">{r.rsi14}</td>
                  <td className="num">{r.close.toFixed(2)}</td>
                  <td className="num">{r.cprLower}–{r.cprUpper}</td>
                </tr>
              ))}
              {results.length === 0 ? (
                <tr><td colSpan={5}><div className="empty"><h3>No contracts match</h3><p>Loosen a threshold. A scan that finds nothing is a valid result, not an error.</p></div></td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../icons";

type Inst = { id: string; symbol: string; ltp?: number };

async function api(path: string, body: Record<string, unknown>, method = "POST") {
  const res = await fetch(`/api/v1/${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    const err = new Error(json?.error?.message || "Request failed.") as Error & { fieldErrors?: Record<string, string> };
    err.fieldErrors = json?.error?.fieldErrors;
    throw err;
  }
  return json.data;
}

function Notice({ text, tone = "info" }: { text: string; tone?: "info" | "good" | "bad" | "warn" }) {
  if (!text) return null;
  return (
    <div className={`alertbar ${tone}`} style={{ marginTop: 10 }} role="status">
      {text}
    </div>
  );
}

export function WatchButton({ instrumentId, initial, compact }: { instrumentId: string; initial?: boolean; compact?: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(!!initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span className="row wrap" style={{ gap: 8 }}>
      <button
        type="button"
        className={`btn ${on ? "btn-soft" : "btn-ghost"} ${compact ? "btn-sm" : ""}`}
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          const next = !on;
          try {
            await api("watchlists/items", { instrumentId, action: next ? "add" : "remove" });
            setOn(next);
            router.refresh();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Icon name="watchlist" size={14} /> {on ? "Watching" : "Watch"}
      </button>
      {err ? <span className="error-text">{err}</span> : null}
    </span>
  );
}

type SignalRow = {
  id: string;
  instrumentId: string;
  symbol: string;
  direction: string;
  close: number;
  changePct: number;
  rsi14: number;
  ema20: number;
  ema50: number;
  cprLower: number;
  cprUpper: number;
  score: number;
};

export function ScanRunner({ initialRows, premium, initialTab = "ALL", asOfLabel }: { initialRows: SignalRow[]; premium: boolean; initialTab?: string; asOfLabel?: string }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [note, setNote] = useState<{ text: string; tone: "info" | "good" | "bad" | "warn" }>({ text: "", tone: "info" });

  async function run(direction = tab) {
    setBusy(true);
    setStatus("Scanning the Nifty universe…");
    setNote({ text: "", tone: "info" });
    try {
      const data = await api("scans", { direction });
      await new Promise((r) => setTimeout(r, 450));
      setRows(data.rows);
      setStatus(`Scan complete · ${data.counts.scanned} scanned · ${data.counts.eligible} qualified · ${data.counts.excluded} without a setup`);
    } catch (e) {
      setStatus("");
      setNote({ text: (e as Error).message, tone: "bad" });
    } finally {
      setBusy(false);
    }
  }

  async function pick(next: string) {
    setTab(next);
    router.replace(next === "ALL" ? "/app/pulse" : `/app/pulse?direction=${encodeURIComponent(next)}`, { scroll: false });
    if (next === "OPTIONS") {
      if (!premium) {
        setNote({ text: "The options scan is a Premium feature. Free plans see the lock, not the results.", tone: "warn" });
        return;
      }
    }
    await run(next);
  }

  const filtered = tab === "ALL" || tab === "OPTIONS" ? rows : rows.filter((r) => r.direction === tab);

  return (
    <div>
      <div className="tabs" style={{ marginBottom: 14 }}>
        {["ALL", "BUY", "SELL", "SIDEWAYS", "OPTIONS"].map((t) => (
          <button key={t} type="button" className={`tab ${tab === t ? "active" : ""}`} onClick={() => pick(t)}>
            {t}
            {t === "OPTIONS" && !premium ? " 🔒" : ""}
          </button>
        ))}
      </div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div className="small muted">
          {status || (asOfLabel ? `Scanned ${asOfLabel} · Nifty 100 universe (40 loaded) · daily completed sessions` : "Not scanned in this session")}
        </div>
        <button className="btn btn-sm" onClick={() => run()} disabled={busy}>
          <Icon name="pulse" size={14} /> {busy ? "Scanning…" : "Run scan"}
        </button>
      </div>
      {busy ? <div className="skeleton" style={{ height: 4, marginBottom: 10 }} /> : null}
      <Notice text={note.text} tone={note.tone} />
      {tab === "OPTIONS" && !premium ? (
        <div className="card card-pad" style={{ marginTop: 12, textAlign: "center" }}>
          <span className="badge badge-amber">Premium</span>
          <h3 style={{ fontSize: 15, margin: "10px 0 6px" }}>Options scan is locked</h3>
          <p className="small muted" style={{ maxWidth: 420, margin: "0 auto 14px" }}>
            Filter CE and PE contracts by delta, gamma, IV and premium. Entitlement is checked on the server, so free
            plans never receive premium rows.
          </p>
          <Link href="/app/plans" className="btn">View Premium plan</Link>
        </div>
      ) : (
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table className="data">
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Direction</th>
                <th className="num">Close</th>
                <th className="num">RSI14</th>
                <th className="num">EMA20</th>
                <th className="num">EMA50</th>
                <th className="num">CPR band</th>
                <th className="num">Score</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/app/pulse/${r.id}`} className="sym">{r.symbol}</Link>
                  </td>
                  <td>
                    <span className={`badge ${r.direction === "BUY" ? "badge-green" : r.direction === "SELL" ? "badge-red" : r.direction === "SIDEWAYS" ? "badge-blue" : "badge-gray"}`}>
                      {r.direction === "NO_SIGNAL" ? "No setup" : r.direction}
                    </span>
                  </td>
                  <td className="num">{r.close.toFixed(2)}</td>
                  <td className="num">{r.rsi14}</td>
                  <td className="num">{r.ema20}</td>
                  <td className="num">{r.ema50}</td>
                  <td className="num">{r.cprLower}–{r.cprUpper}</td>
                  <td className="num strong">{r.score}</td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty">
                      <h3>No rows for this filter</h3>
                      <p>No instrument met every rule in this rule set. The engine does not force a call when filters disagree.</p>
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function WatchlistAdd({ instruments }: { instruments: Inst[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const filtered = useMemo(() => {
    if (!value) return instruments.slice(0, 6);
    return instruments.filter((i) => i.symbol.toLowerCase().includes(value.toLowerCase())).slice(0, 6);
  }, [value, instruments]);

  async function add(id: string) {
    try {
      await api("watchlists/items", { instrumentId: id, action: "add" });
      setValue("");
      setNote("Added to your watchlist.");
      router.refresh();
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  return (
    <div>
      <div className="row" style={{ gap: 8 }}>
        <input className="input" placeholder="Search a symbol, e.g. INFY" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Search instruments to watch" />
      </div>
      {value ? (
        <div className="stack" style={{ gap: 4, marginTop: 8 }}>
          {filtered.map((i) => (
            <button key={i.id} type="button" className="between" style={{ background: "var(--canvas)", border: "1px solid var(--border-soft)", borderRadius: 8, padding: "8px 10px", cursor: "pointer" }} onClick={() => add(i.id)}>
              <span className="small strong">{i.symbol}</span>
              <span className="xs faint">Add</span>
            </button>
          ))}
          {filtered.length === 0 ? <p className="help">No matching instrument.</p> : null}
        </div>
      ) : null}
      <Notice text={note} tone="good" />
    </div>
  );
}

export function WatchRemove({ instrumentId }: { instrumentId: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  return (
    <span>
      <button
        type="button"
        className="btn-link"
        style={{ color: "var(--loss)" }}
        onClick={async () => {
          setErr("");
          try {
            await api("watchlists/items", { instrumentId, action: "remove" });
            router.refresh();
          } catch (e) {
            setErr((e as Error).message);
          }
        }}
      >
        Remove
      </button>
      {err ? <div className="error-text">{err}</div> : null}
    </span>
  );
}

export function AlertCreate({ instruments, initialInstrumentId }: { instruments: Inst[]; initialInstrumentId?: string }) {
  const router = useRouter();
  const known = initialInstrumentId && instruments.some((i) => i.id === initialInstrumentId) ? initialInstrumentId : "";
  const [inst, setInst] = useState(known || instruments[0]?.id || "");
  const [condition, setCondition] = useState("above");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; tone: "info" | "good" | "bad" | "warn" }>({ text: "", tone: "info" });

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const created = await api("alerts", { instrumentId: inst, condition, price: Number(price) });
          const sym = instruments.find((i) => i.id === inst)?.symbol ?? inst;
          setNote({ text: `Alert saved for ${sym} ${condition === "above" ? "above" : "below"} ₹${Number(price)}. It is in the list now.`, tone: "good" });
          setPrice("");
          router.refresh();
          return created;
        } catch (err) {
          setNote({ text: (err as Error).message, tone: "bad" });
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="help" style={{ marginBottom: 10 }}>
        Alert for <strong>{instruments.find((i) => i.id === inst)?.symbol ?? "—"}</strong>. Change the instrument here if it is not the one you meant.
      </p>
      <div className="field-row">
        <div className="field">
          <label htmlFor="alert-inst">Instrument</label>
          <select id="alert-inst" className="input" value={inst} onChange={(e) => setInst(e.target.value)}>
            {instruments.map((i) => (
              <option key={i.id} value={i.id}>{i.symbol}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="alert-cond">Condition</label>
          <select id="alert-cond" className="input" value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option value="above">Price goes above</option>
            <option value="below">Price goes below</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="alert-price">Price (₹)</label>
        <input id="alert-price" className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 1300" required />
      </div>
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Create alert"}</button>
      <Notice text={note.text} tone={note.tone} />
    </form>
  );
}

export function AlertRowActions({ id, enabled }: { id: string; enabled: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  return (
    <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
      <button
        type="button"
        className={`btn btn-sm ${on ? "btn-ghost" : "btn-soft"}`}
        onClick={async () => {
          await api(`alerts/${id}`, { enabled: !on }, "PATCH").catch(() => undefined);
          setOn(!on);
          router.refresh();
        }}
      >
        {on ? "Pause" : "Resume"}
      </button>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={async () => {
          await api(`alerts/${id}`, {}, "DELETE").catch(() => undefined);
          router.refresh();
        }}
      >
        Delete
      </button>
    </div>
  );
}

export function PaperForm({ instruments }: { instruments: Inst[] }) {
  const router = useRouter();
  const [inst, setInst] = useState(instruments[0]?.id ?? "");
  const [side, setSide] = useState("BUY");
  const [qty, setQty] = useState("10");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (!Number.isInteger(Number(qty)) || Number(qty) < 1) {
          setNote("Enter a whole quantity of at least 1.");
          setBusy(false);
          return;
        }
        try {
          const data = await api("paper/transactions", { instrumentId: inst, side, qty: Number(qty) });
          setNote(`Simulated ${side} of ${qty} at ₹${data.price} · fee ₹${data.fee}. No broker order was placed.`);
          router.refresh();
        } catch (err) {
          setNote((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="field">
        <label htmlFor="pp-inst">Instrument</label>
        <select id="pp-inst" className="input" value={inst} onChange={(e) => setInst(e.target.value)}>
          {instruments.map((i) => <option key={i.id} value={i.id}>{i.symbol}</option>)}
        </select>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="pp-side">Side</label>
          <select id="pp-side" className="input" value={side} onChange={(e) => setSide(e.target.value)}>
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pp-qty">Quantity</label>
          <input id="pp-qty" className="input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
      </div>
      <button className="btn" disabled={busy}>{busy ? "Filling…" : "Add simulated trade"}</button>
      <Notice text={note} tone="good" />
    </form>
  );
}

export function Checkout({ planId, label, price }: { planId: string; label: string; price: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ orderId: string; endAt: string } | null>(null);
  const [error, setError] = useState("");

  if (done) {
    return (
      <div className="alertbar good" style={{ display: "block", marginTop: 12 }}>
        <strong>Sandbox payment accepted.</strong> Order {done.orderId}. Premium is active until{" "}
        {new Date(done.endAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}. No money was charged.
        <div style={{ marginTop: 10 }}>
          <Link href="/app/options/chain" className="btn btn-sm">Open the options desk</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <button
        className="btn btn-lg btn-block"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const data = await api("billing/orders", { planId });
            setDone({ orderId: data.order.id, endAt: data.subscription.endAt });
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Processing…" : `Pay ${price} · sandbox`}
      </button>
      {error ? <div className="alertbar bad" style={{ marginTop: 10 }}>{error}</div> : null}
      <p className="help" style={{ marginTop: 8 }}>
        {label}. Sandbox mode: no card details are collected and no charge is made. A production build verifies a signed
        webhook before granting access.
      </p>
    </div>
  );
}

export function ProfileForm({ name }: { name: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [note, setNote] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("me/settings", { name: value }, "PATCH");
          setNote("Profile saved.");
          router.refresh();
        } catch (err) {
          setNote((err as Error).message);
        }
      }}
    >
      <div className="field">
        <label htmlFor="pf-name">Full name</label>
        <input id="pf-name" className="input" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <button className="btn btn-sm">Save</button>
      <Notice text={note} tone="good" />
    </form>
  );
}

export function SettingsForm({ initial }: { initial: { tips: boolean; product: boolean; push: boolean } }) {
  const [prefs, setPrefs] = useState(initial);
  const [note, setNote] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem("instox.prefs");
      if (raw) setPrefs({ ...initial, ...(JSON.parse(raw) as typeof initial) });
    } catch {
      /* ignore unreadable storage */
    }
  }, [initial]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          localStorage.setItem("instox.prefs", JSON.stringify(prefs));
          setNote("Preferences saved in this browser. Push delivery is disabled in this sandbox, so no notification is sent.");
        } catch {
          setNote("This browser blocked storage, so the preferences were not saved. Push delivery is disabled in this sandbox.");
        }
      }}
    >
      <div className="stack" style={{ gap: 10 }}>
        <label className="checkbox"><input type="checkbox" checked={prefs.tips} onChange={(e) => setPrefs({ ...prefs, tips: e.target.checked })} /> <span>Notify me when a tip I follow hits entry, target or stop</span></label>
        <label className="checkbox"><input type="checkbox" checked={prefs.product} onChange={(e) => setPrefs({ ...prefs, product: e.target.checked })} /> <span>Product updates and research summaries</span></label>
        <label className="checkbox"><input type="checkbox" checked={prefs.push} onChange={(e) => setPrefs({ ...prefs, push: e.target.checked })} /> <span>Allow browser push notifications</span></label>
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn btn-sm">Save preferences</button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            if (typeof Notification === "undefined") return setNote("Push is not supported in this browser.");
            Notification.requestPermission().then((p) => setNote(p === "granted" ? "Push permission granted. Server delivery is disabled in sandbox." : "Push permission was not granted."));
          }}
        >
          Enable push
        </button>
      </div>
      <Notice text={note} tone="info" />
      <div className="divider" />
      <button
        type="button"
        className="btn btn-danger btn-sm"
        onClick={() => setNote("Deletion needs re-authentication and is not available in the sandbox. The request flow is documented in the blueprint.")}
      >
        Request account deletion
      </button>
    </form>
  );
}

export function AiChat({ limit, initialUsed = 0 }: { limit: number; initialUsed?: number }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [used, setUsed] = useState(initialUsed);
  const [error, setError] = useState("");

  async function send(text: string) {
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    try {
      const data = await api("ai/chat", { message: text });
      setMessages((m) => [...m, { role: "assistant", content: data.text, evidence: data.evidence }]);
      setUsed(data.quota.used);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const suggestions = ["How does RELIANCE look on the Pulse rules?", "Compare HDFCBANK and ICICIBANK", "What limits should I watch on my INFY idea?"];

  return (
    <div>
      <div className="between" style={{ marginBottom: 10 }}>
        <span className="small muted">Rule-based · evidence from closed sample candles</span>
        <span className="badge badge-gray">{used}/{limit} today</span>
      </div>
      <div className="chat" aria-live="polite">
        {messages.length === 0 ? (
          <div className="card card-pad" style={{ background: "#f9fbfc" }}>
            <div className="row" style={{ marginBottom: 8 }}>
              <span className="chat-avatar">AI</span>
              <span className="small strong">INSTOX explainer</span>
            </div>
            <p className="small muted" style={{ lineHeight: 1.65 }}>
              I answer with indicator facts, timestamps and limitations. I do not give buy or sell directives, and I cannot
              promise returns. Ask about a symbol, a comparison, or use the tip checker.
            </p>
            <div className="suggest" style={{ marginTop: 12 }}>
              {suggestions.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        ) : null}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.role === "assistant" ? <span className="chat-avatar">AI</span> : null}
            <div className="msg-bubble">
              {m.content}
              {m.evidence?.length ? (
                <div className="kv" style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
                  {m.evidence.map((e) => (
                    <div key={e.label}><dt>{e.label}</dt><b>{e.value}</b></div>
                  ))}
                </div>
              ) : null}
            </div>
            {m.role === "user" ? <span className="chat-avatar">You</span> : null}
          </div>
        ))}
        {busy ? <div className="msg assistant"><span className="chat-avatar">AI</span><div className="msg-bubble muted">Reading the fixture data…</div></div> : null}
      </div>
      <Notice text={error} tone="bad" />
      <div className="chat-input" style={{ marginTop: 12 }}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder="Ask about a symbol, a trend, or a risk level…"
          aria-label="Message"
        />
        <button className="btn" onClick={() => send(input)} disabled={busy || used >= limit}>{used >= limit ? "Limit reached" : "Send"}</button>
      </div>
      <p className="help" style={{ marginTop: 8 }}>
        Daily quota {limit} messages. Answers use approved read-only market data. No broker tools, no order placement, no
        personal advice.
      </p>
    </div>
  );
}

export function TipChecker({ instruments, limit }: { instruments: Inst[]; limit: number }) {
  const [inst, setInst] = useState(instruments[0]?.id ?? "");
  const [side, setSide] = useState("BUY");
  const [entry, setEntry] = useState("");
  const [stop, setStop] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<null | {
    verdict: string;
    riskReward: number;
    risk: number;
    reward: number;
    checks: { label: string; pass: boolean; detail: string }[];
    quota: { used: number; limit: number };
    disclaimer: string;
  }>(null);
  const [error, setError] = useState("");

  return (
    <div className="split-l">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const data = await api("ai/tip-check", { instrumentId: inst, side, entry: Number(entry), stop: Number(stop), target: Number(target) });
            setResult(data);
          } catch (err) {
            setResult(null);
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <label htmlFor="tc-inst">Symbol</label>
          <select id="tc-inst" className="input" value={inst} onChange={(e) => setInst(e.target.value)}>
            {instruments.map((i) => <option key={i.id} value={i.id}>{i.symbol}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tc-side">Side</label>
          <select id="tc-side" className="input" value={side} onChange={(e) => setSide(e.target.value)}>
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
        </div>
        <div className="field-row">
          <div className="field"><label htmlFor="tc-entry">Entry</label><input id="tc-entry" className="input" inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} required /></div>
          <div className="field"><label htmlFor="tc-stop">Stop</label><input id="tc-stop" className="input" inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} required /></div>
        </div>
        <div className="field"><label htmlFor="tc-target">Target</label><input id="tc-target" className="input" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} required /></div>
        <button className="btn btn-block" disabled={busy}>{busy ? "Checking…" : "Check idea"}</button>
        <Notice text={error} tone="bad" />
        <p className="help" style={{ marginTop: 8 }}>Limit: {limit} checks per IST day. Zero-risk or inverted levels are rejected.</p>
      </form>

      <div className="card">
        <div className="card-head"><h2>Check result</h2>{result ? <span className={`badge ${result.verdict === "ALIGNED" ? "badge-green" : result.verdict === "MIXED" ? "badge-amber" : "badge-red"}`}>{result.verdict}</span> : null}</div>
        <div className="card-body">
          {result ? (
            <div className="stack" style={{ gap: 12 }}>
              <div className="grid g2">
                <div><div className="xs faint">Risk / reward</div><div className="strong tnum">1 : {result.riskReward}</div></div>
                <div><div className="xs faint">Risk per unit</div><div className="strong tnum">₹{result.risk.toFixed(2)}</div></div>
              </div>
              <div className="stack" style={{ gap: 8 }}>
                {result.checks.map((c) => (
                  <div key={c.label} className="between" style={{ borderBottom: "1px solid var(--border-soft)", paddingBottom: 7 }}>
                    <div>
                      <div className="small">{c.label}</div>
                      <div className="xs faint">{c.detail}</div>
                    </div>
                    <span className={`badge ${c.pass ? "badge-green" : "badge-red"}`}>{c.pass ? "PASS" : "FAIL"}</span>
                  </div>
                ))}
              </div>
              <p className="help">{result.disclaimer}</p>
            </div>
          ) : (
            <div className="empty">
              <h3>No check yet</h3>
              <p>Enter a side, entry, stop and target to see the rule checks and the risk-to-reward ratio.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await api("auth/logout", {}).catch(() => undefined);
        router.push("/");
        router.refresh();
      }}
    >
      <Icon name="logout" size={14} /> {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}

export function CopyText({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          alert(text);
        }
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

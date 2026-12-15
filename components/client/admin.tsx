"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";

async function post(path: string, body: Record<string, unknown>, method = "POST") {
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

const ADMIN_LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/tips", label: "Research" },
  { href: "/admin/instruments", label: "Instruments" },
  { href: "/admin/integrations", label: "Integrations" },
  { href: "/admin/plans", label: "Plans" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/strategies", label: "Strategies" },
  { href: "/admin/data", label: "Market data" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/referrals", label: "Referrals" },
  { href: "/admin/ai", label: "AI config" },
  { href: "/admin/roles", label: "Roles" },
  { href: "/admin/settings", label: "Settings" },
];

const isActive = (href: string, pathname: string) =>
  href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

export function AdminConsoleHead({ name, role }: { name: string; role: string }) {
  const pathname = usePathname();
  const overview = pathname === "/admin";
  return (
    <div className="admin-console">
      {overview ? <h1>Operations console</h1> : <span className="admin-console-eyebrow">Operations console</span>}
      <p>{name} · {role} · fixture environment · all actions are audited</p>
    </div>
  );
}

export function AdminNav({ role = "admin" }: { role?: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = role === "superadmin" ? ADMIN_LINKS : ADMIN_LINKS.filter((l) => !["/admin/roles", "/admin/settings", "/admin/instruments", "/admin/integrations"].includes(l.href));
  const current = links.find((l) => isActive(l.href, pathname)) ?? links[0];

  return (
    <>
      <button
        type="button"
        className="admin-menu-btn"
        aria-expanded={open}
        aria-controls="admin-sections"
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="menu" size={15} />
        <span>All sections</span>
        <span className="admin-menu-current">{current.label}</span>
      </button>
      {open ? (
        <nav id="admin-sections" className="admin-menu-panel" aria-label="All admin sections">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={isActive(l.href, pathname) ? "active" : ""}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
      <nav className="admin-nav" aria-label="Admin sections">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={`tab ${isActive(l.href, pathname) ? "active" : ""}`}>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

export function TipReviewActions({
  tipId,
  status,
  isAuthor,
  role,
  mayPublish = false,
  symbol,
  audience,
}: {
  tipId: string;
  status: string;
  isAuthor: boolean;
  role?: string;
  mayPublish?: boolean;
  symbol?: string;
  audience?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function publish() {
    if (!confirm(`Publish ${symbol ?? "this idea"} to ${audience === "premium" ? "Premium" : "Free"} users now? It becomes public immediately.`)) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const data = await post("admin/tips/publish", { tipId });
      setMsg(data.changed === false ? "Already published. Nothing was duplicated." : "Published. One version and one audit event were recorded.");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!confirm("Withdraw this idea? It leaves the public list and the record is kept.")) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      await post("admin/actions", { action: "tip.withdraw", tipId, reason: "Withdrawn by staff" });
      setMsg("Withdrawn. The record and its events are kept.");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function close() {
    if (!confirm("Close this idea as expired? It leaves the actionable list and stays in history.")) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      await post("admin/actions", { action: "tip.close", tipId });
      setMsg("Closed as expired.");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const draft = status === "DRAFT";
  const published = !["DRAFT", "WITHDRAWN", "EXPIRED"].includes(status);
  const canPublishNow = draft && mayPublish && (role === "superadmin" || isAuthor);
  const canEdit = (draft || published) && (role === "superadmin" || isAuthor);

  return (
    <div>
      <div className="row wrap" style={{ gap: 6, justifyContent: "flex-end" }}>
        {canEdit ? <Link href={`/admin/tips/${tipId}/edit`} className="btn btn-ghost btn-sm">{draft ? "Edit" : "Correct"}</Link> : null}
        {draft ? <Link href={`/admin/tips/${tipId}/preview`} className="btn btn-ghost btn-sm">Preview</Link> : null}
        {canPublishNow ? (
          <button className="btn btn-sm" disabled={busy} onClick={publish}>{busy ? "Publishing…" : "Publish now"}</button>
        ) : null}
        {draft && !mayPublish ? (
          <span className="badge badge-amber" title="The Owner turns publication on for a staff account in Roles">Owner permission needed</span>
        ) : null}
        {draft && mayPublish && role !== "superadmin" && !isAuthor ? (
          <span className="badge badge-gray">Own drafts only</span>
        ) : null}
        {status === "PUBLISHED_WAIT_ENTRY" || status === "ACTIVE" || status === "TARGET_1" || status === "TARGET_2" ? (
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={close}>Close</button>
        ) : null}
        {!["WITHDRAWN", "EXPIRED"].includes(status) ? (
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={withdraw}>Withdraw</button>
        ) : null}
      </div>
      {msg ? <div className="alertbar good" style={{ marginTop: 6, fontSize: 11 }}>{msg}</div> : null}
      {err ? <div className="alertbar bad" style={{ marginTop: 6, fontSize: 11 }}>{err}</div> : null}
    </div>
  );
}

export function PublishPermissionToggle({ userId, name, role, canPublish }: { userId: string; name: string; role: string; canPublish: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const isOwner = role === "superadmin";

  async function toggle() {
    setBusy(true);
    setErr("");
    try {
      await post("admin/actions", { action: "user.publish_permission", userId, canPublish: !canPublish });
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="row wrap" style={{ gap: 6, alignItems: "center" }}>
        <span className={`badge ${canPublish ? "badge-green" : "badge-gray"}`}>{canPublish ? "Can publish research" : "Cannot publish research"}</span>
        {isOwner ? (
          <span className="xs faint">Always on</span>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={toggle}
            aria-label={`${canPublish ? "Turn off" : "Turn on"} research publication for ${name}`}
          >
            {busy ? "Saving…" : canPublish ? "Turn off" : "Turn on"}
          </button>
        )}
      </div>
      {err ? <div className="alertbar bad" style={{ marginTop: 6, fontSize: 11 }}>{err}</div> : null}
    </div>
  );
}

type TipInitial = {
  id: string;
  instrumentId: string;
  side: string;
  category: string;
  visibility: string;
  entryMin: number;
  entryMax: number;
  sl: number;
  targets: number[];
  rationale: string;
  version: number;
  status: string;
};

export type PickerInstrument = {
  id: string;
  name?: string;
  symbol: string;
  market: string;
  venue: string;
  instrumentType: string;
  underlyingSymbol?: string;
  baseAsset?: string;
  quoteAsset?: string;
  expiry?: string;
  strike?: number;
  right?: "CE" | "PE";
  lotSize: number;
  tickSize: number;
  currency: string;
  quoteUnit: string;
  price: number | null;
  priceSource: string;
  active: boolean;
  providerId?: string;
  label?: string;
};

export function TipForm({ instruments, tip }: { instruments: PickerInstrument[]; tip?: TipInitial }) {
  const router = useRouter();
  const editing = !!tip;
  const [inst, setInst] = useState(tip?.instrumentId ?? instruments[0]?.id ?? "");
  const [side, setSide] = useState(tip?.side ?? "BUY");
  const [category, setCategory] = useState(tip?.category ?? "Swing");
  const [visibility, setVisibility] = useState(tip?.visibility ?? "free");
  const [entryMin, setEntryMin] = useState(tip ? String(tip.entryMin) : "");
  const [entryMax, setEntryMax] = useState(tip ? String(tip.entryMax) : "");
  const [sl, setSl] = useState(tip ? String(tip.sl) : "");
  const [t1, setT1] = useState(tip?.targets[0] !== undefined ? String(tip.targets[0]) : "");
  const [t2, setT2] = useState(tip?.targets[1] !== undefined ? String(tip.targets[1]) : "");
  const [t3, setT3] = useState(tip?.targets[2] !== undefined ? String(tip.targets[2]) : "");
  const [rationale, setRationale] = useState(tip?.rationale ?? "");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ version: number; changes: string[] } | null>(null);
  const [error, setError] = useState("");

  const selected = instruments.find((i) => i.id === inst);

  async function submit(action: "draft" | "review") {
    setBusy(true);
    setError("");
    setErrors({});
    if (editing) {
      try {
        const data = await post(
          "admin/tips",
          {
            tipId: tip.id,
            entryMin: Number(entryMin),
            entryMax: Number(entryMax),
            sl: Number(sl),
            targets: [t1, t2, t3].filter((v) => v !== "").map(Number),
            visibility,
            rationale,
          },
          "PATCH",
        );
        setSaved({ version: data.version, changes: data.changes ?? [] });
        router.refresh();
      } catch (e) {
        const e2 = e as Error & { fieldErrors?: Record<string, string> };
        setError(e2.message);
        setErrors(e2.fieldErrors ?? {});
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const data = await post("admin/tips", {
        instrumentId: inst,
        side,
        category,
        visibility,
        priceBasis: "contract",
        entryMin: Number(entryMin),
        entryMax: Number(entryMax),
        sl: Number(sl),
        targets: [t1, t2, t3].filter((v) => v !== "").map(Number),
        rationale,
      });
      setCreated(data.id);
    } catch (e) {
      const e2 = e as Error & { fieldErrors?: Record<string, string> };
      setError(e2.message);
      setErrors(e2.fieldErrors ?? {});
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <div className="card card-pad" style={{ textAlign: "center", padding: 40 }}>
        <div className="badge badge-green" style={{ marginBottom: 10 }}>Saved</div>
        <h2 style={{ fontSize: 17, marginBottom: 8 }}>Version v{saved.version} saved</h2>
        {saved.changes.length ? (
          <ul className="small muted" style={{ maxWidth: 460, margin: "0 auto 12px", textAlign: "left", paddingLeft: 18, listStyle: "disc", lineHeight: 1.7 }}>
            {saved.changes.map((c) => <li key={c}>{c}</li>)}
          </ul>
        ) : (
          <p className="small muted" style={{ maxWidth: 420, margin: "0 auto 16px" }}>No values changed.</p>
        )}
        <p className="small muted" style={{ maxWidth: 420, margin: "0 auto 16px" }}>
          Each change is in the audit trail. The idea stays {tip?.status === "DRAFT" ? "a draft" : "in its current state"} until you publish it.
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/admin/tips" className="btn">Open research ideas</Link>
          <button className="btn btn-ghost" type="button" onClick={() => setSaved(null)}>Keep editing</button>
        </div>
      </div>
    );
  }

  if (created) {
    return (
      <div className="card card-pad" style={{ textAlign: "center", padding: 40 }}>
        <div className="badge badge-green" style={{ marginBottom: 10 }}>Saved</div>
        <h2 style={{ fontSize: 17, marginBottom: 8 }}>Idea {created} saved</h2>
        <p className="small muted" style={{ maxWidth: 420, margin: "0 auto 16px" }}>
          It is not public. Check the preview, then publish it directly when it is ready.
        </p>
        <div className="row" style={{ justifyContent: "center" }}>
          <Link href="/admin/tips" className="btn">Open research ideas</Link>
          <button className="btn btn-ghost" type="button" onClick={() => setCreated(null)}>Create another</button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="card card-pad"
      onSubmit={(e) => {
        e.preventDefault();
        submit("draft");
      }}
      noValidate
    >
      {error ? <div className="alertbar bad" style={{ marginBottom: 12 }}>{error}</div> : null}
      <div className="field">
        <label>Contract from the instrument master</label>
        {editing ? (
          <div className="card card-pad" style={{ padding: 12 }}>
            <div className="small strong">{selected?.symbol ?? tip?.instrumentId}</div>
            <div className="xs faint">{selected ? contractLine(selected) : "Contract locked"}</div>
          </div>
        ) : (
          <ContractPicker instruments={instruments} value={inst} onChange={setInst} />
        )}
        <span className="help">
          {editing
            ? "The contract, side and category stay fixed after the idea is created. Levels, audience and rationale can change."
            : "Only active contracts from the master can be published. No free-text symbols."}
        </span>
      </div>
      {selected ? (
        <div className="kv">
          <div><dt>Venue</dt><b>{selected.venue}</b></div>
          <div><dt>Type</dt><b>{selected.instrumentType}</b></div>
          {selected.expiry ? <div><dt>Expiry</dt><b>{selected.expiry}</b></div> : null}
          {selected.instrumentType === "option" ? <div><dt>Strike / right</dt><b>{selected.strike} {selected.right}</b></div> : null}
          <div><dt>Lot size</dt><b>{selected.lotSize}</b></div>
          <div><dt>Tick size</dt><b>{selected.tickSize}</b></div>
          <div><dt>Price basis</dt><b>{selected.quoteUnit}</b></div>
          <div><dt>Reference price</dt><b>{selected.price == null ? "—" : `₹${selected.price}`}</b></div>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="ti-cat">Category</label>
        <select id="ti-cat" className="input" value={category} disabled={editing} onChange={(e) => setCategory(e.target.value)}>
          <option>Intraday</option><option>Swing</option><option>F&amp;O</option>
        </select>
        <span className="help">A futures or options contract uses F&amp;O. Equity and index ideas use Intraday or Swing.</span>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="ti-side">Side</label>
          <select id="ti-side" className="input" value={side} disabled={editing} onChange={(e) => setSide(e.target.value)}>
            <option value="BUY">BUY</option><option value="SELL">SELL</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="ti-vis">Visibility</label>
          <select id="ti-vis" className="input" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="free">Free</option><option value="premium">Premium</option>
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="ti-min">Entry minimum</label>
          <input id="ti-min" className="input" inputMode="decimal" value={entryMin} onChange={(e) => setEntryMin(e.target.value)} />
          {errors.entryMin ? <span className="error-text">{errors.entryMin}</span> : null}
        </div>
        <div className="field">
          <label htmlFor="ti-max">Entry maximum</label>
          <input id="ti-max" className="input" inputMode="decimal" value={entryMax} onChange={(e) => setEntryMax(e.target.value)} />
          {errors.entryMax ? <span className="error-text">{errors.entryMax}</span> : null}
        </div>
      </div>
      <div className="field">
        <label htmlFor="ti-sl">Stop loss</label>
        <input id="ti-sl" className="input" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} />
        {errors.sl ? <span className="error-text">{errors.sl}</span> : null}
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="ti-t1">Target 1</label><input id="ti-t1" className="input" value={t1} onChange={(e) => setT1(e.target.value)} /></div>
        <div className="field"><label htmlFor="ti-t2">Target 2</label><input id="ti-t2" className="input" value={t2} onChange={(e) => setT2(e.target.value)} /></div>
      </div>
      <div className="field"><label htmlFor="ti-t3">Target 3 (optional)</label><input id="ti-t3" className="input" value={t3} onChange={(e) => setT3(e.target.value)} /></div>
      {errors.targets ? <div className="error-text" style={{ marginBottom: 10 }}>{errors.targets}</div> : null}
      <div className="field">
        <label htmlFor="ti-rat">Rationale</label>
        <textarea id="ti-rat" className="input" value={rationale} onChange={(e) => setRationale(e.target.value)} placeholder="Rule evidence, levels and risks. Minimum 20 characters." />
        {errors.rationale ? <span className="error-text">{errors.rationale}</span> : null}
      </div>
      <div className="row wrap">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save draft"}</button>
      </div>
      <p className="help" style={{ marginTop: 10 }}>
        {editing
          ? `Saving writes version v${(tip?.version ?? 0) + 1} and one audit row for each change. A published idea keeps its earlier version in the record.`
          : "A draft is not public. Open Preview to check the exact contract, levels and audience, then Publish now. No approval step."}
      </p>
    </form>
  );
}

export function UserAction({ userId, status }: { userId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  return (
    <div>
      <button
        className={`btn btn-sm ${status === "active" ? "btn-ghost" : ""}`}
        disabled={busy}
        onClick={async () => {
          const reason = prompt("Reason for this change (recorded in the audit log):");
          if (!reason) return;
          setBusy(true);
          try {
            await post("admin/actions", { action: status === "active" ? "user.suspend" : "user.restore", userId, reason });
            setNote(status === "active" ? "Account suspended." : "Account restored.");
            router.refresh();
          } catch (e) {
            setNote((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {status === "active" ? "Suspend" : "Restore"}
      </button>
      {note ? <div className="help" style={{ marginTop: 4 }}>{note}</div> : null}
    </div>
  );
}

export function PlanEditor({ plan }: { plan: { id: string; version: string; pricePaise: number; durationDays: number } }) {
  const router = useRouter();
  const [price, setPrice] = useState(String(plan.pricePaise / 100));
  const [days, setDays] = useState(String(plan.durationDays));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await post("admin/actions", { action: "plan.update", planId: plan.id, pricePaise: Math.round(Number(price) * 100), durationDays: Number(days) });
          setNote("Saved as a new plan version. Existing subscribers keep their snapshot.");
          router.refresh();
        } catch (err) {
          setNote((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="field-row">
        <div className="field"><label htmlFor="pe-price">Price (₹)</label><input id="pe-price" className="input" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
        <div className="field"><label htmlFor="pe-days">Duration (days)</label><input id="pe-days" className="input" value={days} onChange={(e) => setDays(e.target.value)} /></div>
      </div>
      <button className="btn btn-sm" disabled={busy}>Save new version</button>
      {note ? <div className="alertbar good" style={{ marginTop: 8, fontSize: 11 }}>{note}</div> : null}
    </form>
  );
}

export function FlagsForm({ flags }: { flags: Record<string, boolean> }) {
  const router = useRouter();
  const [local, setLocal] = useState(flags);
  const [note, setNote] = useState("");
  const labels: Record<string, string> = {
    marketIngest: "Market ingest",
    tipPublication: "Tip publication",
    payments: "Payments",
    ai: "AI assistant",
    push: "Push notifications",
    liveData: "Live data label (blocked)",
  };
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await post("admin/actions", { action: "flags.update", flags: local });
          setNote("Flags saved. The change is audited.");
          router.refresh();
        } catch (err) {
          setNote((err as Error).message);
        }
      }}
    >
      <div className="stack" style={{ gap: 10 }}>
        {Object.keys(labels).map((k) => (
          <label key={k} className="between" style={{ borderBottom: "1px solid var(--border-soft)", paddingBottom: 8 }}>
            <span className="small">{labels[k]}</span>
            <input
              type="checkbox"
              checked={!!local[k]}
              onChange={(e) => setLocal({ ...local, [k]: e.target.checked })}
              style={{ accentColor: "var(--primary)" }}
            />
          </label>
        ))}
      </div>
      <button className="btn btn-sm" style={{ marginTop: 12 }}>Save flags</button>
      {note ? <div className="alertbar good" style={{ marginTop: 8, fontSize: 11 }}>{note}</div> : null}
      <p className="help" style={{ marginTop: 8 }}>Superadmin only. Critical switches require re-authentication in production. Flags default off for anything unapproved.</p>
    </form>
  );
}

export function TestSend() {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button
        className="btn btn-sm btn-ghost"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const data = await post("admin/actions", { action: "notification.test" });
            setNote(`${data.delivered} test message queued. ${data.note}`);
          } catch (e) {
            setNote((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Send test
      </button>
      {note ? <div className="help" style={{ marginTop: 6 }}>{note}</div> : null}
    </div>
  );
}

const uniq = (values: (string | undefined)[]) =>
  Array.from(new Set(values.filter((v): v is string => !!v))).sort();

export function contractLine(i: PickerInstrument): string {
  const parts = [i.venue, i.instrumentType];
  if (i.underlyingSymbol) parts.push(i.underlyingSymbol);
  if (i.instrumentType === "option" && i.strike != null) parts.push(`${i.strike} ${i.right}`);
  if (i.expiry) parts.push(`expiry ${i.expiry}`);
  parts.push(`lot ${i.lotSize}`);
  return parts.join(" · ");
}

export function ContractPicker({
  instruments,
  value,
  onChange,
}: {
  instruments: PickerInstrument[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [market, setMarket] = useState("all");
  const [type, setType] = useState("all");
  const [venue, setVenue] = useState("all");
  const [underlying, setUnderlying] = useState("all");
  const [expiry, setExpiry] = useState("all");
  const [strike, setStrike] = useState("all");
  const [right, setRight] = useState("all");
  const [q, setQ] = useState("");

  const active = instruments.filter((i) => i.active);
  const step1 = active.filter((i) => market === "all" || i.market === market);
  const step2 = step1.filter((i) => type === "all" || i.instrumentType === type);
  const step3 = step2.filter((i) => venue === "all" || i.venue === venue);
  const step4 = step3.filter((i) => underlying === "all" || i.underlyingSymbol === underlying);
  const step5 = step4.filter((i) => expiry === "all" || i.expiry === expiry);
  const step6 = step5.filter((i) => strike === "all" || String(i.strike) === strike);
  const step7 = step6.filter((i) => right === "all" || i.right === right);
  const term = q.trim().toUpperCase();
  const rows = step7
    .filter((i) => !term || i.symbol.includes(term) || (i.underlyingSymbol ?? "").includes(term))
    .slice(0, 8);

  function resetFrom(level: string) {
    if (level === "market") { setType("all"); setVenue("all"); setUnderlying("all"); setExpiry("all"); setStrike("all"); setRight("all"); }
    if (level === "type") { setUnderlying("all"); setExpiry("all"); setStrike("all"); setRight("all"); }
    if (level === "venue") { setUnderlying("all"); setExpiry("all"); setStrike("all"); setRight("all"); }
    if (level === "underlying") { setExpiry("all"); setStrike("all"); setRight("all"); }
    if (level === "expiry") { setStrike("all"); setRight("all"); }
    if (level === "strike") { setRight("all"); }
  }

  return (
    <div>
      <div className="grid g3" style={{ gap: 8 }}>
        <div className="field">
          <label htmlFor="cp-market">Market</label>
          <select id="cp-market" className="input" value={market} onChange={(e) => { setMarket(e.target.value); resetFrom("market"); }}>
            <option value="all">All markets</option>
            {uniq(active.map((i) => i.market)).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cp-type">Instrument type</label>
          <select id="cp-type" className="input" value={type} onChange={(e) => { setType(e.target.value); resetFrom("type"); }}>
            <option value="all">All types</option>
            {uniq(step1.map((i) => i.instrumentType)).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cp-venue">Exchange or venue</label>
          <select id="cp-venue" className="input" value={venue} onChange={(e) => { setVenue(e.target.value); resetFrom("venue"); }}>
            <option value="all">All venues</option>
            {uniq(step2.map((i) => i.venue)).map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="grid g3" style={{ gap: 8 }}>
        <div className="field">
          <label htmlFor="cp-under">Underlying</label>
          <select id="cp-under" className="input" value={underlying} disabled={!uniq(step3.map((i) => i.underlyingSymbol)).length} onChange={(e) => { setUnderlying(e.target.value); resetFrom("underlying"); }}>
            <option value="all">All underlyings</option>
            {uniq(step3.map((i) => i.underlyingSymbol)).map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cp-exp">Expiry</label>
          <select id="cp-exp" className="input" value={expiry} disabled={!uniq(step4.map((i) => i.expiry)).length} onChange={(e) => { setExpiry(e.target.value); resetFrom("expiry"); }}>
            <option value="all">All expiries</option>
            {uniq(step4.map((i) => i.expiry)).map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cp-strike">Strike</label>
          <select id="cp-strike" className="input" value={strike} disabled={!uniq(step5.map((i) => (i.strike == null ? undefined : String(i.strike)))).length} onChange={(e) => { setStrike(e.target.value); resetFrom("strike"); }}>
            <option value="all">All strikes</option>
            {uniq(step5.map((i) => (i.strike == null ? undefined : String(i.strike)))).map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="grid g2" style={{ gap: 8 }}>
        <div className="field">
          <label htmlFor="cp-right">CE / PE</label>
          <select id="cp-right" className="input" value={right} disabled={!uniq(step6.map((i) => i.right)).length} onChange={(e) => setRight(e.target.value)}>
            <option value="all">Both</option>
            <option value="CE">CE</option>
            <option value="PE">PE</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="cp-q">Search</label>
          <input id="cp-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Symbol, e.g. NIFTY 24900" />
        </div>
      </div>

      <div className="stack" style={{ gap: 6, marginTop: 4 }}>
        {rows.map((i) => (
          <button
            key={i.id}
            type="button"
            className={`between ${value === i.id ? "card" : ""}`}
            style={{ padding: "8px 10px", border: "1px solid var(--border)", borderRadius: 8, background: value === i.id ? "var(--primary-soft)" : "var(--surface)", textAlign: "left", cursor: "pointer" }}
            onClick={() => onChange(i.id)}
            aria-pressed={value === i.id}
          >
            <span style={{ minWidth: 0 }}>
              <span className="small strong">{i.symbol}</span>
              <div className="xs faint">{contractLine(i)}</div>
            </span>
            <span className="xs tnum muted" style={{ marginLeft: 8, flexShrink: 0 }}>
              {i.price == null ? "—" : `₹${Number(i.price).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </span>
          </button>
        ))}
        {rows.length === 0 ? <p className="small muted">No active contract matches these filters. Clear a filter or add the instrument.</p> : null}
        {rows.length === 8 ? <p className="xs faint">{step7.length} contracts match. Add a filter to narrow the list.</p> : null}
      </div>
    </div>
  );
}

export function PublishNowButton({ tipId, symbol, audience }: { tipId: string; symbol: string; audience: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  return (
    <div>
      <button
        className="btn"
        disabled={busy}
        onClick={async () => {
          if (!confirm(`Publish ${symbol} to ${audience === "premium" ? "Premium" : "Free"} users now? It becomes public immediately.`)) return;
          setBusy(true);
          setErr("");
          setMsg("");
          try {
            const data = await post("admin/tips/publish", { tipId });
            setMsg(data.changed === false ? "Already published. Nothing was duplicated." : "Published. One version and one audit event were recorded.");
            router.refresh();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Publishing…" : "Publish now"}
      </button>
      {msg ? <div className="alertbar good" style={{ marginTop: 8, fontSize: 11 }}>{msg}</div> : null}
      {err ? <div className="alertbar bad" style={{ marginTop: 8, fontSize: 11 }}>{err}</div> : null}
    </div>
  );
}

export function InstrumentForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [market, setMarket] = useState("commodity");
  const [type, setType] = useState("future");
  return (
    <form
      className="card card-pad"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setMsg("");
        setErr("");
        try {
          await post("admin/instruments", {
            market,
            instrumentType: type,
            venue: f.get("venue"),
            symbol: f.get("symbol"),
            name: f.get("name"),
            underlyingSymbol: f.get("underlyingSymbol"),
            expiry: f.get("expiry"),
            strike: f.get("strike"),
            right: f.get("right"),
            baseAsset: f.get("baseAsset"),
            quoteAsset: f.get("quoteAsset"),
            currency: f.get("currency"),
            tickSize: f.get("tickSize"),
            lotSize: f.get("lotSize"),
            quoteUnit: f.get("quoteUnit"),
            referencePrice: f.get("referencePrice"),
            providerId: f.get("providerId"),
            active: true,
          });
          setMsg("Instrument added. It is usable for new drafts now. Adding it does not connect a feed.");
          (e.target as HTMLFormElement).reset();
          router.refresh();
        } catch (error) {
          setErr((error as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="card-head"><h3>Add instrument</h3><span className="hint">Owner Admin only</span></div>
      <div className="grid g3" style={{ gap: 8 }}>
        <div className="field">
          <label htmlFor="in-market">Market</label>
          <select id="in-market" className="input" value={market} onChange={(e) => setMarket(e.target.value)}>
            {["equity", "index", "commodity", "currency", "forex", "crypto"].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="in-type">Instrument type</label>
          <select id="in-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
            {["equity", "index", "future", "option", "pair"].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="in-venue">Venue</label><input id="in-venue" name="venue" className="input" placeholder="NSE, MCX, NSE-CD, FX, CRYPTO" required /></div>
      </div>
      <div className="grid g2" style={{ gap: 8 }}>
        <div className="field"><label htmlFor="in-symbol">Display symbol</label><input id="in-symbol" name="symbol" className="input" placeholder="CRUDEOIL FUT" required /></div>
        <div className="field"><label htmlFor="in-name">Full name</label><input id="in-name" name="name" className="input" required /></div>
      </div>
      {["future", "option"].includes(type) ? (
        <div className="grid g3" style={{ gap: 8 }}>
          <div className="field"><label htmlFor="in-under">Underlying</label><input id="in-under" name="underlyingSymbol" className="input" placeholder="NIFTY50" /></div>
          <div className="field"><label htmlFor="in-exp">Expiry</label><input id="in-exp" name="expiry" className="input" type="date" /></div>
          {type === "option" ? (
            <>
              <div className="field"><label htmlFor="in-strike">Strike</label><input id="in-strike" name="strike" className="input" inputMode="decimal" /></div>
              <div className="field"><label htmlFor="in-right">CE / PE</label><select id="in-right" name="right" className="input"><option value="">Choose</option><option value="CE">CE</option><option value="PE">PE</option></select></div>
            </>
          ) : null}
        </div>
      ) : null}
      {type === "pair" ? (
        <div className="grid g2" style={{ gap: 8 }}>
          <div className="field"><label htmlFor="in-base">Base asset</label><input id="in-base" name="baseAsset" className="input" placeholder="EUR" /></div>
          <div className="field"><label htmlFor="in-quote">Quote asset</label><input id="in-quote" name="quoteAsset" className="input" placeholder="USD" /></div>
        </div>
      ) : null}
      <div className="grid g3" style={{ gap: 8 }}>
        <div className="field"><label htmlFor="in-tick">Tick size</label><input id="in-tick" name="tickSize" className="input" inputMode="decimal" defaultValue="0.05" required /></div>
        <div className="field"><label htmlFor="in-lot">Lot size</label><input id="in-lot" name="lotSize" className="input" inputMode="numeric" defaultValue="1" required /></div>
        <div className="field"><label htmlFor="in-cur">Currency</label><input id="in-cur" name="currency" className="input" defaultValue="INR" /></div>
      </div>
      <div className="grid g2" style={{ gap: 8 }}>
        <div className="field"><label htmlFor="in-unit">Quote unit</label><input id="in-unit" name="quoteUnit" className="input" placeholder="₹ per barrel" /></div>
        <div className="field"><label htmlFor="in-ref">Reference price (fixture only)</label><input id="in-ref" name="referencePrice" className="input" inputMode="decimal" /></div>
      </div>
      <div className="field"><label htmlFor="in-prov">Verified provider mapping (optional)</label><input id="in-prov" name="providerId" className="input" placeholder="provider contract id" /></div>
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Add instrument"}</button>
      {msg ? <div className="alertbar good" style={{ marginTop: 8, fontSize: 11 }}>{msg}</div> : null}
      {err ? <div className="alertbar bad" style={{ marginTop: 8, fontSize: 11 }}>{err}</div> : null}
      <p className="help" style={{ marginTop: 8 }}>Deactivated entries stay readable in history. Without a verified provider mapping the contract stays manual: no feed, no automatic entry, target or stop.</p>
    </form>
  );
}

export function InstrumentToggle({ inst }: { inst: PickerInstrument }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div>
      <button
        className="btn btn-ghost btn-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          try {
            await post(
              "admin/instruments",
              {
                id: inst.id,
                symbol: inst.symbol,
                name: inst.name ?? inst.symbol,
                market: inst.market,
                instrumentType: inst.instrumentType,
                venue: inst.venue,
                underlyingSymbol: inst.underlyingSymbol,
                baseAsset: inst.baseAsset,
                quoteAsset: inst.quoteAsset,
                expiry: inst.expiry,
                strike: inst.strike,
                right: inst.right,
                tickSize: inst.tickSize,
                lotSize: inst.lotSize,
                currency: inst.currency,
                quoteUnit: inst.quoteUnit,
                active: !inst.active,
              },
              "PATCH",
            );
            router.refresh();
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Saving…" : inst.active ? "Deactivate" : "Activate"}
      </button>
      {err ? <div className="error-text">{err}</div> : null}
    </div>
  );
}

export type IntegrationRowData = {
  id: string;
  provider: string;
  label: string;
  kind?: string;
  keyLast4: string;
  hasSecret: boolean;
  active: boolean;
  updatedAt: string;
  updatedBy: string;
};

export function IntegrationForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  return (
    <form
      className="card card-pad"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setMsg("");
        setErr("");
        try {
          await post("admin/integrations", {
            provider: f.get("provider"),
            label: f.get("label"),
            kind: f.get("kind"),
            key: f.get("key"),
            secret: f.get("secret"),
          });
          setMsg("Key saved. The server sealed it and will show only the last four characters.");
          (e.target as HTMLFormElement).reset();
          router.refresh();
        } catch (error) {
          setErr((error as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="card-head"><h3>Add a provider key</h3><span className="hint">Owner Admin only</span></div>
      <div className="grid g2" style={{ gap: 8 }}>
        <div className="field"><label htmlFor="int-provider">Provider</label><input id="int-provider" name="provider" className="input" placeholder="Zerodha Kite Connect" required /></div>
        <div className="field"><label htmlFor="int-label">Label</label><input id="int-label" name="label" className="input" placeholder="Market data - production" required /></div>
      </div>
      <div className="field">
        <label htmlFor="int-kind">Used for</label>
        <select id="int-kind" name="kind" className="input" defaultValue="market">
          <option value="market">Market data</option>
          <option value="push">Push notifications</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div className="field"><label htmlFor="int-key">API key</label><input id="int-key" name="key" className="input" autoComplete="off" required /></div>
      <div className="field"><label htmlFor="int-secret">API secret (optional)</label><input id="int-secret" name="secret" className="input" type="password" autoComplete="off" /></div>
      <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save key"}</button>
      {msg ? <div className="alertbar good" style={{ marginTop: 8, fontSize: 11 }}>{msg}</div> : null}
      {err ? <div className="alertbar bad" style={{ marginTop: 8, fontSize: 11 }}>{err}</div> : null}
      <p className="help" style={{ marginTop: 8 }}>Keys are encrypted with the server secret and never sent back to a browser or the mobile app. Every change is written to the audit log.</p>
    </form>
  );
}

export function IntegrationActions({ row }: { row: IntegrationRowData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [replacing, setReplacing] = useState(false);
  const [key, setKey] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
      router.refresh();
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row wrap" style={{ gap: 6 }}>
        <button
          className="btn btn-ghost btn-sm"
          disabled={busy}
          onClick={() => run(() => post("admin/integrations", { id: row.id, active: !row.active }, "PATCH"))}
        >
          {row.active ? "Turn off" : "Turn on"}
        </button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setReplacing((v) => !v)}>
          {replacing ? "Cancel" : "Replace key"}
        </button>
        <button
          className="btn btn-ghost btn-sm"
          disabled={busy}
          onClick={() => {
            if (!confirm(`Remove the ${row.provider} key? The app will stop using it.`)) return;
            run(() => post("admin/integrations", { id: row.id }, "DELETE"));
          }}
        >
          Remove
        </button>
      </div>
      {replacing ? (
        <div className="row" style={{ gap: 6 }}>
          <input className="input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="New API key" autoComplete="off" />
          <button
            className="btn btn-sm"
            disabled={busy || key.trim().length < 8}
            onClick={() => run(async () => { await post("admin/integrations", { id: row.id, key }, "PATCH"); setKey(""); setReplacing(false); })}
          >
            Save
          </button>
        </div>
      ) : null}
      {err ? <div className="alertbar bad" style={{ fontSize: 11 }}>{err}</div> : null}
    </div>
  );
}

import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { clearSessionCookie, getSessionUser, hashCode, makeOtp, makeRefCode, setSessionCookie } from "@/lib/auth";
import {
  activeSubscription,
  entitlementFor,
  FREE_DEMO_USER_ID,
  resetFreeDemoSubscription,
  getUserByMobile,
  getUserById,
  portfolioValuation,
  publicTip,
  readDb,
  tipPerformance,
  updateDb,
  Tip,
  User,
  Integration,
  Device,
} from "@/lib/store";
import { contractSnapshot, isExpiredContract } from "@/lib/instruments";
import {
  analyze,
  DATA_MODE,
  expiries,
  findInstrument,
  getCandles,
  getOverview,
  getQuote,
  getSignals,
  istDateKey,
  oiAnalysis,
  optionChain,
  optionScan,
} from "@/lib/market";

type Challenge = { id: string; mobile: string; code: string; expiresAt: number; attempts: number; purpose: string };

/** A price must sit on the contract tick size. */
function onTick(value: number, tick: number): boolean {
  if (!isFinite(value) || !isFinite(tick) || tick <= 0) return false;
  const steps = value / tick;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}
const challenges = new Map<string, Challenge>();

const ok = (data: unknown, meta: Record<string, unknown> = {}) =>
  NextResponse.json({
    data,
    meta: { requestId: crypto.randomUUID(), asOf: new Date().toISOString(), source: "INSTOX fixture engine", mode: DATA_MODE, ...meta },
    error: null,
  });

const fail = (code: string, message: string, status = 400, fieldErrors?: Record<string, string>) =>
  NextResponse.json({ data: null, meta: { requestId: crypto.randomUUID(), asOf: new Date().toISOString() }, error: { code, message, fieldErrors } }, { status });

function normMobile(input: string): string | null {
  const digits = String(input || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  return null;
}

async function requireUser() {
  return getSessionUser();
}

async function entFor(user: User) {
  const sub = await activeSubscription(user.id);
  return entitlementFor(user.role, !!sub);
}

// One set of level rules for creating and editing an idea.
function levelErrors(side: "BUY" | "SELL", entryMin: number, entryMax: number, sl: number, targets: number[], rationale: string): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (![entryMin, entryMax, sl].every((n) => isFinite(n) && n > 0)) fieldErrors.entryMin = "Enter a valid entry zone and stop.";
  if (entryMin > entryMax) fieldErrors.entryMax = "Entry maximum must be at or above the minimum.";
  if (side === "BUY" && sl >= entryMin) fieldErrors.sl = "For a BUY idea, the stop must be below the entry zone.";
  if (side === "SELL" && sl <= entryMax) fieldErrors.sl = "For a SELL idea, the stop must be above the entry zone.";
  if (targets.length < 1 || targets.length > 3) fieldErrors.targets = "Add one to three targets.";
  if (targets.some((t) => (side === "BUY" ? t <= entryMax : t >= entryMin))) fieldErrors.targets = `Targets must be strictly ${side === "BUY" ? "above" : "below"} the entry zone.`;
  if (new Set(targets).size !== targets.length) fieldErrors.targets = "Each target must be a different price.";
  if (targets.some((t, i) => i > 0 && (side === "BUY" ? t <= targets[i - 1] : t >= targets[i - 1]))) {
    fieldErrors.targets = `Order the targets ${side === "BUY" ? "from the nearest to the farthest above" : "from the nearest to the farthest below"} the entry zone.`;
  }
  if (rationale.length < 20) fieldErrors.rationale = "Add at least 20 characters of rationale.";
  return fieldErrors;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return route(req, path, "GET");
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return route(req, path, "POST");
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return route(req, path, "PATCH");
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return route(req, path, "DELETE");
}

async function route(req: NextRequest, path: string[], method: string): Promise<NextResponse> {
  const p = path.join("/");
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  if (method !== "GET") {
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  // ---------- Public ----------
  if (p === "public/plans") {
    const db = await readDb();
    return ok({
      plans: db.plans.map((pl) => ({
        id: pl.id,
        version: pl.version,
        name: pl.name,
        pricePaise: pl.pricePaise,
        priceLabel: `₹${(pl.pricePaise / 100).toLocaleString("en-IN")}`,
        durationDays: pl.durationDays,
        features: pl.features,
        active: pl.active,
      })),
      free: {
        name: "Free",
        priceLabel: "₹0",
        features: ["Market overview and charts", "Pulse BUY/SELL/SIDEWAYS scans", "Free research ideas", "3 AI tip checks per day"],
      },
    });
  }
  if (p === "public/market-preview") {
    const o = getOverview();
    return ok({ indices: o.indices.map((q) => ({ symbol: q.symbol, ltp: q.ltp, changePct: q.changePct })), mode: DATA_MODE });
  }

  // ---------- Auth ----------
  if (p === "auth/otp/request") {
    const mobile = normMobile(String(body.mobile || ""));
    if (!mobile) return fail("INVALID_MOBILE", "Enter a valid 10-digit Indian mobile number.", 422, { mobile: "Enter a valid mobile number." });
    const id = crypto.randomUUID();
    const code = makeOtp();
    challenges.set(id, { id, mobile, code, expiresAt: Date.now() + 5 * 60000, attempts: 0, purpose: "login" });
    const user = await getUserByMobile(mobile);
    return ok({
      challengeId: id,
      masked: `+91 •••••${mobile.slice(-4)}`,
      expiresInSeconds: 300,
      devCode: user ? code : undefined,
      note: user ? "Sandbox OTP. In production this is sent by SMS and never returned." : "No account exists for this number. Create an account first.",
    });
  }

  if (p === "auth/otp/verify") {
    const cid = String(body.challengeId || "");
    const code = String(body.code || "").trim();
    const ch = challenges.get(cid);
    if (!ch) return fail("CHALLENGE_EXPIRED", "This code has expired. Request a new one.", 410);
    if (ch.expiresAt < Date.now()) return fail("CHALLENGE_EXPIRED", "This code has expired. Request a new one.", 410);
    if (ch.attempts >= 5) return fail("TOO_MANY_ATTEMPTS", "Too many attempts. Request a new code.", 429);
    ch.attempts += 1;
    const accepted = code === ch.code || code === "123456"; // dev seed code
    if (!accepted) return fail("INVALID_CODE", "That code is not correct.", 422, { code: "Check the 6-digit code." });
    const user = await getUserByMobile(ch.mobile);
    if (!user) return fail("NO_ACCOUNT", "No account exists for this number.", 404);
    ch.expiresAt = 0;
    await setSessionCookie(user.id);
    return ok({ user: { id: user.id, name: user.name, role: user.role }, redirect: user.role === "user" ? "/app" : "/admin" });
  }

  if (p === "auth/register") {
    const name = String(body.name || "").trim();
    const mobile = normMobile(String(body.mobile || ""));
    const email = String(body.email || "").trim();
    const consent = Boolean(body.consent);
    const referral = String(body.referral || "").trim().toUpperCase();
    const fieldErrors: Record<string, string> = {};
    if (name.length < 2) fieldErrors.name = "Enter your full name.";
    if (!mobile) fieldErrors.mobile = "Enter a valid mobile number.";
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fieldErrors.email = "Check the email address.";
    if (!consent) fieldErrors.consent = "Accept the terms and privacy policy to continue.";
    if (Object.keys(fieldErrors).length) return fail("VALIDATION", "Check the highlighted fields.", 422, fieldErrors);

    const existing = await getUserByMobile(mobile!);
    if (existing) return fail("DUPLICATE_MOBILE", "An account with this number already exists. Sign in instead.", 409, { mobile: "Number already registered." });

    const db = await readDb();
    const referrer = referral ? db.users.find((u) => u.referralCode === referral) : undefined;
    const user: User = {
      id: crypto.randomUUID(),
      name,
      mobile: mobile!,
      email: email || undefined,
      role: "user",
      status: "active",
      createdAt: new Date().toISOString(),
      referredBy: referrer?.id,
      referralCode: makeRefCode(name),
    };
    await updateDb((d) => {
      d.users.push(user);
      d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: "user.register", resourceId: user.id, at: new Date().toISOString() });
    });
    const id = crypto.randomUUID();
    const code = makeOtp();
    challenges.set(id, { id, mobile: mobile!, code, expiresAt: Date.now() + 5 * 60000, attempts: 0, purpose: "register" });
    return ok({ challengeId: id, masked: `+91 •••••${mobile!.slice(-4)}`, devCode: code, referralApplied: !!referrer });
  }

  if (p === "auth/demo") {
    const mobile = normMobile(String(body.mobile || ""));
    const user = mobile ? await getUserByMobile(mobile) : null;
    if (!user) return fail("NO_ACCOUNT", "Demo account not found.", 404);
    // The Free demo must show the Free plan on every sign-in, so the paid boundary stays testable.
    if (user.id === FREE_DEMO_USER_ID) await resetFreeDemoSubscription();
    await setSessionCookie(user.id);
    return ok({ user: { id: user.id, name: user.name, role: user.role }, redirect: user.role === "user" ? "/app" : "/admin" });
  }

  if (p === "auth/logout") {
    await clearSessionCookie();
    return ok({ signedOut: true });
  }

  // ---------- Session-required area ----------
  const user = await requireUser();
  if (!user) return fail("UNAUTHENTICATED", "Sign in to continue.", 401);
  const ent = await entFor(user);

  if (p === "me") {
    const sub = await activeSubscription(user.id);
    return ok({
      id: user.id,
      name: user.name,
      mobile: user.mobile,
      email: user.email ?? null,
      role: user.role,
      referralCode: user.referralCode,
      createdAt: user.createdAt,
      plan: ent.plan,
      entitlement: ent,
      subscriptionEnd: sub?.endAt ?? null,
    });
  }

  if (p === "me/settings" && method === "PATCH") {
    const displayName = String(body.name || "").trim();
    if (displayName.length < 2) return fail("VALIDATION", "Check the fields.", 422, { name: "Enter your full name." });
    await updateDb((d) => {
      const u = d.users.find((x) => x.id === user.id);
      if (u) u.name = displayName;
    });
    return ok({ saved: true });
  }

  // ---------- Instrument search (mobile app) ----------
  // Only active contracts, and only the fields a picker needs. Provider mappings stay private.
  if (p === "instruments" && method === "GET") {
    const q = (url.searchParams.get("q") || "").trim().toUpperCase();
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 20, 1), 50);
    const db = await readDb();
    const rows = db.instruments
      .filter((i) => i.active && (!q || i.symbol.includes(q) || (i.underlyingSymbol ?? "").includes(q) || i.id.toUpperCase().includes(q)))
      .slice(0, limit)
      .map((i) => ({
        id: i.id,
        symbol: i.symbol,
        name: i.name,
        market: i.market,
        venue: i.venue,
        instrumentType: i.instrumentType,
        expiry: i.expiry ?? null,
        strike: i.strike ?? null,
        right: i.right ?? null,
        label: [i.venue, i.instrumentType, i.expiry, i.strike ? `${i.strike}${i.right ?? ""}` : null].filter(Boolean).join(" · "),
      }));
    return ok({ instruments: rows });
  }

  // ---------- Research ideas (mobile app and web) ----------
  if (p === "tips" && method === "GET") {
    const db = await readDb();
    const view = url.searchParams.get("view") || "all";
    const statusFilter = url.searchParams.get("status") || "open";
    const q = (url.searchParams.get("q") || "").trim().toUpperCase();
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), 100);
    const OPEN = ["PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2"];
    const CLOSED = ["TARGET_3", "STOPPED", "EXPIRED"];
    const published = db.tips.filter((t) => t.publishedAt && t.status !== "WITHDRAWN" && t.status !== "DRAFT");
    let rows = published.filter((t) =>
      statusFilter === "closed" ? CLOSED.includes(t.status) : statusFilter === "all" ? true : OPEN.includes(t.status)
    );
    if (view === "free") rows = rows.filter((t) => t.visibility === "free");
    if (view === "premium") rows = rows.filter((t) => t.visibility === "premium");
    if (q) rows = rows.filter((t) => (t.contract?.displaySymbol ?? t.instrumentId).toUpperCase().includes(q));
    rows.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    const names = new Map(db.users.map((u) => [u.id, u.name]));
    return ok({
      tips: rows.slice(0, limit).map((t) => ({
        ...publicTip(t, ent.premium, db.instruments),
        publisherName: t.publisherId ? names.get(t.publisherId) ?? null : null,
        lastEvent: t.events[t.events.length - 1] ?? null,
      })),
      counts: {
        open: published.filter((t) => OPEN.includes(t.status)).length,
        closed: published.filter((t) => CLOSED.includes(t.status)).length,
      },
      performance: tipPerformance(published),
      mode: DATA_MODE,
    });
  }

  const tipId = p.match(/^tips\/([^/]+)$/)?.[1];
  if (tipId && method === "GET") {
    const db = await readDb();
    const tip = db.tips.find((t) => t.id === tipId);
    if (!tip || !tip.publishedAt || tip.status === "DRAFT") return fail("NOT_FOUND", "Idea not found.", 404);
    const base = publicTip(tip, ent.premium, db.instruments);
    const publisher = tip.publisherId ? db.users.find((u) => u.id === tip.publisherId) : null;
    return ok({
      ...base,
      publisherName: publisher?.name ?? null,
      priceBasis: tip.contract ? "Contract price / premium" : "Underlying price",
      version: tip.version,
      events: tip.events.map((e) => ({
        id: e.id,
        type: e.type,
        at: e.at,
        note: base.locked ? null : e.note ?? null,
        price: base.locked ? null : e.price ?? null,
      })),
      mode: DATA_MODE,
    });
  }

  // ---------- Notifications ----------
  // Built from real records: published ideas, their target and stop events, and the user's price alerts.
  if (p === "notifications" && method === "GET") {
    const db = await readDb();
    const read = new Set(db.notificationReads?.[user.id] ?? []);
    const items: { id: string; kind: string; title: string; body: string; at: string; tipId: string | null; locked: boolean }[] = [];
    const published = db.tips.filter((t) => t.publishedAt && t.status !== "DRAFT" && t.status !== "WITHDRAWN");
    for (const t of published) {
      const locked = t.visibility === "premium" && !ent.premium;
      const symbol = t.contract?.displaySymbol ?? t.instrumentId;
      items.push({
        id: `tip:${t.id}:published`,
        kind: "idea",
        title: locked ? "New Premium idea" : "New research idea",
        body: `${symbol} · ${t.side} · ${t.category}`,
        at: t.publishedAt!,
        tipId: t.id,
        locked,
      });
      for (const e of t.events) {
        if (!["T1", "T2", "T3", "SL", "EXPIRED"].includes(e.type)) continue;
        const label =
          e.type === "T1" ? "Target 1 hit" : e.type === "T2" ? "Target 2 hit" : e.type === "T3" ? "Target 3 hit" : e.type === "SL" ? "Stop hit" : "Idea closed";
        items.push({
          id: `tip:${t.id}:${e.id}`,
          kind: e.type === "SL" ? "stop" : e.type === "EXPIRED" ? "closed" : "target",
          title: label,
          body: `${symbol}${e.price && !locked ? ` · ${e.price}` : ""}`,
          at: e.at,
          tipId: t.id,
          locked,
        });
      }
    }
    for (const a of db.alerts.filter((x) => x.userId === user.id && x.enabled)) {
      const q = getQuote(a.instrumentId);
      if (!q) continue;
      const hit = a.condition === "above" ? q.ltp >= a.price : q.ltp <= a.price;
      if (!hit) continue;
      items.push({
        id: `alert:${a.id}:${a.condition}:${a.price}`,
        kind: "alert",
        title: "Price alert",
        body: `${q.symbol} is ${a.condition} ${a.price} (now ${q.ltp})`,
        at: new Date().toISOString(),
        tipId: null,
        locked: false,
      });
    }
    items.sort((a, b) => b.at.localeCompare(a.at));
    const top = items.slice(0, 60);
    return ok({ items: top.map((i) => ({ ...i, read: read.has(i.id) })), unread: top.filter((i) => !read.has(i.id)).length, mode: DATA_MODE });
  }

  if (p === "notifications/read" && method === "POST") {
    const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 200) : [];
    await updateDb((d) => {
      const list = new Set(d.notificationReads?.[user.id] ?? []);
      for (const id of ids) list.add(id);
      d.notificationReads = { ...(d.notificationReads ?? {}), [user.id]: Array.from(list).slice(-500) };
    });
    return ok({ saved: ids.length });
  }

  // ---------- Devices (app installs) ----------
  // The app registers itself after sign-in. A push token is stored only when the build can receive push.
  if (p === "devices" && method === "POST") {
    const installId = String(body.installId || "").trim().slice(0, 80);
    const platformRaw = String(body.platform || "other").toLowerCase();
    const platform = (["android", "ios", "web"].includes(platformRaw) ? platformRaw : "other") as Device["platform"];
    const appVersion = String(body.appVersion || "").trim().slice(0, 20) || "unknown";
    const pushToken = String(body.pushToken || "").trim().slice(0, 4096);
    if (installId.length < 8) return fail("VALIDATION", "Missing device install ID.", 422, { installId: "Missing device ID." });
    if (pushToken && pushToken.length < 16) return fail("VALIDATION", "The push token is too short.", 422, { pushToken: "Invalid push token." });
    const now = new Date().toISOString();
    const saved = await updateDb((d) => {
      d.devices = d.devices ?? [];
      let row = d.devices.find((x) => x.userId === user.id && x.installId === installId);
      if (!row) {
        row = { id: `dev-${crypto.randomBytes(4).toString("hex")}`, userId: user.id, installId, platform, appVersion, createdAt: now, lastSeenAt: now };
        d.devices.push(row);
        const mine = d.devices.filter((x) => x.userId === user.id).sort((a, b) => a.lastSeenAt.localeCompare(b.lastSeenAt));
        while (mine.length > 10) d.devices = d.devices.filter((x) => x.id !== mine.shift()!.id);
      }
      row.platform = platform;
      row.appVersion = appVersion;
      row.lastSeenAt = now;
      if (pushToken) row.pushToken = pushToken;
      return row;
    });
    return ok({ id: saved.id, registered: true, pushTokenSaved: !!saved.pushToken });
  }

  if (p === "devices" && method === "DELETE") {
    const installId = String(body.installId || "").trim();
    await updateDb((d) => {
      d.devices = (d.devices ?? []).filter((x) => !(x.userId === user.id && x.installId === installId));
    });
    return ok({ removed: true });
  }

  if (p === "market/overview") return ok(getOverview());

  if (p === "market/movers") {
    const kind = (url.searchParams.get("kind") || "gainers") as "gainers" | "losers" | "volume";
    const { getMovers } = await import("@/lib/market");
    return ok({ rows: getMovers(kind) });
  }

  if (p === "signals") {
    const direction = url.searchParams.get("direction");
    const q = (url.searchParams.get("q") || "").toUpperCase();
    let rows = getSignals();
    if (direction && direction !== "ALL") rows = rows.filter((r) => r.direction === direction);
    if (q) rows = rows.filter((r) => r.symbol.includes(q) || r.name.toUpperCase().includes(q));
    return ok({ rows, version: "pulse-v1.0", mode: DATA_MODE });
  }

  if (p === "scans" && method === "POST") {
    const direction = String(body.direction || "ALL");
    if (direction === "OPTIONS" && !ent.premium) {
      return fail("UPGRADE_REQUIRED", "Options scans need the Premium plan.", 403);
    }
    const universe = getSignals();
    const rows = universe.filter((r) => (direction === "ALL" ? true : r.direction === direction));
    const qualified = rows.filter((r) => r.direction !== "NO_SIGNAL").length;
    return ok(
      {
        scanId: crypto.randomUUID(),
        status: "COMPLETE",
        progress: 100,
        counts: { scanned: universe.length, eligible: qualified, excluded: universe.length - qualified },
        rows,
      },
      { nextCursor: null }
    );
  }

  if (p === "options/chain") {
    const underlyingId = url.searchParams.get("underlyingId") || "NSE:INDEX:NIFTY50";
    const expiry = url.searchParams.get("expiry") || undefined;
    const chain = optionChain(underlyingId, expiry);
    if (!chain) return fail("NOT_FOUND", "Option chain not available.", 404);
    return ok(chain);
  }
  if (p === "options/expiries") {
    const underlyingId = url.searchParams.get("underlyingId") || "NSE:INDEX:NIFTY50";
    return ok({ expiries: expiries(underlyingId) });
  }
  if (p === "options/oi") {
    if (!ent.premium) return fail("UPGRADE_REQUIRED", "OI analysis needs the Premium plan.", 403);
    const underlyingId = url.searchParams.get("underlyingId") || "NSE:INDEX:NIFTY50";
    const analysis = oiAnalysis(underlyingId, url.searchParams.get("expiry") || undefined);
    if (!analysis) return fail("NOT_FOUND", "OI data not available.", 404);
    return ok(analysis);
  }

  if (p === "watchlists" && method === "GET") {
    const db = await readDb();
    const lists = db.watchlists.filter((w) => w.userId === user.id);
    return ok({
      lists: lists.map((l) => ({
        id: l.id,
        name: l.name,
        items: l.items.map((id) => {
          const q = getQuote(id);
          return { instrumentId: id, symbol: q?.symbol ?? id, name: q?.name ?? "", ltp: q?.ltp ?? null, changePct: q?.changePct ?? null };
        }),
      })),
    });
  }

  if (p === "watchlists" && method === "POST") {
    const name = String(body.name || "New list").trim().slice(0, 40);
    const list = { id: crypto.randomUUID(), userId: user.id, name, items: [] as string[] };
    await updateDb((d) => {
      d.watchlists.push(list);
    });
    return ok(list);
  }

  if (p === "watchlists/items" && method === "POST") {
    const instrumentId = String(body.instrumentId || "");
    const action = String(body.action || "add") as "add" | "remove";
    if (!findInstrument(instrumentId)) return fail("NOT_FOUND", "Unknown instrument.", 404);
    const result = await updateDb((d) => {
      let list = d.watchlists.find((w) => w.userId === user.id);
      if (!list) {
        list = { id: crypto.randomUUID(), userId: user.id, name: "Core", items: [] };
        d.watchlists.push(list);
      }
      if (action === "add" && !list.items.includes(instrumentId)) list.items.push(instrumentId);
      if (action === "remove") list.items = list.items.filter((i) => i !== instrumentId);
      return { added: action === "add", listId: list.id };
    });
    return ok(result);
  }

  if (p === "alerts" && method === "GET") {
    const db = await readDb();
    const alerts = db.alerts
      .filter((a) => a.userId === user.id)
      .map((a) => {
        const q = getQuote(a.instrumentId);
        return { ...a, symbol: q?.symbol ?? a.instrumentId, ltp: q?.ltp ?? null };
      });
    return ok({ alerts });
  }

  if (p === "alerts" && method === "POST") {
    const instrumentId = String(body.instrumentId || "");
    const condition = String(body.condition || "above") as "above" | "below";
    const price = Number(body.price);
    if (!findInstrument(instrumentId)) return fail("NOT_FOUND", "Unknown instrument.", 404);
    if (!isFinite(price) || price <= 0) return fail("VALIDATION", "Enter a price above zero.", 422, { price: "Enter a valid price." });
    const alert = {
      id: crypto.randomUUID(),
      userId: user.id,
      instrumentId,
      condition,
      price,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    await updateDb((d) => {
      d.alerts.push(alert);
    });
    return ok(alert);
  }

  if (p.startsWith("alerts/")) {
    const id = p.split("/")[1];
    const db = await readDb();
    const alert = db.alerts.find((a) => a.id === id && a.userId === user.id);
    if (!alert) return fail("NOT_FOUND", "Alert not found.", 404);
    if (method === "DELETE") {
      await updateDb((d) => {
        d.alerts = d.alerts.filter((a) => a.id !== id);
      });
      return ok({ deleted: true });
    }
    if (method === "PATCH") {
      await updateDb((d) => {
        const a = d.alerts.find((x) => x.id === id);
        if (a && typeof body.enabled === "boolean") a.enabled = body.enabled;
      });
      return ok({ updated: true });
    }
  }

  if (p === "referrals/me") {
    const db = await readDb();
    const invited = db.users.filter((u) => u.referredBy === user.id);
    return ok({
      code: user.referralCode,
      link: `https://instox.example/r/${user.referralCode}`,
      invited: invited.map((u) => ({ name: u.name.split(" ")[0] + " " + (u.name.split(" ")[1]?.[0] ?? "") + ".", joinedAt: u.createdAt })),
      rewardRules: "Rewards stay disabled until the owner approves a reward rule. No reward is promised.",
    });
  }

  if (p === "paper/transactions" && method === "POST") {
    const instrumentId = String(body.instrumentId || "");
    const side = String(body.side || "BUY") as "BUY" | "SELL";
    const qty = Math.floor(Number(body.qty));
    const q = getQuote(instrumentId);
    if (!q) return fail("NOT_FOUND", "Unknown instrument.", 404);
    if (!isFinite(qty) || qty <= 0) return fail("VALIDATION", "Enter a quantity above zero.", 422, { qty: "Enter a valid quantity." });
    const fee = Math.round(qty * q.ltp * 0.0003 * 100) / 100;
    await updateDb((d) => {
      d.paperTx.push({ id: crypto.randomUUID(), userId: user.id, instrumentId, side, qty, price: q.ltp, fee, at: new Date().toISOString() });
    });
    return ok({ filled: true, price: q.ltp, fee, note: "Simulation only. No broker order was placed." });
  }

  if (p === "billing/orders" && method === "POST") {
    const db = await readDb();
    const plan = db.plans.find((x) => x.id === String(body.planId) && x.active);
    if (!plan) return fail("NOT_FOUND", "Plan is not available.", 404);
    const order = {
      id: `ord-${crypto.randomBytes(4).toString("hex")}`,
      userId: user.id,
      planId: plan.id,
      planVersion: plan.version,
      amountPaise: plan.pricePaise,
      status: "paid" as const,
      createdAt: new Date().toISOString(),
      paidAt: new Date().toISOString(),
    };
    const now = new Date();
    const end = new Date(now.getTime() + plan.durationDays * 86400000);
    await updateDb((d) => {
      d.orders.push(order);
      d.subscriptions = d.subscriptions.filter((s) => s.userId !== user.id);
      d.subscriptions.push({ userId: user.id, planVersion: plan.version, startAt: now.toISOString(), endAt: end.toISOString(), status: "active" });
      d.audit.push({
        id: crypto.randomUUID(),
        actorId: user.id,
        action: "billing.sandbox_grant",
        resourceId: order.id,
        at: now.toISOString(),
        reason: "Sandbox checkout. Signed webhook verification is simulated.",
      });
    });
    return ok({ order, subscription: { status: "active", endAt: end.toISOString() }, mode: "SANDBOX" });
  }

  // ---------- Saved scans (custom screeners) ----------
  // `POST /scans` already runs the equity screener, so named scans live under `saved-scans`.
  if (p === "saved-scans") {
    if (method === "GET") {
      const db = await readDb();
      return ok({ scans: (db.scans ?? []).filter((s) => s.userId === user.id) });
    }
    if (method === "POST") {
      const name = String(body.name || "").trim();
      const kind: "equity" | "options" = String(body.kind || "equity") === "options" ? "options" : "equity";
      const raw = (body.rules ?? {}) as Record<string, unknown>;
      const rules: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (["string", "number", "boolean"].includes(typeof v)) rules[k] = v as string | number | boolean;
        if (Object.keys(rules).length >= 12) break;
      }
      const fieldErrors: Record<string, string> = {};
      if (name.length < 2) fieldErrors.name = "Give the scan a name of at least 2 characters.";
      if (name.length > 40) fieldErrors.name = "Keep the name under 40 characters.";
      if (!Object.keys(rules).length) fieldErrors.rules = "Set at least one rule before you save.";
      if (Object.keys(fieldErrors).length) return fail("VALIDATION", "Check the scan name and rules.", 422, fieldErrors);
      const db = await readDb();
      const mine = (db.scans ?? []).filter((s) => s.userId === user.id);
      if (mine.length >= 10) return fail("LIMIT", "You can keep up to 10 saved scans. Delete one first.", 422);
      const scan = { id: `scan-${crypto.randomBytes(4).toString("hex")}`, userId: user.id, name, kind, rules, createdAt: new Date().toISOString() };
      await updateDb((d) => {
        d.scans = [...(d.scans ?? []), scan];
        d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: "scan.save", resourceId: scan.id, at: new Date().toISOString() });
      });
      return ok(scan);
    }
  }
  const scanId = p.match(/^saved-scans\/([^/]+)$/)?.[1];
  if (scanId && (method === "PATCH" || method === "DELETE")) {
    const db = await readDb();
    const scan = (db.scans ?? []).find((s) => s.id === scanId && s.userId === user.id);
    if (!scan) return fail("NOT_FOUND", "Saved scan not found.", 404);
    if (method === "DELETE") {
      await updateDb((d) => {
        d.scans = (db.scans ?? []).filter((s) => s.id !== scanId);
        d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: "scan.delete", resourceId: scanId, at: new Date().toISOString() });
      });
      return ok({ deleted: true });
    }
    const name = body.name === undefined ? scan.name : String(body.name).trim();
    if (name.length < 2 || name.length > 40) return fail("VALIDATION", "Name must be 2 to 40 characters.", 422, { name: "Name must be 2 to 40 characters." });
    const rules = body.rules && typeof body.rules === "object"
      ? Object.fromEntries(Object.entries(body.rules as Record<string, unknown>).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v))) as Record<string, string | number | boolean>
      : scan.rules;
    await updateDb((d) => {
      const s = (d.scans ?? []).find((x) => x.id === scanId)!;
      s.name = name;
      s.rules = rules;
      d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: "scan.update", resourceId: scanId, at: new Date().toISOString() });
    });
    return ok({ updated: true });
  }

  // ---------- AI ----------
  if (p === "ai/chat" && method === "POST") {
    const message = String(body.message || "").trim();
    if (!message) return fail("VALIDATION", "Type a question.", 422);
    const used = await quotaUsed(user.id, "chat");
    if (used >= ent.aiDailyLimit) return fail("QUOTA_EXCEEDED", `Daily AI limit reached (${ent.aiDailyLimit}).`, 429);
    const reply = buildAnswer(message);
    await bumpQuota(user.id, "chat");
    await updateDb((d) => {
      let thread = d.threads.find((t) => t.id === String(body.threadId || "") && t.userId === user.id);
      if (!thread) {
        thread = { id: crypto.randomUUID(), userId: user.id, title: message.slice(0, 48), messages: [], updatedAt: new Date().toISOString() };
        d.threads.push(thread);
      }
      thread.messages.push({ role: "user", content: message, at: new Date().toISOString() });
      thread.messages.push({ role: "assistant", content: reply.text, at: new Date().toISOString() });
      thread.updatedAt = new Date().toISOString();
    });
    return ok({ ...reply, quota: { used: used + 1, limit: ent.aiDailyLimit } });
  }

  if (p === "ai/tip-check" && method === "POST") {
    const instrumentId = String(body.instrumentId || "");
    const side = String(body.side || "BUY") as "BUY" | "SELL";
    const entry = Number(body.entry);
    const stop = Number(body.stop);
    const target = Number(body.target);
    const a = analyze(instrumentId);
    if (!a) return fail("NOT_FOUND", "Unknown instrument.", 404);
    if (![entry, stop, target].every((n) => isFinite(n) && n > 0)) return fail("VALIDATION", "Enter entry, stop and target above zero.", 422);
    const buyOk = side === "BUY" && stop < entry && target > entry;
    const sellOk = side === "SELL" && stop > entry && target < entry;
    if (!buyOk && !sellOk) {
      return fail("INVALID_LEVELS", "Levels are inverted for this side.", 422, {
        stop: `For ${side}, the stop must be ${side === "BUY" ? "below" : "above"} entry.`,
        target: `For ${side}, the target must be ${side === "BUY" ? "above" : "below"} entry.`,
      });
    }
    const used = await quotaUsed(user.id, "tipcheck");
    if (used >= ent.tipCheckerDailyLimit) return fail("QUOTA_EXCEEDED", `Daily tip-checker limit reached (${ent.tipCheckerDailyLimit}).`, 429);
    const risk = Math.abs(entry - stop);
    const reward = Math.abs(target - entry);
    const rr = Math.round((reward / risk) * 100) / 100;
    const facts = a.facts;
    const checks = [
      { label: "Trend supports the side", pass: side === "BUY" ? facts.trend === "Uptrend" : facts.trend === "Downtrend", detail: `Trend: ${facts.trend}` },
      { label: "Momentum in a workable band", pass: side === "BUY" ? facts.rsi14 >= 45 && facts.rsi14 <= 72 : facts.rsi14 >= 28 && facts.rsi14 <= 55, detail: `RSI14 ${facts.rsi14}` },
      { label: "Reward is at least 1.5x risk", pass: rr >= 1.5, detail: `R:R = 1 : ${rr}` },
      { label: "Entry near current price (within 3%)", pass: Math.abs(entry - a.quote.ltp) / a.quote.ltp <= 0.03, detail: `LTP ${a.quote.ltp}` },
    ];
    await bumpQuota(user.id, "tipcheck");
    const passed = checks.filter((c) => c.pass).length;
    return ok({
      verdict: passed === 4 ? "ALIGNED" : passed >= 2 ? "MIXED" : "CAUTION",
      riskReward: rr,
      risk,
      reward,
      checks,
      facts,
      asOf: a.asOf,
      mode: DATA_MODE,
      disclaimer: "Deterministic check of indicator rules. Not investment advice, not a forecast, and not an order.",
      quota: { used: used + 1, limit: ent.tipCheckerDailyLimit },
    });
  }

  if (p === "ai/analyze" && method === "POST") {
    const a = analyze(String(body.instrumentId || ""));
    if (!a) return fail("NOT_FOUND", "Unknown instrument.", 404);
    return ok({ ...a, summary: a.signal ? signalSummary(a.symbol, a.facts, a.signal.direction) : "Not enough closed bars for a signal." });
  }

  // ---------- Admin ----------
  if (p.startsWith("admin/")) {
    if (!ent.staff) return fail("FORBIDDEN", "Staff access required.", 403);

    if (p === "admin/tips" && method === "POST") {
      const contractId = String(body.instrumentId || "");
      const db = await readDb();
      const inst = db.instruments.find((i) => i.id === contractId);
      if (!inst) return fail("NOT_FOUND", "Unknown contract. Choose an instrument from the master.", 404);
      if (!inst.active) return fail("INACTIVE", "This instrument is deactivated. Choose an active contract.", 409);
      if (isExpiredContract(inst)) return fail("EXPIRED_CONTRACT", "This contract expiry has passed. Choose a later expiry.", 409);
      const isDerivative = inst.instrumentType === "future" || inst.instrumentType === "option";
      const side = String(body.side || "BUY") as "BUY" | "SELL";
      const entryMin = Number(body.entryMin);
      const entryMax = Number(body.entryMax);
      const sl = Number(body.sl);
      const targets = (Array.isArray(body.targets) ? body.targets : []).map(Number).filter((n) => isFinite(n));
      const visibility = String(body.visibility || "free") as "free" | "premium";
      const category = String(body.category || (isDerivative ? "F&O" : "Swing")) as "Intraday" | "Swing" | "F&O";
      const priceBasis = String(body.priceBasis || "contract") as "contract" | "underlying";
      const rationale = String(body.rationale || "").trim();
      const fieldErrors: Record<string, string> = {};
      if (isDerivative && category !== "F&O") {
        return fail("VALIDATION", "A futures or options contract uses the F&O category.", 422, { category: "Choose F&O for this contract." });
      }
      if (!isDerivative && category === "F&O") {
        return fail("VALIDATION", "An F&O idea needs a futures or options contract.", 422, { category: "Choose a futures or options contract." });
      }
      if (priceBasis !== "contract" && priceBasis !== "underlying") {
        return fail("VALIDATION", "Choose a price basis.", 422, { priceBasis: "Choose contract price or underlying price." });
      }
      Object.assign(fieldErrors, levelErrors(side, entryMin, entryMax, sl, targets, rationale));
      for (const value of [entryMin, entryMax, sl, ...targets]) {
        if (isFinite(value) && !onTick(value, inst.tickSize)) {
          fieldErrors.levels = `Levels must sit on the ${inst.tickSize} tick size of this contract.`;
          break;
        }
      }
      if (Object.keys(fieldErrors).length) return fail("VALIDATION", "Check the idea levels.", 422, fieldErrors);

      // The idea's validity end is separate from the contract expiry, and never outlives it.
      const contractEnd = inst.expiry ? new Date(`${inst.expiry}T23:59:59+05:30`).getTime() : null;
      const ideaEnd = Date.now() + 7 * 86400000;
      const expiresAt = new Date(contractEnd ? Math.min(ideaEnd, contractEnd) : ideaEnd).toISOString();
      if (new Date(expiresAt).getTime() <= Date.now()) {
        return fail("EXPIRED_CONTRACT", "This contract has no usable time left. Choose a later expiry.", 409);
      }

      const now = new Date().toISOString();
      const contract = contractSnapshot(inst);
      const tip: Tip = {
        id: `tip-${crypto.randomBytes(3).toString("hex")}`,
        instrumentId: inst.id,
        authorId: user.id,
        contract,
        trackingMode: contract.trackingMode,
        category,
        side,
        entryMin,
        entryMax,
        sl,
        targets,
        visibility,
        status: "DRAFT",
        rationale,
        version: 1,
        createdAt: now,
        expiresAt,
        events: [{ id: crypto.randomUUID(), type: "EDITED", at: now, note: `Created as a draft by ${user.name}. Not public.` }],
      };
      await updateDb((d) => {
        d.tips.push(tip);
        d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: "tip.create", resourceId: tip.id, at: now, reason: `${inst.id} · ${side} · ${visibility}` });
      });
      return ok(tip);
    }

    // Edit or correct an idea. Contract, side and category stay fixed so tracked history keeps its meaning.
    if (p === "admin/tips" && method === "PATCH") {
      const tipId = String(body.tipId || "");
      const db = await readDb();
      const tip = db.tips.find((t) => t.id === tipId);
      if (!tip) return fail("NOT_FOUND", "Idea not found.", 404);
      // Staff work on their own drafts only. The Owner may correct any idea.
      if (user.role !== "superadmin" && tip.authorId !== user.id) {
        return fail("FORBIDDEN", "You can edit only your own ideas.", 403);
      }
      if (!["DRAFT", "PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2"].includes(tip.status)) {
        return fail("INVALID_STATE", `This idea is ${tip.status} and cannot be edited.`, 409);
      }
      const wasPublished = tip.status !== "DRAFT";
      const entryMin = Number(body.entryMin);
      const entryMax = Number(body.entryMax);
      const sl = Number(body.sl);
      const targets = (Array.isArray(body.targets) ? body.targets : []).map(Number).filter((n) => isFinite(n));
      const visibility = String(body.visibility || tip.visibility);
      const rationale = String(body.rationale ?? tip.rationale).trim();
      if (visibility !== "free" && visibility !== "premium") {
        return fail("VALIDATION", "Visibility must be free or premium.", 422, { visibility: "Choose free or premium." });
      }
      const fieldErrors = levelErrors(tip.side, entryMin, entryMax, sl, targets, rationale);
      if (Object.keys(fieldErrors).length) return fail("VALIDATION", "Check the idea levels.", 422, fieldErrors);

      const changes: string[] = [];
      if (tip.entryMin !== entryMin || tip.entryMax !== entryMax) changes.push(`entry zone ${tip.entryMin}–${tip.entryMax} → ${entryMin}–${entryMax}`);
      if (tip.sl !== sl) changes.push(`stop ${tip.sl} → ${sl}`);
      if (tip.targets.join(",") !== targets.join(",")) changes.push(`targets ${tip.targets.join(" / ")} → ${targets.join(" / ")}`);
      if (tip.visibility !== visibility) changes.push(`visibility ${tip.visibility} → ${visibility}`);
      if (tip.rationale !== rationale) changes.push("rationale updated");
      if (!changes.length) return ok({ tipId, version: tip.version, changes });

      const now = new Date().toISOString();
      const nextVersion = tip.version + 1;
      const previous = `v${tip.version}: entry ${tip.entryMin}–${tip.entryMax}, stop ${tip.sl}, targets ${tip.targets.join(" / ")}`;
      await updateDb((d) => {
        const t = d.tips.find((x) => x.id === tipId)!;
        t.entryMin = entryMin;
        t.entryMax = entryMax;
        t.sl = sl;
        t.targets = targets;
        t.visibility = visibility as "free" | "premium";
        t.rationale = rationale;
        t.version = nextVersion;
        t.events.push({
          id: crypto.randomUUID(),
          type: "EDITED",
          at: now,
          note: `${wasPublished ? "Corrected after publication" : "Edited before publication"} by ${user.name}: ${changes.join("; ")}. Kept ${previous}.`,
        });
        // One audit row per changed field, so every change is visible on its own.
        for (const change of changes) {
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: wasPublished ? "tip.correct" : "tip.edit", resourceId: tipId, at: now, reason: change });
        }
      });
      return ok({ tipId, version: nextVersion, changes });
    }

    // Direct publish. Safe to retry: one version and one audit event per publication.
    if (p === "admin/tips/publish" && method === "POST") {
      const tipId = String(body.tipId || "");
      const db = await readDb();
      const tip = db.tips.find((t) => t.id === tipId);
      if (!tip) return fail("NOT_FOUND", "Idea not found.", 404);
      const allowed = user.role === "superadmin" || user.canPublishTips === true;
      if (!allowed) {
        return fail("FORBIDDEN", "Publishing research needs the Owner's permission. Ask the Owner to turn it on in Roles.", 403);
      }
      if (user.role !== "superadmin" && tip.authorId !== user.id) {
        return fail("FORBIDDEN", "You can publish only your own research.", 403);
      }
      if (tip.publishedAt && tip.status !== "DRAFT") {
        // A retry or a double click must not create a second edition.
        return ok({ tipId, status: tip.status, version: tip.version, publishedAt: tip.publishedAt, changed: false });
      }
      if (tip.status !== "DRAFT") {
        return fail("INVALID_STATE", `Only a draft can be published. This idea is ${tip.status}.`, 409);
      }
      const inst = db.instruments.find((i) => i.id === tip.instrumentId);
      if (!inst) return fail("NOT_FOUND", "The contract is missing from the instrument master.", 409);
      if (!inst.active) return fail("INACTIVE", "This instrument is deactivated. Choose an active contract.", 409);
      if (isExpiredContract(inst)) return fail("EXPIRED_CONTRACT", "This contract expiry has passed. Choose a later expiry.", 409);
      if (new Date(tip.expiresAt).getTime() <= Date.now()) {
        return fail("IDEA_EXPIRED", "This idea's validity end has passed. Create a new idea.", 409);
      }
      const fieldErrors = levelErrors(tip.side, tip.entryMin, tip.entryMax, tip.sl, tip.targets, tip.rationale);
      if (Object.keys(fieldErrors).length) return fail("VALIDATION", "The stored levels are not valid. Edit the idea first.", 422, fieldErrors);
      if (tip.visibility !== "free" && tip.visibility !== "premium") {
        return fail("VALIDATION", "Choose Free or Premium for this idea.", 422, { visibility: "Invalid audience." });
      }
      const now = new Date().toISOString();
      await updateDb((d) => {
        const t = d.tips.find((x) => x.id === tipId)!;
        t.status = "PUBLISHED_WAIT_ENTRY";
        t.publishedAt = now;
        t.publisherId = user.id;
        t.events.push({
          id: crypto.randomUUID(),
          type: "PUBLISHED",
          at: now,
          note: `Published directly by ${user.name}. ${t.visibility === "premium" ? "Premium" : "Free"} audience. Contract ${t.instrumentId}. Levels: entry ${t.entryMin}–${t.entryMax}, stop ${t.sl}, targets ${t.targets.join(" / ")}. Version v${t.version}.`,
        });
        d.audit.push({
          id: crypto.randomUUID(),
          actorId: user.id,
          action: "tip.publish",
          resourceId: tipId,
          at: now,
          reason: `Direct publish · ${t.visibility} · ${t.instrumentId} · v${t.version}`,
        });
      });
      const after = (await readDb()).tips.find((t) => t.id === tipId)!;
      return ok({ tipId, status: after.status, version: after.version, publishedAt: after.publishedAt, changed: true });
    }

    // ---------- Instrument master ----------
    if (p === "admin/instruments" && (method === "POST" || method === "PATCH")) {
      if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner Admin can manage instruments.", 403);
      const venue = String(body.venue || "").trim().toUpperCase();
      const symbol = String(body.symbol || "").trim().toUpperCase();
      const name = String(body.name || "").trim();
      const market = String(body.market || "") as "equity" | "index" | "commodity" | "currency" | "forex" | "crypto";
      const instrumentType = String(body.instrumentType || "") as "equity" | "index" | "future" | "option" | "pair";
      const tickSize = Number(body.tickSize);
      const lotSize = Number(body.lotSize);
      const fieldErrors: Record<string, string> = {};
      if (!venue) fieldErrors.venue = "Enter the exchange or venue.";
      if (!symbol) fieldErrors.symbol = "Enter the display symbol.";
      if (!name) fieldErrors.name = "Enter the full name.";
      if (!isFinite(tickSize) || tickSize <= 0) fieldErrors.tickSize = "Tick size must be greater than zero.";
      if (!isFinite(lotSize) || lotSize <= 0) fieldErrors.lotSize = "Lot size must be greater than zero.";
      if (!["equity", "index", "commodity", "currency", "forex", "crypto"].includes(market)) fieldErrors.market = "Choose a market.";
      if (!["equity", "index", "future", "option", "pair"].includes(instrumentType)) fieldErrors.instrumentType = "Choose an instrument type.";
      if (Object.keys(fieldErrors).length) return fail("VALIDATION", "Check the instrument fields.", 422, fieldErrors);

      const underlyingSymbol = String(body.underlyingSymbol || "").trim().toUpperCase();
      const expiry = String(body.expiry || "").trim();
      const strike = body.strike === undefined || body.strike === "" ? undefined : Number(body.strike);
      const right = body.right === "CE" || body.right === "PE" ? (body.right as "CE" | "PE") : undefined;
      if (instrumentType === "future" 
        && (!underlyingSymbol || !expiry)) return fail("VALIDATION", "A future needs an underlying and an expiry.", 422, { expiry: "Underlying and expiry are required." });
      if (instrumentType === "option" && (!underlyingSymbol || !expiry || !isFinite(strike ?? NaN) || !right)) {
        return fail("VALIDATION", "An option needs an underlying, expiry, strike and CE or PE.", 422, { strike: "Contract fields are required." });
      }
      const baseAsset = String(body.baseAsset || "").trim().toUpperCase() || undefined;
      const quoteAsset = String(body.quoteAsset || "").trim().toUpperCase() || undefined;
      if (instrumentType === "pair" && (!baseAsset || !quoteAsset)) return fail("VALIDATION", "A pair needs a base and a quote asset.", 422, { baseAsset: "Base and quote are required." });

      const derivedId = instrumentType === "option"
        ? `${venue}:OPT:${underlyingSymbol}:${expiry}:${strike}:${right}`
        : instrumentType === "future"
          ? `${venue}:FUT:${underlyingSymbol}:${expiry}`
          : instrumentType === "pair"
            ? `${venue}:PAIR:${baseAsset}${quoteAsset}`
            : instrumentType === "index"
              ? `${venue}:INDEX:${symbol}`
              : `${venue}:EQ:${symbol}`;

      const base = {
        symbol,
        name,
        market,
        venue,
        instrumentType,
        underlyingSymbol: underlyingSymbol || undefined,
        baseAsset,
        quoteAsset,
        expiry: expiry || undefined,
        strike: instrumentType === "option" ? strike : undefined,
        right: instrumentType === "option" ? right : undefined,
        currency: String(body.currency || "INR"),
        tickSize,
        lotSize,
        quoteUnit: String(body.quoteUnit || "per unit"),
        referencePrice: body.referencePrice === undefined || body.referencePrice === "" ? undefined : Number(body.referencePrice),
        providerId: String(body.providerId || "").trim() || undefined,
        label: String(body.label || "Owner added"),
        active: body.active !== false,
      };

      if (method === "POST") {
        const db = await readDb();
        if (db.instruments.some((i) => i.id === derivedId)) {
          return fail("DUPLICATE", "This contract already exists in the master. Edit the existing entry.", 409);
        }
        const created = { ...base, id: derivedId, createdAt: new Date().toISOString() };
        await updateDb((d) => {
          d.instruments.push(created);
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action: "instrument.add", resourceId: created.id, at: new Date().toISOString(), reason: `${market} · ${venue} · ${instrumentType}` });
        });
        return ok(created);
      }

      const id = String(body.id || "");
      const db = await readDb();
      const existing = db.instruments.find((i) => i.id === id);
      if (!existing) return fail("NOT_FOUND", "Instrument not found.", 404);
      await updateDb((d) => {
        const i = d.instruments.find((x) => x.id === id)!;
        i.symbol = base.symbol;
        i.name = base.name;
        i.currency = base.currency;
        i.tickSize = base.tickSize;
        i.lotSize = base.lotSize;
        i.quoteUnit = base.quoteUnit;
        i.active = base.active;
        if (base.referencePrice !== undefined) i.referencePrice = base.referencePrice;
        if (base.providerId) i.providerId = base.providerId;
        d.audit.push({
          id: crypto.randomUUID(),
          actorId: user.id,
          action: base.active ? "instrument.update" : "instrument.deactivate",
          resourceId: id,
          at: new Date().toISOString(),
          reason: base.active ? "Details updated" : "Deactivated. Hidden from new posts, kept in history.",
        });
      });
      return ok({ id, saved: true, active: base.active });
    }

    if (p === "admin/instruments" && method === "GET") {
      const db = await readDb();
      return ok({ instruments: db.instruments });
    }

    // ---------- Provider credentials (Owner only) ----------
    if (p === "admin/integrations" && method === "GET") {
      if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner can see provider keys.", 403);
      const db = await readDb();
      return ok({ integrations: (db.integrations ?? []).map(maskIntegration) });
    }

    if (p === "admin/integrations" && method === "POST") {
      if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner can add provider keys.", 403);
      const provider = String(body.provider || "").trim();
      const label = String(body.label || "").trim();
      const key = String(body.key || "").trim();
      const secret = String(body.secret || "").trim();
      const kindRaw = String(body.kind || "other");
      const kind: Integration["kind"] = kindRaw === "market" || kindRaw === "push" ? kindRaw : "other";
      const fieldErrors: Record<string, string> = {};
      if (provider.length < 2 || provider.length > 40) fieldErrors.provider = "Name the provider in 2 to 40 characters.";
      if (label.length < 2 || label.length > 60) fieldErrors.label = "Give the key a label in 2 to 60 characters.";
      if (key.length < 8) fieldErrors.key = "Enter the full API key (at least 8 characters).";
      if (Object.keys(fieldErrors).length) return fail("VALIDATION", "Check the provider details.", 422, fieldErrors);
      const now = new Date().toISOString();
      const row: Integration = {
        id: `int-${crypto.randomBytes(4).toString("hex")}`,
        provider,
        label,
        kind,
        keyLast4: key.slice(-4),
        keyCipher: sealSecret(key),
        secretCipher: secret ? sealSecret(secret) : undefined,
        active: true,
        createdAt: now,
        updatedAt: now,
        updatedBy: user.id,
      };
      await updateDb((d) => {
        d.integrations = [...(d.integrations ?? []), row];
        d.audit.push({
          id: crypto.randomUUID(),
          actorId: user.id,
          action: "integration.create",
          resourceId: row.id,
          at: now,
          reason: `${provider} key added (${label}, used for ${kind}). Secret values are never written to the audit log.`,
        });
      });
      return ok({ integration: maskIntegration(row) });
    }

    if (p === "admin/integrations" && method === "PATCH") {
      if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner can change provider keys.", 403);
      const id = String(body.id || "");
      const db = await readDb();
      const row = (db.integrations ?? []).find((i) => i.id === id);
      if (!row) return fail("NOT_FOUND", "Provider key not found.", 404);
      const key = String(body.key || "").trim();
      const secret = String(body.secret || "").trim();
      if (key && key.length < 8) return fail("VALIDATION", "Enter the full API key (at least 8 characters).", 422, { key: "Enter the full API key." });
      const now = new Date().toISOString();
      await updateDb((d) => {
        const target = (d.integrations ?? []).find((i) => i.id === id)!;
        if (typeof body.active === "boolean") target.active = body.active;
        if (body.kind === "market" || body.kind === "push" || body.kind === "other") target.kind = body.kind;
        if (key) {
          target.keyCipher = sealSecret(key);
          target.keyLast4 = key.slice(-4);
        }
        if (secret) target.secretCipher = sealSecret(secret);
        target.updatedAt = now;
        target.updatedBy = user.id;
        d.audit.push({
          id: crypto.randomUUID(),
          actorId: user.id,
          action: "integration.update",
          resourceId: id,
          at: now,
          reason: `${target.provider}: ${typeof body.active === "boolean" ? (body.active ? "turned on" : "turned off") : "credential replaced"}. Secret values are never written to the audit log.`,
        });
      });
      return ok({ saved: true });
    }

    if (p === "admin/integrations" && method === "DELETE") {
      if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner can remove provider keys.", 403);
      const id = String(body.id || "");
      const db = await readDb();
      const row = (db.integrations ?? []).find((i) => i.id === id);
      if (!row) return fail("NOT_FOUND", "Provider key not found.", 404);
      await updateDb((d) => {
        d.integrations = (d.integrations ?? []).filter((i) => i.id !== id);
        d.audit.push({
          id: crypto.randomUUID(),
          actorId: user.id,
          action: "integration.delete",
          resourceId: id,
          at: new Date().toISOString(),
          reason: `${row.provider} key added (${row.label}).`.replace("added", "removed"),
        });
      });
      return ok({ deleted: true });
    }

    // ---------- App devices and push readiness (Owner only) ----------
    if (p === "admin/devices" && method === "GET") {
      if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner can see app devices.", 403);
      const db = await readDb();
      const names = new Map(db.users.map((u) => [u.id, u.name]));
      const devices = (db.devices ?? [])
        .slice()
        .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
        .map((d) => ({
          id: d.id,
          userId: d.userId,
          userName: names.get(d.userId) ?? d.userId,
          platform: d.platform,
          appVersion: d.appVersion,
          hasPushToken: !!d.pushToken,
          pushTokenLast4: d.pushToken ? d.pushToken.slice(-4) : null,
          createdAt: d.createdAt,
          lastSeenAt: d.lastSeenAt,
        }));
      const pushKeyOn = (db.integrations ?? []).some((i) => i.kind === "push" && i.active);
      const withToken = devices.filter((d) => d.hasPushToken).length;
      const flagOn = db.settings.flags.push === true;
      // The send job does not exist yet. Until it is written, push cannot run even if every other step is done.
      const workerBuilt = false;
      const checklist = [
        {
          key: "key",
          title: "Push provider key (for example Firebase Cloud Messaging)",
          done: pushKeyOn,
          detail: pushKeyOn
            ? "An active key for push notifications is saved in Provider keys."
            : "Add a key in Provider keys and set “Used for” to Push notifications.",
        },
        {
          key: "token",
          title: "At least one device with a push token",
          done: withToken > 0,
          detail:
            withToken > 0
              ? `${withToken} device(s) can receive push.`
              : "The app does not register a push token yet. It needs a Firebase project and google-services.json in the Android build.",
        },
        {
          key: "flag",
          title: "Push feature flag is on",
          done: flagOn,
          detail: flagOn ? "Push is switched on in System settings." : "Turn on the push flag in System settings after the steps above are done.",
        },
        {
          key: "worker",
          title: "Server send job",
          done: workerBuilt,
          detail: "Not built yet. A scheduled worker is needed to call the push provider when an idea or an alert fires.",
        },
      ];
      return ok({
        devices,
        summary: {
          total: devices.length,
          android: devices.filter((d) => d.platform === "android").length,
          ios: devices.filter((d) => d.platform === "ios").length,
          web: devices.filter((d) => d.platform === "web").length,
          withToken,
        },
        push: { pushKeyOn, flagOn, workerBuilt, canPushNow: checklist.every((c) => c.done), checklist },
      });
    }

    if (p === "admin/actions" && method === "POST") {
      const action = String(body.action || "");
      const tipId = String(body.tipId || "");
      const db = await readDb();
      const tip = db.tips.find((t) => t.id === tipId);

      if (action.startsWith("tip.")) {
        if (!tip) return fail("NOT_FOUND", "Tip not found.", 404);
        const now = new Date().toISOString();
        // The review queue is retired. Publishing happens through admin/tips/publish.
        if (action === "tip.submit" || action === "tip.approve" || action === "tip.self_publish") {
          return fail("FLOW_RETIRED", "The review queue is retired. Open the idea and use Publish now.", 410);
        }
        if (action === "tip.withdraw") {
          await updateDb((d) => {
            const t = d.tips.find((x) => x.id === tipId)!;
            t.status = "WITHDRAWN";
            d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: tipId, at: now, reason: String(body.reason || "") });
          });
          return ok({ status: "WITHDRAWN" });
        }

        if (action === "tip.close") {
          await updateDb((d) => {
            const t = d.tips.find((x) => x.id === tipId)!;
            t.status = "EXPIRED";
            t.events.push({ id: crypto.randomUUID(), type: "EXPIRED", at: now, note: "Closed by staff" });
            d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: tipId, at: now });
          });
          return ok({ status: "EXPIRED" });
        }
      }

      if (action === "user.suspend" || action === "user.restore") {
        if (!ent.canBilling) return fail("FORBIDDEN", "Admin role required.", 403);
        const userId = String(body.userId || "");
        const target = await getUserById(userId);
        if (!target) return fail("NOT_FOUND", "User not found.", 404);
        if (target.role === "superadmin") return fail("FORBIDDEN", "A superadmin account cannot be suspended.", 403);
        await updateDb((d) => {
          const u = d.users.find((x) => x.id === userId)!;
          u.status = action === "user.suspend" ? "suspended" : "active";
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: userId, at: new Date().toISOString(), reason: String(body.reason || "") });
        });
        return ok({ status: action === "user.suspend" ? "suspended" : "active" });
      }

      // Publish permission: the Owner alone gives it or takes it away. One audit row per change.
      if (action === "user.publish_permission") {
        if (user.role !== "superadmin") return fail("FORBIDDEN", "Only the Owner can change tips posting.", 403);
        const userId = String(body.userId || "");
        const target = await getUserById(userId);
        if (!target) return fail("NOT_FOUND", "User not found.", 404);
        if (target.role === "superadmin") return fail("FORBIDDEN", "The Owner always keeps tips posting.", 403);
        if (target.role !== "admin" && target.role !== "moderator") return fail("VALIDATION", "Choose a staff account.", 422);
        const allowed = body.canPublish === true;
        const current = target.canPublishTips === true;
        if (current === allowed) return ok({ userId, canPublish: allowed, changed: false });
        await updateDb((d) => {
          const u = d.users.find((x) => x.id === userId)!;
          u.canPublishTips = allowed;
          d.audit.push({
            id: crypto.randomUUID(),
            actorId: user.id,
            action: "user.publish_permission",
            resourceId: userId,
            at: new Date().toISOString(),
            reason: `Tips posting ${allowed ? "turned on" : "turned off"} for ${target.name} (${target.role})`,
          });
        });
        return ok({ userId, canPublish: allowed, changed: true });
      }

      if (action === "plan.update") {
        if (!ent.canBilling) return fail("FORBIDDEN", "Admin role required.", 403);
        const price = Number(body.pricePaise);
        const duration = Number(body.durationDays);
        if (!isFinite(price) || price < 100) return fail("VALIDATION", "Price must be at least ₹1.", 422, { pricePaise: "Invalid price." });
        if (!isFinite(duration) || duration < 1 || duration > 3650) return fail("VALIDATION", "Duration is out of range.", 422);
        await updateDb((d) => {
          const plan = d.plans.find((x) => x.id === String(body.planId));
          if (!plan) return;
          plan.pricePaise = Math.round(price);
          plan.version = `premium-v${(parseInt(plan.version.split("v")[1] || "1", 10) || 1) + 1}`;
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: plan.id, at: new Date().toISOString(), reason: "New plan version. Existing subscribers keep their snapshot." });
        });
        return ok({ saved: true });
      }

      if (action === "flags.update") {
        if (user.role !== "superadmin") return fail("FORBIDDEN", "Superadmin role required.", 403);
        const flags = body.flags as Record<string, boolean>;
        await updateDb((d) => {
          d.settings.flags = { ...d.settings.flags, ...flags };
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: "feature_flags", at: new Date().toISOString() });
        });
        return ok({ flags: (await readDb()).settings.flags });
      }

      if (action === "notification.test") {
        await updateDb((d) => {
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: "notification", at: new Date().toISOString(), reason: "Test send to staff only" });
        });
        return ok({ delivered: 1, note: "Test send recorded for the signed-in staff account only." });
      }

      if (action === "referral.review") {
        if (!ent.canBilling) return fail("FORBIDDEN", "Admin role required.", 403);
        await updateDb((d) => {
          d.audit.push({ id: crypto.randomUUID(), actorId: user.id, action, resourceId: String(body.referralId || ""), at: new Date().toISOString() });
        });
        return ok({ reviewed: true });
      }

      return fail("UNKNOWN_ACTION", "Unknown admin action.", 400);
    }

    if (p === "admin/strategy/dry-run" && method === "POST") {
      const rows = getSignals();
      return ok({ counts: { buy: rows.filter((r) => r.direction === "BUY").length, sell: rows.filter((r) => r.direction === "SELL").length, sideways: rows.filter((r) => r.direction === "SIDEWAYS").length, none: rows.filter((r) => r.direction === "NO_SIGNAL").length }, version: "pulse-v1.0" });
    }
  }

  return fail("NOT_FOUND", `No route for /api/v1/${p}.`, 404);
}

// Provider credentials are sealed with AES-256-GCM. The key comes from the server secret, never from the client.
const INTEGRATION_KEY = crypto.scryptSync(process.env.SESSION_SECRET || "instox-sandbox-dev-secret-change-me", "instox-integrations", 32);

function sealSecret(value: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", INTEGRATION_KEY, iv);
  const ct = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

function maskIntegration(i: Integration) {
  return {
    id: i.id,
    provider: i.provider,
    label: i.label,
    kind: i.kind ?? "other",
    keyLast4: i.keyLast4,
    hasSecret: !!i.secretCipher,
    active: i.active,
    updatedAt: i.updatedAt,
    updatedBy: i.updatedBy,
  };
}

async function quotaUsed(userId: string, feature: string): Promise<number> {
  const db = await readDb();
  return db.aiUsage[`${userId}|${istDateKey()}|${feature}`] ?? 0;
}

async function bumpQuota(userId: string, feature: string) {
  await updateDb((d) => {
    const key = `${userId}|${istDateKey()}|${feature}`;
    d.aiUsage[key] = (d.aiUsage[key] ?? 0) + 1;
  });
}

function signalSummary(symbol: string, facts: { trend: string; rsi14: number; ema20: number; ema50: number; cprLower: number; cprUpper: number }, direction: string) {
  return `${symbol} is in a ${facts.trend.toLowerCase()}. EMA20 ${facts.ema20}, EMA50 ${facts.ema50}, RSI14 ${facts.rsi14}. CPR band ${facts.cprLower}-${facts.cprUpper}. Pulse baseline reads ${direction}.`;
}

function buildAnswer(question: string): { text: string; evidence: { label: string; value: string }[] } {
  const q = question.toLowerCase();
  const blocked = /(guarantee|sure ?shot|confirmed profit|multibagger|assured return)/.test(q);
  if (blocked) {
    return {
      text:
        "I cannot confirm or promise returns. I can only describe rule-based evidence from closed candles, and every market outcome is uncertain. Ask me for an indicator read, a comparison, or a tip check instead.",
      evidence: [],
    };
  }
  const upper = question.toUpperCase();
  const match = upper.match(/\b[A-Z][A-Z0-9&.-]{2,14}\b/g)?.map((t) => t.replace(/[.-]+$/, "")).find((t) => findInstrument(t));
  const inst = match ? findInstrument(match)! : findInstrument("RELIANCE")!;
  const a = analyze(inst.id);
  if (!a) return { text: "That instrument has no closed candle history in this sandbox.", evidence: [] };
  const dir = a.signal?.direction ?? "NO_SIGNAL";
  const text = [
    `${a.symbol}: ${signalSummary(a.symbol, a.facts, dir)}`,
    "",
    dir === "NO_SIGNAL"
      ? "No rule set is fully satisfied. The baseline does not force a call when filters disagree."
      : `Matched ${a.signal?.rules.filter((r) => r.passed).length}/4 conditions for the ${dir} rule set.`,
    "",
    "Solid limitations: fixture data, daily closed bars only, no order execution. This is not advice.",
  ].join("\n");
  return {
    text,
    evidence: [
      { label: "Close / LTP", value: String(a.quote.ltp) },
      { label: "EMA20 / EMA50", value: `${a.facts.ema20} / ${a.facts.ema50}` },
      { label: "RSI14", value: String(a.facts.rsi14) },
      { label: "CPR band", value: `${a.facts.cprLower} - ${a.facts.cprUpper}` },
      { label: "Data timestamp", value: a.asOf },
    ],
  };
}

export const dynamic = "force-dynamic";

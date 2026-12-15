import crypto from "node:crypto";
import { getQuote, getAllQuotes } from "./market";
import { buildFixtureCatalog, contractQuote, contractSnapshot, isExpiredContract } from "./instruments";
import type { MarketInstrument, TipContract } from "./instruments";

export type Role = "user" | "moderator" | "admin" | "superadmin";

export type User = {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  role: Role;
  status: "active" | "suspended";
  canPublishTips?: boolean;
  createdAt: string;
  referredBy?: string;
  referralCode: string;
};

export type Subscription = {
  userId: string;
  planVersion: string;
  startAt: string;
  endAt: string;
  status: "active" | "expired" | "cancelled";
};

export type Watchlist = { id: string; userId: string; name: string; items: string[] };

export type Alert = {
  id: string;
  userId: string;
  instrumentId: string;
  condition: "above" | "below";
  price: number;
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
};

export type PaperTx = {
  id: string;
  userId: string;
  instrumentId: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  fee: number;
  at: string;
};

export type TipStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "APPROVED"
  | "PUBLISHED_WAIT_ENTRY"
  | "ACTIVE"
  | "TARGET_1"
  | "TARGET_2"
  | "TARGET_3"
  | "STOPPED"
  | "EXPIRED"
  | "WITHDRAWN";

export type TipEvent = {
  id: string;
  type: "PUBLISHED" | "SUBMITTED" | "ENTRY" | "T1" | "T2" | "T3" | "SL" | "EXPIRED" | "CORRECTION" | "EDITED";
  at: string;
  price?: number;
  note?: string;
};

export type Tip = {
  id: string;
  instrumentId: string;
  authorId: string;
  reviewerId?: string;
  publisherId?: string;
  contract?: TipContract;
  trackingMode?: "auto" | "manual";
  category: "Intraday" | "Swing" | "F&O";
  side: "BUY" | "SELL";
  entryMin: number;
  entryMax: number;
  sl: number;
  targets: number[];
  visibility: "free" | "premium";
  status: TipStatus;
  rationale: string;
  version: number;
  createdAt: string;
  publishedAt?: string;
  expiresAt: string;
  events: TipEvent[];
};

export type Order = {
  id: string;
  userId: string;
  planId: string;
  planVersion: string;
  amountPaise: number;
  status: "created" | "paid" | "failed" | "refunded";
  createdAt: string;
  paidAt?: string;
};

export type AiMessage = { role: "user" | "assistant"; content: string; at: string };
export type Thread = { id: string; userId: string; title: string; messages: AiMessage[]; updatedAt: string };

export type SavedScan = {
  id: string;
  userId: string;
  name: string;
  kind: "equity" | "options";
  rules: Record<string, string | number | boolean>;
  createdAt: string;
};

export type Audit = { id: string; actorId: string; action: string; resourceId: string; at: string; reason?: string };

export type Integration = {
  id: string;
  provider: string;
  label: string;
  kind?: "market" | "push" | "other";
  keyLast4: string;
  keyCipher: string;
  secretCipher?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
};

export type Plan = {
  id: string;
  version: string;
  name: string;
  pricePaise: number;
  durationDays: number;
  active: boolean;
  features: string[];
};

export type Db = {
  users: User[];
  instruments: MarketInstrument[];
  subscriptions: Subscription[];
  watchlists: Watchlist[];
  alerts: Alert[];
  paperTx: PaperTx[];
  tips: Tip[];
  orders: Order[];
  threads: Thread[];
  aiUsage: Record<string, number>;
  scans?: SavedScan[];
  integrations?: Integration[];
  notificationReads?: Record<string, string[]>;
  devices?: Device[];
  audit: Audit[];
  plans: Plan[];
  settings: {
    brand: string;
    flags: Record<string, boolean>;
    marketDataMode: string;
    aiMode: string;
    paymentMode: string;
    legalVersions: Record<string, string>;
  };
};

const DB_PATH = `${process.cwd()}/data/db.json`;
const TABLE = "instox_kv";
const uid = () => crypto.randomUUID();

function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86400000).toISOString();
}

function seed(): Db {
  const now = new Date().toISOString();
  const users: User[] = [
    { id: "u-aarav", name: "Aarav Mehta", mobile: "9876543210", email: "aarav@example.com", role: "user", status: "active", createdAt: daysFromNow(-42), referralCode: "AARAV10" },
    { id: "u-priya", name: "Priya Sharma", mobile: "9876543211", email: "priya@example.com", role: "user", status: "active", createdAt: daysFromNow(-90), referredBy: "u-aarav", referralCode: "PRIYA20" },
    { id: "u-rohit", name: "Rohit Verma", mobile: "9000000001", email: "rohit@instox.demo", role: "moderator", status: "active", canPublishTips: false, createdAt: daysFromNow(-120), referralCode: "ROHIT01" },
    { id: "u-neha", name: "Neha Iyer", mobile: "9000000002", email: "neha@instox.demo", role: "admin", status: "active", canPublishTips: false, createdAt: daysFromNow(-120), referralCode: "NEHA02" },
    { id: "u-owner", name: "Owner", mobile: "9000000003", email: "owner@instox.demo", role: "superadmin", status: "active", createdAt: daysFromNow(-200), referralCode: "OWNER03" },
  ];

  const rel = getQuote("NSE:EQ:RELIANCE")!;
  const hdfc = getQuote("NSE:EQ:HDFCBANK")!;
  const infy = getQuote("NSE:EQ:INFY")!;
  const sbin = getQuote("NSE:EQ:SBIN")!;
  const tcs = getQuote("NSE:EQ:TCS")!;
  const titan = getQuote("NSE:EQ:TITAN")!;

  const tips: Tip[] = [
    {
      id: "tip-101",
      instrumentId: rel.instrumentId,
      authorId: "u-rohit",
      reviewerId: "u-neha",
      category: "Swing",
      side: "BUY",
      entryMin: Math.round(rel.ltp * 0.992 * 100) / 100,
      entryMax: Math.round(rel.ltp * 1.004 * 100) / 100,
      sl: Math.round(rel.ltp * 0.968 * 100) / 100,
      targets: [1.024, 1.048, 1.072].map((f) => Math.round(rel.ltp * f * 100) / 100),
      visibility: "free",
      status: "ACTIVE",
      rationale:
        "Price holds above the 20- and 50-day averages with RSI14 in the 55-70 band. Previous-session CPR upper value acts as support. Entry is valid only inside the stated zone; the stop sits below the CPR pivot.",
      version: 1,
      createdAt: daysFromNow(-3),
      publishedAt: daysFromNow(-3),
      expiresAt: daysFromNow(9),
      events: [
        { id: uid(), type: "PUBLISHED", at: daysFromNow(-3), note: "Published by reviewer" },
        { id: uid(), type: "ENTRY", at: daysFromNow(-2), price: rel.ltp, note: "Entry zone observed on closed candle" },
      ],
    },
    {
      id: "tip-102",
      instrumentId: tcs.instrumentId,
      authorId: "u-rohit",
      reviewerId: "u-neha",
      category: "Swing",
      side: "BUY",
      entryMin: Math.round(tcs.ltp * 0.99 * 100) / 100,
      entryMax: Math.round(tcs.ltp * 1.0 * 100) / 100,
      sl: Math.round(tcs.ltp * 0.965 * 100) / 100,
      targets: [1.02, 1.045, 1.065].map((f) => Math.round(tcs.ltp * f * 100) / 100),
      visibility: "premium",
      status: "TARGET_1",
      rationale:
        "IT basket shows relative strength. Trend filter and momentum filter align. Premium research with full indicator evidence and review record.",
      version: 1,
      createdAt: daysFromNow(-6),
      publishedAt: daysFromNow(-6),
      expiresAt: daysFromNow(7),
      events: [
        { id: uid(), type: "PUBLISHED", at: daysFromNow(-6) },
        { id: uid(), type: "ENTRY", at: daysFromNow(-5), price: tcs.ltp },
        { id: uid(), type: "T1", at: daysFromNow(-1), price: Math.round(tcs.ltp * 1.02 * 100) / 100 },
      ],
    },
    {
      id: "tip-103",
      instrumentId: sbin.instrumentId,
      authorId: "u-rohit",
      reviewerId: "u-neha",
      category: "Intraday",
      side: "SELL",
      entryMin: Math.round(sbin.ltp * 1.002 * 100) / 100,
      entryMax: Math.round(sbin.ltp * 1.01 * 100) / 100,
      sl: Math.round(sbin.ltp * 1.032 * 100) / 100,
      targets: [0.98, 0.964, 0.948].map((f) => Math.round(sbin.ltp * f * 100) / 100),
      visibility: "premium",
      status: "PUBLISHED_WAIT_ENTRY",
      rationale: "Short setup with lower highs and RSI14 below 45. Stop above the CPR upper value. Entry only on the stated zone.",
      version: 1,
      createdAt: daysFromNow(-1),
      publishedAt: daysFromNow(-1),
      expiresAt: daysFromNow(2),
      events: [{ id: uid(), type: "PUBLISHED", at: daysFromNow(-1) }],
    },
    {
      id: "tip-104",
      instrumentId: titan.instrumentId,
      authorId: "u-rohit",
      reviewerId: "u-neha",
      category: "Swing",
      side: "BUY",
      entryMin: Math.round(titan.ltp * 0.985 * 100) / 100,
      entryMax: Math.round(titan.ltp * 0.998 * 100) / 100,
      sl: Math.round(titan.ltp * 0.955 * 100) / 100,
      targets: [1.025, 1.05].map((f) => Math.round(titan.ltp * f * 100) / 100),
      visibility: "free",
      status: "STOPPED",
      rationale: "Closed at the protective stop. Publish record kept unchanged for performance history.",
      version: 1,
      createdAt: daysFromNow(-18),
      publishedAt: daysFromNow(-18),
      expiresAt: daysFromNow(-9),
      events: [
        { id: uid(), type: "PUBLISHED", at: daysFromNow(-18) },
        { id: uid(), type: "ENTRY", at: daysFromNow(-17), price: Math.round(titan.ltp * 0.99 * 100) / 100 },
        { id: uid(), type: "SL", at: daysFromNow(-12), price: Math.round(titan.ltp * 0.955 * 100) / 100 },
      ],
    },
    {
      id: "tip-105",
      instrumentId: infy.instrumentId,
      authorId: "u-rohit",
      category: "Swing",
      side: "BUY",
      entryMin: Math.round(infy.ltp * 0.99 * 100) / 100,
      entryMax: Math.round(infy.ltp * 1.005 * 100) / 100,
      sl: Math.round(infy.ltp * 0.962 * 100) / 100,
      targets: [1.03, 1.055, 1.08].map((f) => Math.round(infy.ltp * f * 100) / 100),
      visibility: "free",
      status: "IN_REVIEW",
      rationale: "Draft under review. Not visible to users until an independent reviewer publishes it.",
      version: 1,
      createdAt: daysFromNow(-1),
      expiresAt: daysFromNow(10),
      events: [{ id: uid(), type: "SUBMITTED", at: daysFromNow(-1), note: "Submitted for review" }],
    },
    {
      id: "tip-106",
      instrumentId: hdfc.instrumentId,
      authorId: "u-rohit",
      reviewerId: "u-neha",
      category: "Swing",
      side: "BUY",
      entryMin: Math.round(hdfc.ltp * 0.991 * 100) / 100,
      entryMax: Math.round(hdfc.ltp * 1.002 * 100) / 100,
      sl: Math.round(hdfc.ltp * 0.967 * 100) / 100,
      targets: [1.021, 1.043, 1.06].map((f) => Math.round(hdfc.ltp * f * 100) / 100),
      visibility: "premium",
      status: "TARGET_2",
      rationale: "Trend continuation above the 20/50 EMA stack with RSI14 inside the configured band.",
      version: 2,
      createdAt: daysFromNow(-14),
      publishedAt: daysFromNow(-14),
      expiresAt: daysFromNow(4),
      events: [
        { id: uid(), type: "PUBLISHED", at: daysFromNow(-14) },
        { id: uid(), type: "ENTRY", at: daysFromNow(-13), price: hdfc.ltp },
        { id: uid(), type: "T1", at: daysFromNow(-8), price: Math.round(hdfc.ltp * 1.021 * 100) / 100 },
        { id: uid(), type: "T2", at: daysFromNow(-3), price: Math.round(hdfc.ltp * 1.043 * 100) / 100 },
        { id: uid(), type: "CORRECTION", at: daysFromNow(-3), note: "Second target level corrected to match version 2 values; prior event kept." },
      ],
    },
  ];

  const catalog = buildFixtureCatalog();
  for (const tip of tips) {
    const inst = catalog.find((i) => i.id === tip.instrumentId);
    if (inst) tip.contract = contractSnapshot(inst);
    tip.trackingMode = tip.contract?.trackingMode ?? "manual";
    if (tip.publishedAt) tip.publisherId = tip.reviewerId ?? tip.authorId;
  }

  return {
    users,
    instruments: catalog,
    subscriptions: [
      { userId: "u-priya", planVersion: "premium-v1", startAt: daysFromNow(-20), endAt: daysFromNow(70), status: "active" },
    ],
    watchlists: [
      { id: "wl-1", userId: "u-aarav", name: "Core", items: ["NSE:EQ:RELIANCE", "NSE:EQ:HDFCBANK", "NSE:EQ:TCS"] },
      { id: "wl-2", userId: "u-priya", name: "Core", items: ["NSE:EQ:INFY", "NSE:EQ:SBIN"] },
    ],
    alerts: [
      { id: "al-1", userId: "u-aarav", instrumentId: "NSE:EQ:RELIANCE", condition: "above", price: 1300, enabled: true, createdAt: daysFromNow(-5) },
    ],
    paperTx: [
      { id: "pt-1", userId: "u-aarav", instrumentId: "NSE:EQ:RELIANCE", side: "BUY", qty: 10, price: 1250.4, fee: 12.5, at: daysFromNow(-20) },
      { id: "pt-2", userId: "u-aarav", instrumentId: "NSE:EQ:ITC", side: "BUY", qty: 40, price: 430.2, fee: 8.6, at: daysFromNow(-10) },
    ],
    tips,
    orders: [
      { id: "ord-seed-1", userId: "u-priya", planId: "premium", planVersion: "premium-v1", amountPaise: 79900, status: "paid", createdAt: daysFromNow(-20), paidAt: daysFromNow(-20) },
      { id: "ord-seed-2", userId: "u-aarav", planId: "premium", planVersion: "premium-v1", amountPaise: 79900, status: "created", createdAt: daysFromNow(-1) },
    ],
    threads: [],
    aiUsage: {},
    scans: [],
    audit: [
      { id: uid(), actorId: "u-neha", action: "tip.publish", resourceId: "tip-101", at: daysFromNow(-3), reason: "Research approved" },
      { id: uid(), actorId: "u-owner", action: "settings.update", resourceId: "feature_flags", at: daysFromNow(-10), reason: "Initial sandbox configuration" },
    ],
    plans: [
      {
        id: "premium",
        version: "premium-v1",
        name: "Premium",
        pricePaise: 79900,
        durationDays: 90,
        active: true,
        features: [
          "Premium research ideas with full evidence trail",
          "Options screener, Greeks and OI analysis",
          "Custom scans you can run on demand",
          "Higher AI tip-checker limit (25 per day)",
        ],
      },
    ],
    settings: {
      brand: "INSTOX",
      flags: {
        marketIngest: true,
        tipPublication: true,
        payments: true,
        ai: true,
        push: false,
        liveData: false,
      },
      marketDataMode: "fixture",
      aiMode: "deterministic",
      paymentMode: "sandbox",
      legalVersions: { risk: "v1.0", terms: "v1.0", privacy: "v1.0", refund: "v1.0" },
    },
    integrations: [],
    notificationReads: {},
    devices: [],
  };
}

export type Device = {
  id: string;
  userId: string;
  installId: string;
  platform: "android" | "ios" | "web" | "other";
  appVersion: string;
  pushToken?: string;
  createdAt: string;
  lastSeenAt: string;
};

type D1Stmt = {
  run(): Promise<unknown>;
  first(): Promise<Record<string, unknown> | null>;
  bind(...values: unknown[]): D1Stmt;
};
type D1Database = { prepare(sql: string): D1Stmt };

let d1Handle: D1Database | null | undefined;
let d1Ready = false;
let writeChain: Promise<unknown> = Promise.resolve();
let cache: Db | null = null;
let backend: "d1" | "fs" | "memory" | null = null;

async function getD1(): Promise<D1Database | null> {
  if (d1Handle !== undefined) return d1Handle;
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    const env = ctx?.env as Record<string, unknown> | undefined;
    d1Handle = (env?.DB as D1Database | undefined) ?? null;
  } catch {
    d1Handle = null;
  }
  return d1Handle;
}

async function resolveBackend(): Promise<"d1" | "fs" | "memory"> {
  if (backend) return backend;
  if (await getD1()) {
    backend = "d1";
    return backend;
  }
  try {
    await import("node:fs/promises");
    backend = "fs";
  } catch {
    backend = "memory";
  }
  return backend;
}

export async function readDb(): Promise<Db> {
  const b = await resolveBackend();
  if (b === "d1") {
    const d1 = (await getD1())!;
    if (!d1Ready) {
      await d1.prepare(`CREATE TABLE IF NOT EXISTS ${TABLE} (k TEXT PRIMARY KEY, v TEXT NOT NULL)`).run();
      d1Ready = true;
    }
    const row = await d1.prepare(`SELECT v FROM ${TABLE} WHERE k = ?`).bind("db").first();
    if (row && typeof row.v === "string") {
      const db = JSON.parse(row.v) as Db;
      const migrated = migrate(db);
      const expired = expireOverdueTips(db);
      if (migrated || expired) await persist(db);
      cache = db;
      return db;
    }
    const fresh = seed();
    await persist(fresh);
    cache = fresh;
    return fresh;
  }
  if (b === "fs") {
    try {
      const fs = await import("node:fs/promises");
      const raw = await fs.readFile(DB_PATH, "utf8");
      const db = JSON.parse(raw) as Db;
      const migrated = migrate(db);
      const expired = expireOverdueTips(db);
      if (migrated || expired) await persist(db);
      cache = db;
      return db;
    } catch {
      const fresh = seed();
      await persist(fresh);
      cache = fresh;
      return fresh;
    }
  }
  if (!cache) cache = seed();
  return cache;
}

function migrate(db: Db): boolean {
  let changed = false;
  for (const plan of db.plans ?? []) {
    plan.features = plan.features.map((f) => {
      if (/saved rules/i.test(f)) {
        changed = true;
        return "Custom scans you can run on demand";
      }
      return f;
    });
  }

  const resetMarker = db.audit.some((a) => a.action === "demo.free_reset");
  if (!resetMarker) {
    const before = db.subscriptions.length;
    db.subscriptions = db.subscriptions.filter((s) => !(s.userId === "u-aarav" && s.status === "active"));
    db.audit.push({
      id: uid(),
      actorId: "system",
      action: "demo.free_reset",
      resourceId: "u-aarav",
      at: new Date(0).toISOString(),
      reason: "Free demo account reset to the Free plan for plan-boundary testing.",
    });
    changed = true;
  }

  if (!Array.isArray(db.integrations)) {
    db.integrations = [];
    changed = true;
  }
  if (!Array.isArray(db.devices)) {
    db.devices = [];
    changed = true;
  }
  if (!db.notificationReads || typeof db.notificationReads !== "object") {
    db.notificationReads = {};
    changed = true;
  }

  if (!Array.isArray(db.instruments) || db.instruments.length === 0) {
    db.instruments = buildFixtureCatalog();
    changed = true;
  }

  if (!db.audit.some((a) => a.action === "migration.direct_publish")) {
    for (const tip of db.tips ?? []) {
      if (tip.status === "IN_REVIEW" || tip.status === "APPROVED") {
        tip.status = "DRAFT";
        tip.events.push({
          id: uid(),
          type: "EDITED",
          at: new Date(0).toISOString(),
          note: "Review queue retired. Returned to draft. Not published, and nobody was notified.",
        });
      }
      if (tip.publishedAt && !tip.publisherId) tip.publisherId = tip.reviewerId ?? tip.authorId;
    }
    db.audit.push({
      id: uid(),
      actorId: "system",
      action: "migration.direct_publish",
      resourceId: "research",
      at: new Date(0).toISOString(),
      reason: "Direct publishing enabled. Pending review items moved to draft. Historical reviewer and audit records kept.",
    });
    changed = true;
  }

  if (!db.audit.some((a) => a.action === "migration.staff_publish_default_off")) {
    for (const u of db.users) {
      if ((u.role === "admin" || u.role === "moderator") && u.canPublishTips === undefined) {
        u.canPublishTips = false;
        changed = true;
      }
    }
    db.audit.push({
      id: uid(),
      actorId: "system",
      action: "migration.staff_publish_default_off",
      resourceId: "roles",
      at: new Date(0).toISOString(),
      reason: "Staff research publication defaults to off until the Owner grants it.",
    });
    changed = true;
  }

  for (const tip of db.tips ?? []) {
    if (!tip.contract) {
      const inst = (db.instruments ?? []).find((i) => i.id === tip.instrumentId);
      if (inst) {
        tip.contract = contractSnapshot(inst);
        changed = true;
      }
    }
    if (!tip.trackingMode) {
      tip.trackingMode = tip.contract?.trackingMode ?? "manual";
      changed = true;
    }
  }

  for (const tip of db.tips ?? []) {
    const ordered = Array.from(new Set(tip.targets)).sort((a, b) => (tip.side === "BUY" ? a - b : b - a));
    if (ordered.some((t, i) => t !== tip.targets[i]) || ordered.length !== tip.targets.length) {
      tip.targets = ordered;
      changed = true;
    }
    for (const event of tip.events ?? []) {
      if (event.note === "Submitted for review" && event.type === "PUBLISHED") {
        event.type = "SUBMITTED";
        changed = true;
      }
    }
  }

  if (!Array.isArray(db.scans)) {
    db.scans = [];
    changed = true;
  }
  return changed;
}

async function persist(db: Db) {
  const b = await resolveBackend();
  if (b === "d1") {
    const d1 = (await getD1())!;
    await d1
      .prepare(`INSERT INTO ${TABLE} (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`)
      .bind("db", JSON.stringify(db))
      .run();
    return;
  }
  if (b === "fs") {
    try {
      const fs = await import("node:fs/promises");
      await fs.mkdir(`${process.cwd()}/data`, { recursive: true });
      const tmp = `${DB_PATH}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db, null, 2));
      await fs.rename(tmp, DB_PATH);
      return;
    } catch {
      backend = "memory";
    }
  }
}

export async function updateDb<T>(mutator: (db: Db) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = await readDb();
    const result = await mutator(db);
    await persist(db);
    cache = db;
    return result;
  };
  const next = writeChain.then(run, run);
  writeChain = next.catch(() => undefined);
  return next as Promise<T>;
}

export async function getUserById(id?: string | null): Promise<User | null> {
  if (!id) return null;
  const db = await readDb();
  return db.users.find((u) => u.id === id) ?? null;
}

export async function getUserByMobile(mobile: string): Promise<User | null> {
  const db = await readDb();
  return db.users.find((u) => u.mobile === mobile) ?? null;
}

export async function activeSubscription(userId: string): Promise<Subscription | null> {
  const db = await readDb();
  const sub = db.subscriptions.find((s) => s.userId === userId && s.status === "active");
  if (!sub) return null;
  if (new Date(sub.endAt).getTime() < Date.now()) return null;
  return sub;
}

export const ACTIONABLE_STATUSES: TipStatus[] = ["PUBLISHED_WAIT_ENTRY", "ACTIVE", "TARGET_1", "TARGET_2"];

export function expireOverdueTips(db: Db, now = Date.now()): boolean {
  let changed = false;
  for (const tip of db.tips ?? []) {
    if (!ACTIONABLE_STATUSES.includes(tip.status)) continue;
    const contractExpiry = tip.contract?.expiry ? new Date(tip.contract.expiry).getTime() : null;
    const ideaEnd = new Date(tip.expiresAt).getTime();
    const cutoffs = [ideaEnd, contractExpiry].filter((v): v is number => v != null && Number.isFinite(v));
    if (!cutoffs.length) continue;
    const at = Math.min(...cutoffs);
    if (at >= now) continue;
    const lastStatus = tip.status;
    tip.status = "EXPIRED";
    tip.events.push({
      id: uid(),
      type: "EXPIRED",
      at: new Date(at).toISOString(),
      note: `Closed at the stated expiry. Last recorded status: ${lastStatus}.`,
    });
    db.audit.push({ id: uid(), actorId: "system", action: "tip.expire", resourceId: tip.id, at: new Date(at).toISOString(), reason: "Expiry time passed" });
    changed = true;
  }
  return changed;
}

export const FREE_DEMO_USER_ID = "u-aarav";

export async function resetFreeDemoSubscription() {
  return updateDb((db) => {
    const before = db.subscriptions.length;
    db.subscriptions = db.subscriptions.filter((s) => !(s.userId === FREE_DEMO_USER_ID && s.status === "active"));
    const removed = before - db.subscriptions.length;
    if (removed > 0) {
      db.audit.push({
        id: uid(),
        actorId: "system",
        action: "demo.free_reset",
        resourceId: FREE_DEMO_USER_ID,
        at: new Date().toISOString(),
        reason: "Free demo sign-in reset the account to the Free plan.",
      });
    }
    return removed;
  });
}

export function entitlementFor(role: Role, hasSub: boolean, canPublishTips = false) {
  const staff = role === "admin" || role === "superadmin" || role === "moderator";
  const premium = hasSub || role === "admin" || role === "superadmin";
  return {
    plan: premium ? "Premium" : "Free",
    premium,
    staff,
    canPublish: role === "superadmin" || (staff && canPublishTips),
    canBilling: role === "admin" || role === "superadmin",
    canRoles: role === "superadmin",
    aiDailyLimit: premium ? 25 : 3,
    tipCheckerDailyLimit: premium ? 25 : 3,
  };
}

export type Entitlement = ReturnType<typeof entitlementFor>;

export async function portfolioValuation(userId: string) {
  const db = await readDb();
  const txs = db.paperTx.filter((t) => t.userId === userId);
  const positions = new Map<string, { qty: number; cost: number; invested: number }>();
  for (const t of txs) {
    const pos = positions.get(t.instrumentId) || { qty: 0, cost: 0, invested: 0 };
    if (t.side === "BUY") {
      pos.qty += t.qty;
      pos.cost += t.qty * t.price + t.fee;
      pos.invested += t.qty * t.price + t.fee;
    } else {
      pos.qty -= t.qty;
      pos.cost -= t.qty * t.price - t.fee;
      pos.invested -= t.qty * t.price - t.fee;
    }
    positions.set(t.instrumentId, pos);
  }
  const START = 500000;
  let holdingsValue = 0;
  let unrealised = 0;
  const holdings = Array.from(positions.entries())
    .filter(([, p]) => p.qty !== 0)
    .map(([id, p]) => {
      const q = getQuote(id);
      const value = (q?.ltp ?? 0) * p.qty;
      holdingsValue += value;
      const costBasis = p.invested;
      unrealised += value - costBasis;
      return { instrumentId: id, symbol: q?.symbol ?? id, qty: p.qty, avg: p.qty ? costBasis / p.qty : 0, value, pnl: value - costBasis, ltp: q?.ltp ?? 0 };
    });
  const spent = txs.filter((t) => t.side === "BUY").reduce((s, t) => s + t.qty * t.price + t.fee, 0);
  const received = txs.filter((t) => t.side === "SELL").reduce((s, t) => s + t.qty * t.price - t.fee, 0);
  const cash = START - spent + received;
  return { cash, holdingsValue, equity: cash + holdingsValue, invested: START, unrealised, holdings, txs };
}

export function publicTip(tip: Tip, premium: boolean, instruments: MarketInstrument[] = []) {
  const locked = tip.visibility === "premium" && !premium;
  const q = getQuote(tip.instrumentId);
  const contract = tip.contract;
  const inst = instruments.find((i) => i.id === tip.instrumentId);
  const live = inst ? contractQuote(inst) : null;
  return {
    id: tip.id,
    instrumentId: tip.instrumentId,
    symbol: contract?.displaySymbol ?? q?.symbol ?? tip.instrumentId,
    name: q?.name ?? "",
    contract: contract ?? null,
    trackingMode: tip.trackingMode ?? contract?.trackingMode ?? "manual",
    publisherId: tip.publisherId ?? null,
    category: tip.category,
    side: tip.side,
    status: tip.status,
    visibility: tip.visibility,
    publishedAt: tip.publishedAt,
    expiresAt: tip.expiresAt,
    locked,
    entryMin: locked ? null : tip.entryMin,
    entryMax: locked ? null : tip.entryMax,
    sl: locked ? null : tip.sl,
    targets: locked ? [] : tip.targets,
    rationale: locked ? null : tip.rationale,
    ltp: locked ? null : (live?.price ?? q?.ltp ?? null),
    priceSource: locked ? null : (live?.source ?? null),
  };
}

export function tipPerformance(tips: Tip[], days = 30) {
  const cutoff = Date.now() - days * 86400000;
  const eligible = tips.filter((t) => t.publishedAt && new Date(t.publishedAt).getTime() >= cutoff && ["ACTIVE", "TARGET_1", "TARGET_2", "TARGET_3", "STOPPED", "EXPIRED"].includes(t.status));
  const count = (s: string) => eligible.filter((t) => t.status === s).length;
  const manual = eligible.filter((t) => (t.trackingMode ?? "manual") === "manual");
  const auto = eligible.filter((t) => t.trackingMode === "auto");
  const closed = count("TARGET_3") + count("STOPPED");
  const autoClosed = auto.filter((t) => ["TARGET_3", "STOPPED"].includes(t.status)).length;
  const autoHit = auto.filter((t) => t.status === "TARGET_3").length;
  return {
    windowDays: days,
    total: eligible.length,
    hit: count("TARGET_3"),
    stopped: count("STOPPED"),
    expired: count("EXPIRED"),
    active: eligible.filter((t) => ["ACTIVE", "TARGET_1", "TARGET_2"].includes(t.status)).length,
    closed,
    manualTotal: manual.length,
    autoTotal: auto.length,
    autoClosed,
    winRate: autoClosed > 0 ? Math.round((autoHit / autoClosed) * 1000) / 10 : null,
    rows: eligible,
    note: "All published eligible calls are included. Unresolved calls are shown separately. A call with manual tracking is listed as recorded history and is excluded from the automatic win rate. Fixture data is never presented as live.",
  };
}

export function allQ() {
  return getAllQuotes();
}

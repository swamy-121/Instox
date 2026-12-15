import { Candle, cpr, ema, evaluateSignal, rsi, Signal } from "./indicators";

export type Instrument = {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  exchange: "NSE";
  segment: "EQ" | "INDEX";
  base: number;
  lot: number;
  tick: number;
};

const LIST: [string, string, string, number][] = [
  ["RELIANCE", "Reliance Industries", "Oil & Gas", 1284.6],
  ["HDFCBANK", "HDFC Bank", "Financials", 1712.4],
  ["ICICIBANK", "ICICI Bank", "Financials", 1288.9],
  ["INFY", "Infosys", "IT", 1548.2],
  ["TCS", "Tata Consultancy Services", "IT", 3412.5],
  ["BHARTIARTL", "Bharti Airtel", "Telecom", 1642.8],
  ["SBIN", "State Bank of India", "Financials", 812.35],
  ["LT", "Larsen & Toubro", "Capital Goods", 3562.1],
  ["ITC", "ITC", "FMCG", 438.7],
  ["HINDUNILVR", "Hindustan Unilever", "FMCG", 2402.6],
  ["AXISBANK", "Axis Bank", "Financials", 1128.4],
  ["KOTAKBANK", "Kotak Mahindra Bank", "Financials", 1784.3],
  ["BAJFINANCE", "Bajaj Finance", "Financials", 6982.4],
  ["MARUTI", "Maruti Suzuki", "Auto", 11842.5],
  ["M&M", "Mahindra & Mahindra", "Auto", 2874.9],
  ["TATAMOTORS", "Tata Motors", "Auto", 742.6],
  ["SUNPHARMA", "Sun Pharmaceutical", "Pharma", 1748.2],
  ["NTPC", "NTPC", "Power", 342.85],
  ["POWERGRID", "Power Grid Corp", "Power", 302.4],
  ["TITAN", "Titan Company", "Consumer", 3482.7],
  ["ULTRACEMCO", "UltraTech Cement", "Cement", 11248.3],
  ["ASIANPAINT", "Asian Paints", "Consumer", 2412.8],
  ["ADANIENT", "Adani Enterprises", "Conglomerate", 2684.5],
  ["ADANIPORTS", "Adani Ports", "Infrastructure", 1284.2],
  ["WIPRO", "Wipro", "IT", 248.6],
  ["HCLTECH", "HCL Technologies", "IT", 1584.2],
  ["TECHM", "Tech Mahindra", "IT", 1642.9],
  ["ONGC", "Oil & Natural Gas Corp", "Oil & Gas", 248.35],
  ["COALINDIA", "Coal India", "Mining", 398.4],
  ["TATASTEEL", "Tata Steel", "Metals", 142.85],
  ["JSWSTEEL", "JSW Steel", "Metals", 942.6],
  ["HINDALCO", "Hindalco Industries", "Metals", 642.3],
  ["GRASIM", "Grasim Industries", "Cement", 2542.8],
  ["CIPLA", "Cipla", "Pharma", 1482.4],
  ["DRREDDY", "Dr Reddy's Labs", "Pharma", 1284.6],
  ["NESTLEIND", "Nestle India", "FMCG", 2284.5],
  ["BAJAJFINSV", "Bajaj Finserv", "Financials", 1642.8],
  ["SHRIRAMFIN", "Shriram Finance", "Financials", 684.2],
  ["EICHERMOT", "Eicher Motors", "Auto", 4982.4],
  ["BEL", "Bharat Electronics", "Capital Goods", 298.4],
];

export const INSTRUMENTS: Instrument[] = LIST.map(([symbol, name, sector, base]) => ({
  id: `NSE:EQ:${symbol}`,
  symbol,
  name,
  sector,
  exchange: "NSE",
  segment: "EQ",
  base,
  lot: 1,
  tick: 0.05,
}));

export const INDICES: Instrument[] = [
  { id: "NSE:INDEX:NIFTY50", symbol: "NIFTY 50", name: "Nifty 50 Index", sector: "Index", exchange: "NSE", segment: "INDEX", base: 24862.4, lot: 75, tick: 0.05 },
  { id: "NSE:INDEX:BANKNIFTY", symbol: "BANKNIFTY", name: "Nifty Bank Index", sector: "Index", exchange: "NSE", segment: "INDEX", base: 53482.7, lot: 35, tick: 0.05 },
  { id: "NSE:INDEX:INDIAVIX", symbol: "INDIA VIX", name: "India Volatility Index", sector: "Index", exchange: "NSE", segment: "INDEX", base: 13.42, lot: 1, tick: 0.01 },
];

export const ALL_INSTRUMENTS = [...INDICES, ...INSTRUMENTS];

export const DATA_MODE = "FIXTURE" as const;

export function findInstrument(idOrSymbol: string): Instrument | undefined {
  const key = decodeURIComponent(idOrSymbol).toUpperCase();
  return (
    ALL_INSTRUMENTS.find((i) => i.id.toUpperCase() === key) ||
    ALL_INSTRUMENTS.find((i) => i.symbol.toUpperCase() === key) ||
    ALL_INSTRUMENTS.find((i) => i.id.split(":").pop() === key)
  );
}

const memo = new Map<string, Candle[]>();

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rand(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function istNow(): Date {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000);
}

export function istDateKey(): string {
  return istNow().toISOString().slice(0, 10);
}

export type MarketStatus = { open: boolean; label: string; session: string };

export function marketStatus(): MarketStatus {
  const now = istNow();
  const day = now.getUTCDay();
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const isWeekday = day >= 1 && day <= 5;
  const open = isWeekday && minutes >= 555 && minutes <= 930;
  return {
    open,
    label: open ? "Market open" : isWeekday && minutes < 555 ? "Pre-open" : "Market closed",
    session: "09:15 - 15:30 IST",
  };
}

function lastSessionDay(): string {
  const now = istNow();
  let d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (d.getUTCDay() === 0 || d.getUTCDay() === 6 || minutes < 555) {
    d = new Date(d.getTime() - 86400000);
  }
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() - 86400000);
  return d.toISOString().slice(0, 10);
}

export function getCandles(id: string): Candle[] {
  const instrument = findInstrument(id);
  if (!instrument) return [];
  const key = `${instrument.id}|${lastSessionDay()}`;
  const cached = memo.get(key);
  if (cached) return cached;

  const daySeed = hash(lastSessionDay());
  const r = rand(hash(instrument.symbol) ^ daySeed);
  const dayMove = (r() - 0.5) * (instrument.segment === "INDEX" ? 0.014 : 0.045);
  const target = instrument.base * (1 + dayMove * 0.6);

  const bars: Candle[] = [];
  let price = instrument.base * (0.82 + r() * 0.16);
  let drift = (r() - 0.45) * 0.0025;
  for (let i = 0; i < 170; i++) {
    drift = drift * 0.94 + (r() - 0.5) * 0.0016;
    const open = price;
    const shock = (r() - 0.5) * 0.022;
    const close = Math.max(1, open * (1 + drift + shock));
    const high = Math.max(open, close) * (1 + r() * 0.008);
    const low = Math.min(open, close) * (1 - r() * 0.008);
    price = close;
    bars.push({ t: "", o: round(open), h: round(high), l: round(low), c: round(close), v: 0 });
  }
  const scale = target / bars[bars.length - 1].c;
  bars.forEach((b, i) => {
    b.o = round(b.o * scale);
    b.c = round(b.c * scale);
    b.h = round(b.h * scale);
    b.l = round(b.l * scale);
    b.v = Math.round((300000 + r() * 4200000) / 100) * 100;
    if (i > 0) {
      b.h = Math.max(b.h, b.o, b.c);
      b.l = Math.min(b.l, b.o, b.c);
    }
  });

  const dates: string[] = [];
  let d = new Date(`${lastSessionDay()}T00:00:00Z`);
  while (dates.length < bars.length) {
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) dates.unshift(d.toISOString().slice(0, 10));
    d = new Date(d.getTime() - 86400000);
  }
  bars.forEach((b, i) => (b.t = `${dates[i]}T10:00:00+05:30`));

  memo.set(key, bars);
  return bars;
}

function round(n: number): number {
  if (n >= 1000) return Math.round(n * 10) / 10;
  return Math.round(n * 100) / 100;
}

export type Quote = {
  instrumentId: string;
  symbol: string;
  name: string;
  sector: string;
  ltp: number;
  prevClose: number;
  change: number;
  changePct: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  source: string;
  sourceTs: string;
  receivedAt: string;
  mode: typeof DATA_MODE;
};

export function getQuote(id: string): Quote | null {
  const inst = findInstrument(id);
  if (!inst) return null;
  const bars = getCandles(inst.id);
  if (bars.length < 2) return null;
  const last = bars[bars.length - 1];
  const prev = bars[bars.length - 2];
  const change = last.c - prev.c;
  return {
    instrumentId: inst.id,
    symbol: inst.symbol,
    name: inst.name,
    sector: inst.sector,
    ltp: last.c,
    prevClose: prev.c,
    change: round(change),
    changePct: Math.round((change / prev.c) * 10000) / 100,
    open: last.o,
    high: last.h,
    low: last.l,
    volume: last.v,
    source: "INSTOX fixture engine",
    sourceTs: last.t,
    receivedAt: new Date().toISOString(),
    mode: DATA_MODE,
  };
}

export function getAllQuotes(): Quote[] {
  return INSTRUMENTS.map((i) => getQuote(i.id)).filter((q): q is Quote => !!q);
}

export function getIndexQuotes(): Quote[] {
  return INDICES.map((i) => getQuote(i.id)).filter((q): q is Quote => !!q);
}

export function getOverview() {
  const quotes = getAllQuotes();
  const adv = quotes.filter((q) => q.changePct > 0).length;
  const dec = quotes.filter((q) => q.changePct < 0).length;
  const status = marketStatus();
  return {
    indices: getIndexQuotes(),
    breadth: { advances: adv, declines: dec, unchanged: quotes.length - adv - dec, total: quotes.length },
    status: status.label,
    session: status.session,
    asOf: new Date().toISOString(),
    mode: DATA_MODE,
  };
}

export function getMovers(kind: "gainers" | "losers" | "volume" = "gainers", limit = 12): Quote[] {
  const quotes = getAllQuotes();
  const sorted = [...quotes].sort((a, b) => {
    if (kind === "volume") return b.volume - a.volume || a.symbol.localeCompare(b.symbol);
    if (kind === "losers") return a.changePct - b.changePct || a.symbol.localeCompare(b.symbol);
    return b.changePct - a.changePct || a.symbol.localeCompare(b.symbol);
  });
  return sorted.slice(0, limit);
}

export function getSectors() {
  const quotes = getAllQuotes();
  const map = new Map<string, Quote[]>();
  for (const q of quotes) {
    const arr = map.get(q.sector) || [];
    arr.push(q);
    map.set(q.sector, arr);
  }
  return Array.from(map.entries())
    .map(([sector, list]) => {
      const avg = list.reduce((s, q) => s + q.changePct, 0) / list.length;
      return {
        sector,
        changePct: Math.round(avg * 100) / 100,
        advances: list.filter((q) => q.changePct > 0).length,
        declines: list.filter((q) => q.changePct < 0).length,
        count: list.length,
      };
    })
    .sort((a, b) => b.changePct - a.changePct);
}

export type SignalRow = {
  id: string;
  instrumentId: string;
  symbol: string;
  name: string;
  sector: string;
  direction: Signal["direction"];
  close: number;
  changePct: number;
  rsi14: number;
  ema20: number;
  ema50: number;
  cprLower: number;
  cprUpper: number;
  score: number;
  rules: Signal["rules"];
  asOf: string;
  strategyVersion: string;
  mode: typeof DATA_MODE;
};

export function getSignals(): SignalRow[] {
  const rows: SignalRow[] = [];
  for (const inst of INSTRUMENTS) {
    const bars = getCandles(inst.id);
    const sig = evaluateSignal(bars);
    if (!sig) continue;
    const q = getQuote(inst.id)!;
    rows.push({
      id: `${inst.symbol}-${lastSessionDay()}`,
      instrumentId: inst.id,
      symbol: inst.symbol,
      name: inst.name,
      sector: inst.sector,
      direction: sig.direction,
      close: sig.close,
      changePct: q.changePct,
      rsi14: Math.round(sig.rsi14 * 10) / 10,
      ema20: round(sig.ema20),
      ema50: round(sig.ema50),
      cprLower: round(sig.cpr.lower),
      cprUpper: round(sig.cpr.upper),
      score: sig.score,
      rules: sig.rules,
      asOf: bars[bars.length - 1].t,
      strategyVersion: "pulse-v1.0",
      mode: DATA_MODE,
    });
  }
  return rows.sort((a, b) => {
    const rank = (d: string) => (d === "BUY" ? 0 : d === "SELL" ? 1 : d === "SIDEWAYS" ? 2 : 3);
    return rank(a.direction) - rank(b.direction) || b.score - a.score;
  });
}

export function analyze(id: string) {
  const inst = findInstrument(id);
  if (!inst) return null;
  const bars = getCandles(inst.id);
  const close = bars.map((b) => b.c);
  const e20 = ema(close, 20);
  const e50 = ema(close, 50);
  const r14 = rsi(close, 14);
  const i = close.length - 1;
  const q = getQuote(inst.id)!;
  const levels = cpr(bars[i - 1]);
  const last20 = close.slice(-20);
  const returns = last20.slice(1).map((c, k) => (c - last20[k]) / last20[k]);
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const vol = Math.sqrt(returns.reduce((a, b) => a + (b - mean) ** 2, 0) / returns.length) * Math.sqrt(252) * 100;
  const high52 = Math.max(...bars.slice(-250).map((b) => b.h));
  const low52 = Math.min(...bars.slice(-250).map((b) => b.l));
  const trend = q.ltp > (e20[i] ?? q.ltp) && (e20[i] ?? 0) > (e50[i] ?? 0) ? "Uptrend" : q.ltp < (e20[i] ?? q.ltp) && (e20[i] ?? 0) < (e50[i] ?? 0) ? "Downtrend" : "Sideways";
  return {
    instrumentId: inst.id,
    symbol: inst.symbol,
    name: inst.name,
    asOf: bars[i].t,
    mode: DATA_MODE,
    quote: q,
    facts: {
      trend,
      rsi14: Math.round((r14[i] ?? 0) * 10) / 10,
      ema20: round(e20[i] ?? 0),
      ema50: round(e50[i] ?? 0),
      cprLower: round(levels.lower),
      cprUpper: round(levels.upper),
      pivot: round(levels.pivot),
      annualisedVolPct: Math.round(vol * 10) / 10,
      high52: round(high52),
      low52: round(low52),
      distanceFromHighPct: Math.round(((q.ltp - high52) / high52) * 1000) / 10,
    },
    signal: evaluateSignal(bars),
    methodology: "Pulse v1.0 baseline: EMA20/EMA50, Wilder RSI14, previous-session CPR. Closed daily bars only.",
  };
}

const OPTION_UNDERLYINGS = ["NSE:INDEX:NIFTY50", "NSE:INDEX:BANKNIFTY", "NSE:EQ:RELIANCE", "NSE:EQ:HDFCBANK", "NSE:EQ:ICICIBANK", "NSE:EQ:TCS", "NSE:EQ:SBIN", "NSE:EQ:INFY"];

export function optionUnderlyings() {
  return OPTION_UNDERLYINGS.map((id) => findInstrument(id)!).filter(Boolean);
}

function nextThursdays(count = 4): string[] {
  const out: string[] = [];
  const d = istNow();
  let cur = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  while (out.length < count) {
    cur = new Date(cur.getTime() + 86400000);
    if (cur.getUTCDay() === 4) out.push(cur.toISOString().slice(0, 10));
  }
  return out;
}

export function expiries(underlyingId: string): string[] {
  const inst = findInstrument(underlyingId);
  if (!inst) return [];
  return nextThursdays(4);
}

function erf(x: number): number {
  const s = Math.sign(x);
  x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return s * y;
}
function cdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

function bs(S: number, K: number, T: number, sigma: number, type: "CE" | "PE") {
  const r = 0.065;
  if (T <= 0 || sigma <= 0) {
    const intrinsic = type === "CE" ? Math.max(0, S - K) : Math.max(0, K - S);
    return { price: intrinsic, delta: type === "CE" ? (S > K ? 1 : 0) : S < K ? -1 : 0, gamma: 0, theta: 0, vega: 0 };
  }
  const d1 = (Math.log(S / K) + (r + (sigma * sigma) / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  const nd1 = cdf(d1);
  const price =
    type === "CE"
      ? S * nd1 - K * Math.exp(-r * T) * cdf(d2)
      : K * Math.exp(-r * T) * cdf(-d2) - S * cdf(-d1);
  const gamma = Math.exp(-0.5 * d1 * d1) / (S * sigma * Math.sqrt(2 * Math.PI * T));
  const vega = (S * Math.sqrt(T) * Math.exp(-0.5 * d1 * d1)) / Math.sqrt(2 * Math.PI) / 100;
  const theta = (-(S * Math.exp(-0.5 * d1 * d1) * sigma) / (2 * Math.sqrt(T)) / 365 - (r * K * Math.exp(-r * T) * (type === "CE" ? cdf(d2) : cdf(-d2))) / 365);
  return {
    price: Math.max(0.05, price),
    delta: type === "CE" ? nd1 : nd1 - 1,
    gamma,
    theta,
    vega,
  };
}

export type OptionContract = {
  contractId: string;
  underlyingId: string;
  expiry: string;
  strike: number;
  right: "CE" | "PE";
  lotSize: number;
  ltp: number;
  oi: number;
  volume: number;
  iv: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  model: string;
};

function stepFor(spot: number): number {
  if (spot > 40000) return 100;
  if (spot > 20000) return 50;
  if (spot > 1000) return 20;
  return 10;
}

export function optionChain(underlyingId: string, expiry?: string) {
  const inst = findInstrument(underlyingId);
  if (!inst) return null;
  const q = getQuote(inst.id);
  if (!q) return null;
  const list = expiries(inst.id);
  const exp = expiry && list.includes(expiry) ? expiry : list[0];
  const step = stepFor(q.ltp);
  const atm = Math.round(q.ltp / step) * step;
  const daysToExpiry = Math.max(1, Math.round((new Date(exp).getTime() - Date.now()) / 86400000));
  const T = daysToExpiry / 365;
  const seed = rand(hash(inst.symbol + exp));
  const strikes: OptionContract["strike"][] = [];
  for (let k = -8; k <= 8; k++) strikes.push(atm + k * step);
  const rows: OptionContract[] = [];
  for (const strike of strikes) {
    for (const right of ["CE", "PE"] as const) {
      const moneyness = Math.abs(strike - q.ltp) / q.ltp;
      const iv = Math.round((0.14 + moneyness * 1.4 + seed() * 0.06) * 1000) / 10;
      const g = bs(q.ltp, strike, T, iv / 100, right);
      const baseOi = Math.round((90000 + seed() * 120000) * (1 - Math.min(0.7, moneyness * 3)));
      rows.push({
        contractId: `${inst.symbol}|${exp}|${strike}|${right}`,
        underlyingId: inst.id,
        expiry: exp,
        strike,
        right,
        lotSize: inst.lot,
        ltp: Math.round((g.price + seed() * 0.6) * 100) / 100,
        oi: Math.max(1000, baseOi),
        volume: Math.max(500, Math.round(baseOi * (0.4 + seed()))),
        iv,
        delta: Math.round(g.delta * 1000) / 1000,
        gamma: Math.round(g.gamma * 100000) / 100000,
        theta: Math.round(g.theta * 100) / 100,
        vega: Math.round(g.vega * 100) / 100,
        model: "Black-Scholes, r=6.5%, model-derived fixture",
      });
    }
  }
  const callOi = rows.filter((r) => r.right === "CE").reduce((s, r) => s + r.oi, 0);
  const putOi = rows.filter((r) => r.right === "PE").reduce((s, r) => s + r.oi, 0);
  return {
    underlying: inst,
    quote: q,
    expiry: exp,
    expiries: list,
    atm,
    step,
    pcr: callOi > 0 ? Math.round((putOi / callOi) * 100) / 100 : null,
    callsOi: callOi,
    putsOi: putOi,
    asOf: new Date().toISOString(),
    mode: DATA_MODE,
    rows,
  };
}

export function oiAnalysis(underlyingId: string, expiry?: string) {
  const chain = optionChain(underlyingId, expiry);
  if (!chain) return null;
  const strikes = Array.from(new Set(chain.rows.map((r) => r.strike))).sort((a, b) => a - b);
  const seed = rand(hash(chain.underlying.symbol + "oi"));
  const points = strikes.map((strike) => {
    const ce = chain.rows.find((r) => r.strike === strike && r.right === "CE")!;
    const pe = chain.rows.find((r) => r.strike === strike && r.right === "PE")!;
    return {
      strike,
      callOi: ce.oi,
      putOi: pe.oi,
      callOiChange: Math.round((seed() - 0.5) * ce.oi * 0.18),
      putOiChange: Math.round((seed() - 0.5) * pe.oi * 0.18),
    };
  });
  let best = points[0];
  let bestPayout = Infinity;
  for (const p of points) {
    let payout = 0;
    for (const q of points) {
      payout += Math.max(0, p.strike - q.strike) * q.callOi;
      payout += Math.max(0, q.strike - p.strike) * q.putOi;
    }
    if (payout < bestPayout) {
      bestPayout = payout;
      best = p;
    }
  }
  const callOi = points.reduce((s, p) => s + p.callOi, 0);
  const putOi = points.reduce((s, p) => s + p.putOi, 0);
  return {
    underlying: chain.underlying,
    quote: chain.quote,
    expiry: chain.expiry,
    expiries: chain.expiries,
    points,
    pcr: callOi > 0 ? Math.round((putOi / callOi) * 100) / 100 : null,
    maxPain: best.strike,
    asOf: chain.asOf,
    mode: DATA_MODE,
    note: "Max pain is theoretical, not a forecast. OI change uses the same expiry baseline.",
  };
}

export function optionScan(params: { underlyingId?: string; right?: "CE" | "PE"; minDelta?: number; maxDelta?: number; maxGamma?: number; minIv?: number; minPremium?: number }) {
  const underlyings = params.underlyingId ? [params.underlyingId] : OPTION_UNDERLYINGS;
  const out: OptionContract[] = [];
  for (const u of underlyings) {
    const chain = optionChain(u);
    if (!chain) continue;
    for (const r of chain.rows) {
      if (params.right && r.right !== params.right) continue;
      const absDelta = Math.abs(r.delta);
      const minDelta = params.minDelta ?? 0.15;
      const maxDelta = params.maxDelta ?? 0.3;
      const maxGamma = params.maxGamma ?? 0.05;
      const minIv = params.minIv ?? 20;
      const minPremium = params.minPremium ?? 50;
      if (absDelta < minDelta || absDelta > maxDelta) continue;
      if (r.gamma >= maxGamma) continue;
      if (r.iv < minIv) continue;
      if (r.ltp < minPremium) continue;
      if (r.right === "PE" && r.delta > 0) continue;
      out.push(r);
    }
  }
  return out.sort((a, b) => b.oi - a.oi);
}

export function relatedNews(symbol: string) {
  const news = [
    { title: `${symbol} in focus as index futures point to a firm start`, source: "Fixture wire", min: 18 },
    { title: `Analysts review sector outlook after latest inflation print`, source: "Fixture wire", min: 64 },
    { title: `Block deal reported in ${symbol}, exchange data shows`, source: "Fixture wire", min: 122 },
  ];
  return news;
}

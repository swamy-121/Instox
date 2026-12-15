export type Bar = {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

export type Candle = { t: string; o: number; h: number; l: number; c: number; v: number };

/** EMA with SMA seed, alpha = 2/(n+1). Index-aligned, null during warmup. */
export function ema(values: number[], n: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < n) return out;
  let seed = 0;
  for (let i = 0; i < n; i++) seed += values[i];
  const first = seed / n;
  out[n - 1] = first;
  const alpha = 2 / (n + 1);
  let prev = first;
  for (let i = n; i < values.length; i++) {
    prev = values[i] * alpha + prev * (1 - alpha);
    out[i] = prev;
  }
  return out;
}

/** RSI14 Wilder: seed average gain/loss over 14 changes, then smoothing. */
export function rsi(values: number[], n = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < n + 1) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / n;
  let avgLoss = loss / n;
  out[n] = calc(avgGain, avgLoss);
  for (let i = n + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    const g = d > 0 ? d : 0;
    const l = d < 0 ? -d : 0;
    avgGain = (avgGain * (n - 1) + g) / n;
    avgLoss = (avgLoss * (n - 1) + l) / n;
    out[i] = calc(avgGain, avgLoss);
  }
  return out;
}

function calc(gain: number, loss: number): number {
  if (loss === 0 && gain === 0) return 50;
  if (loss === 0) return 100;
  const rs = gain / loss;
  return 100 - 100 / (1 + rs);
}

export type Cpr = { pivot: number; bc: number; tc: number; lower: number; upper: number };

/** CPR from the previous completed session H, L, C. */
export function cpr(prev: { h: number; l: number; c: number }): Cpr {
  const pivot = (prev.h + prev.l + prev.c) / 3;
  const bc = (prev.h + prev.l) / 2;
  const tc = 2 * pivot - bc;
  return {
    pivot,
    bc,
    tc,
    lower: Math.min(bc, tc),
    upper: Math.max(bc, tc),
  };
}

export type SignalDirection = "BUY" | "SELL" | "SIDEWAYS" | "NO_SIGNAL";

export type RuleResult = {
  label: string;
  passed: boolean;
  detail: string;
};

export type Signal = {
  direction: SignalDirection;
  close: number;
  ema20: number;
  ema50: number;
  rsi14: number;
  cpr: Cpr;
  score: number;
  rules: RuleResult[];
};

/**
 * Deterministic Pulse v1 baseline, exactly as specified in chapter 06:
 * BUY: close > EMA20 > EMA50, RSI14 in [55,70], close > CPR upper.
 * SELL: close < EMA20 < EMA50, RSI14 in [30,45], close < CPR lower.
 * SIDEWAYS: RSI in [45,55] and close inside CPR.
 * Needs 60 valid closed bars after a 100-bar warmup.
 */
export function evaluateSignal(bars: Candle[]): Signal | null {
  if (bars.length < 60) return null;
  const closes = bars.map((b) => b.c);
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const r14 = rsi(closes, 14);
  const i = closes.length - 1;
  const e20v = e20[i];
  const e50v = e50[i];
  const rv = r14[i];
  if (e20v == null || e50v == null || rv == null) return null;
  const prevBar = bars[bars.length - 2];
  const levels = cpr(prevBar);
  const close = closes[i];
  const price = close;

  const buyRules: RuleResult[] = [
    { label: "Close above EMA20", passed: price > e20v, detail: `${fmt(price)} vs EMA20 ${fmt(e20v)}` },
    { label: "EMA20 above EMA50", passed: e20v > e50v, detail: `EMA20 ${fmt(e20v)} vs EMA50 ${fmt(e50v)}` },
    { label: "RSI14 between 55 and 70", passed: rv >= 55 && rv <= 70, detail: `RSI14 ${rv.toFixed(1)}` },
    { label: "Close above CPR upper", passed: price > levels.upper, detail: `${fmt(price)} vs ${fmt(levels.upper)}` },
  ];
  const sellRules: RuleResult[] = [
    { label: "Close below EMA20", passed: price < e20v, detail: `${fmt(price)} vs EMA20 ${fmt(e20v)}` },
    { label: "EMA20 below EMA50", passed: e20v < e50v, detail: `EMA20 ${fmt(e20v)} vs EMA50 ${fmt(e50v)}` },
    { label: "RSI14 between 30 and 45", passed: rv >= 30 && rv <= 45, detail: `RSI14 ${rv.toFixed(1)}` },
    { label: "Close below CPR lower", passed: price < levels.lower, detail: `${fmt(price)} vs ${fmt(levels.lower)}` },
  ];
  const insideCpr = price >= levels.lower && price <= levels.upper;
  const sideRules: RuleResult[] = [
    { label: "RSI14 between 45 and 55", passed: rv >= 45 && rv <= 55, detail: `RSI14 ${rv.toFixed(1)}` },
    { label: "Close inside CPR", passed: insideCpr, detail: `CPR ${fmt(levels.lower)} - ${fmt(levels.upper)}` },
  ];

  let direction: SignalDirection = "NO_SIGNAL";
  let rules = buyRules;
  if (buyRules.every((r) => r.passed)) direction = "BUY";
  else if (sellRules.every((r) => r.passed)) {
    direction = "SELL";
    rules = sellRules;
  } else if (sideRules.every((r) => r.passed)) {
    direction = "SIDEWAYS";
    rules = sideRules;
  }

  const score =
    direction === "NO_SIGNAL"
      ? rv > 50
        ? 40 + (rv - 50)
        : 40 + (50 - rv)
      : rules.filter((r) => r.passed).length * 20 + Math.min(10, Math.abs(rv - 50) / 2);

  return {
    direction,
    close,
    ema20: e20v,
    ema50: e50v,
    rsi14: rv,
    cpr: levels,
    score: Math.round(Math.min(99, score)),
    rules,
  };
}

function fmt(n: number): string {
  return n.toFixed(2);
}

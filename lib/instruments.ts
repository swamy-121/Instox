import { expiries, getQuote, INDICES, INSTRUMENTS, optionChain, optionUnderlyings } from "./market";

export type InstrumentMarket = "equity" | "index" | "commodity" | "currency" | "forex" | "crypto";
export type InstrumentType = "equity" | "index" | "future" | "option" | "pair";

export type MarketInstrument = {
  id: string;
  symbol: string;
  name: string;
  market: InstrumentMarket;
  venue: string;
  instrumentType: InstrumentType;
  underlyingId?: string;
  underlyingSymbol?: string;
  baseAsset?: string;
  quoteAsset?: string;
  expiry?: string;
  strike?: number;
  right?: "CE" | "PE";
  currency: string;
  tickSize: number;
  lotSize: number;
  quoteUnit: string;
  referencePrice?: number;
  priceSource?: string;
  active: boolean;
  providerId?: string;
  label?: string;
  createdAt: string;
};

export const MARKET_LABEL: Record<InstrumentMarket, string> = {
  equity: "Indian equity",
  index: "Index",
  commodity: "Commodity",
  currency: "Currency derivative",
  forex: "Forex pair",
  crypto: "Crypto pair",
};

export const TYPE_LABEL: Record<InstrumentType, string> = {
  equity: "Equity",
  index: "Index",
  future: "Future",
  option: "Option",
  pair: "Pair",
};

const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

function futureExpiry(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  while (d.getUTCDay() !== 4) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function contractRows(underlyingId: string, expiry: string) {
  const chain = optionChain(underlyingId, expiry);
  if (!chain) return [];
  return chain.rows.filter((r) => Math.abs(r.strike - chain.atm) <= chain.step * 4);
}

export function buildFixtureCatalog(): MarketInstrument[] {
  const createdAt = new Date().toISOString();
  const out: MarketInstrument[] = [];

  for (const i of INSTRUMENTS) {
    out.push({
      id: i.id,
      symbol: i.symbol,
      name: i.name,
      market: "equity",
      venue: "NSE",
      instrumentType: "equity",
      currency: "INR",
      tickSize: i.tick,
      lotSize: i.lot,
      quoteUnit: "₹ per share",
      active: true,
      priceSource: "fixture equity quote",
      createdAt,
    });
  }

  for (const i of INDICES) {
    out.push({
      id: i.id,
      symbol: i.symbol,
      name: i.name,
      market: "index",
      venue: "NSE",
      instrumentType: "index",
      currency: "INR",
      tickSize: i.tick,
      lotSize: i.lot,
      quoteUnit: "index points",
      active: true,
      priceSource: "fixture index quote",
      createdAt,
    });
  }

  for (const u of optionUnderlyings()) {
    const list = expiries(u.id).slice(0, 2);
    const code = u.symbol.replace(/[^A-Z0-9]/g, "");
    for (const exp of list) {
      out.push({
        id: `NSE:FUT:${code}:${exp}`,
        symbol: `${u.symbol} FUT`,
        name: `${u.name} futures ${exp}`,
        market: "index",
        venue: "NSE",
        instrumentType: "future",
        underlyingId: u.id,
        underlyingSymbol: u.symbol,
        expiry: exp,
        currency: "INR",
        tickSize: u.tick,
        lotSize: u.lot,
        quoteUnit: "₹ per unit of the index",
        active: true,
        priceSource: "fixture reference (underlying spot)",
        label: "Staging fixture contract",
        createdAt,
      });
      for (const row of contractRows(u.id, exp)) {
        out.push({
          id: `NSE:OPT:${code}:${exp}:${row.strike}:${row.right}`,
          symbol: `${u.symbol} ${row.strike} ${row.right}`,
          name: `${u.name} ${row.strike} ${row.right} ${exp}`,
          market: "index",
          venue: "NSE",
          instrumentType: "option",
          underlyingId: u.id,
          underlyingSymbol: u.symbol,
          expiry: exp,
          strike: row.strike,
          right: row.right,
          currency: "INR",
          tickSize: 0.05,
          lotSize: row.lotSize,
          quoteUnit: "₹ per unit of the option premium",
          active: true,
          providerId: row.contractId,
          priceSource: "fixture option-chain premium",
          label: "Staging fixture contract",
          createdAt,
        });
      }
    }
  }

  const others: MarketInstrument[] = [
    {
      id: `MCX:FUT:CRUDEOIL:${futureExpiry(9)}`,
      symbol: "CRUDEOIL FUT",
      name: "Crude Oil futures (fixture)",
      market: "commodity",
      venue: "MCX",
      instrumentType: "future",
      underlyingSymbol: "CRUDEOIL",
      expiry: futureExpiry(9),
      currency: "INR",
      tickSize: 1,
      lotSize: 100,
      quoteUnit: "₹ per barrel",
      referencePrice: 5920,
      active: true,
      priceSource: "fixture reference, no feed",
      label: "Staging fixture example",
      createdAt,
    },
    {
      id: `NSE-CD:FUT:USDINR:${futureExpiry(7)}`,
      symbol: "USDINR FUT",
      name: "USD/INR currency futures (fixture)",
      market: "currency",
      venue: "NSE-CD",
      instrumentType: "future",
      underlyingSymbol: "USDINR",
      expiry: futureExpiry(7),
      currency: "INR",
      tickSize: 0.0025,
      lotSize: 1000,
      quoteUnit: "₹ per 1 USD",
      referencePrice: 84.62,
      active: true,
      priceSource: "fixture reference, no feed",
      label: "Staging fixture example",
      createdAt,
    },
    {
      id: "FX:PAIR:EURUSD",
      symbol: "EUR/USD",
      name: "Euro / US Dollar (fixture)",
      market: "forex",
      venue: "FX",
      instrumentType: "pair",
      baseAsset: "EUR",
      quoteAsset: "USD",
      currency: "USD",
      tickSize: 0.0001,
      lotSize: 1000,
      quoteUnit: "USD per 1 EUR",
      referencePrice: 1.0872,
      active: true,
      priceSource: "fixture reference, no feed",
      label: "Staging fixture example",
      createdAt,
    },
    {
      id: "CRYPTO:PAIR:BTCUSDT",
      symbol: "BTC/USDT",
      name: "Bitcoin / Tether (fixture)",
      market: "crypto",
      venue: "CRYPTO",
      instrumentType: "pair",
      baseAsset: "BTC",
      quoteAsset: "USDT",
      currency: "USDT",
      tickSize: 0.5,
      lotSize: 1,
      quoteUnit: "USDT per 1 BTC",
      referencePrice: 62450,
      active: true,
      priceSource: "fixture reference, no feed",
      label: "Staging fixture example",
      createdAt,
    },
  ];
  out.push(...others);
  return out;
}

export function contractQuote(inst: MarketInstrument): { price: number | null; source: string } {
  if (inst.instrumentType === "option") {
    if (inst.underlyingId && inst.expiry && inst.providerId) {
      const chain = optionChain(inst.underlyingId, inst.expiry);
      const row = chain?.rows.find((r) => r.contractId === inst.providerId);
      if (row) return { price: row.ltp, source: "fixture option-chain premium" };
    }
    return { price: null, source: "no premium available" };
  }
  if (inst.instrumentType === "future" && inst.underlyingId) {
    const q = getQuote(inst.underlyingId);
    if (q) return { price: q.ltp, source: "fixture reference (underlying spot)" };
    return { price: null, source: "no price available" };
  }
  const q = getQuote(inst.id);
  if (q) return { price: q.ltp, source: inst.priceSource ?? "fixture quote" };
  if (inst.referencePrice != null) return { price: inst.referencePrice, source: inst.priceSource ?? "fixture reference" };
  return { price: null, source: "no price available" };
}

export function contractLabel(inst: MarketInstrument): string {
  if (inst.instrumentType === "option") return `${inst.underlyingSymbol ?? inst.symbol} ${inst.strike} ${inst.right}`;
  if (inst.instrumentType === "future") return `${inst.underlyingSymbol ?? inst.symbol} FUT`;
  if (inst.instrumentType === "pair") return inst.symbol;
  return inst.symbol;
}

export function contractDetail(inst: MarketInstrument): string {
  const parts = [inst.venue, TYPE_LABEL[inst.instrumentType]];
  if (inst.expiry) parts.push(`${inst.expiry} expiry`);
  if (inst.instrumentType === "option") parts.push(`strike ${inst.strike} ${inst.right}`);
  return parts.join(" · ");
}

export type TipContract = {
  instrumentId: string;
  displaySymbol: string;
  venue: string;
  market: InstrumentMarket;
  instrumentType: InstrumentType;
  underlyingSymbol?: string;
  baseAsset?: string;
  quoteAsset?: string;
  expiry?: string;
  strike?: number;
  right?: "CE" | "PE";
  lotSize: number;
  currency: string;
  quoteUnit: string;
  priceBasis: "contract" | "underlying";
  trackingMode: "auto" | "manual";
  providerId?: string;
};

export function contractSnapshot(inst: MarketInstrument): TipContract {
  return {
    instrumentId: inst.id,
    displaySymbol: contractLabel(inst),
    venue: inst.venue,
    market: inst.market,
    instrumentType: inst.instrumentType,
    underlyingSymbol: inst.underlyingSymbol,
    baseAsset: inst.baseAsset,
    quoteAsset: inst.quoteAsset,
    expiry: inst.expiry,
    strike: inst.strike,
    right: inst.right,
    lotSize: inst.lotSize,
    currency: inst.currency,
    quoteUnit: inst.quoteUnit,
    priceBasis: "contract",
    trackingMode: inst.providerId && inst.priceSource?.includes("option-chain") ? "auto" : "manual",
    providerId: inst.providerId,
  };
}

export function isExpiredContract(inst: MarketInstrument, at = new Date()): boolean {
  if (!inst.expiry) return false;
  return inst.expiry < at.toISOString().slice(0, 10);
}

export function catalogQuote(instruments: MarketInstrument[], id: string) {
  const inst = instruments.find((i) => i.id === id);
  if (!inst) return null;
  return { inst, ...contractQuote(inst) };
}

export function toPickerRows(list: MarketInstrument[]) {
  return list.map((i) => {
    const q = contractQuote(i);
    return {
      id: i.id,
      symbol: i.symbol,
      name: i.name,
      market: i.market,
      venue: i.venue,
      instrumentType: i.instrumentType,
      underlyingSymbol: i.underlyingSymbol,
      baseAsset: i.baseAsset,
      quoteAsset: i.quoteAsset,
      expiry: i.expiry,
      strike: i.strike,
      right: i.right,
      lotSize: i.lotSize,
      tickSize: i.tickSize,
      currency: i.currency,
      quoteUnit: i.quoteUnit,
      price: q.price,
      priceSource: q.source,
      active: i.active,
      providerId: i.providerId,
      label: i.label,
    };
  });
}

export const STAGING_EXAMPLES = ["commodity", "currency", "forex", "crypto"] as const;
export { day };

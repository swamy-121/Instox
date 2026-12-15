import { getQuote } from "./market";

export type MarketInstrument = {
  id: string;
  symbol: string;
  name: string;
  ltp: number;
  change: number;
  changePct: number;
  volume: number;
  sector: string;
  exchange: string;
  contract?: TipContract;
};

export type TipContract = {
  instrumentId: string;
  displaySymbol: string;
  underlying: string;
  expiry?: string;
  strike?: number;
  optionType?: "CE" | "PE";
  lotSize?: number;
  tickSize?: number;
  trackingMode?: "auto" | "manual";
  expiry?: string;
};

export function buildFixtureCatalog(): MarketInstrument[] {
  const base = [
    { id: "NSE:EQ:RELIANCE", symbol: "RELIANCE", name: "Reliance Industries", sector: "Energy", exchange: "NSE" },
    { id: "NSE:EQ:HDFCBANK", symbol: "HDFCBANK", name: "HDFC Bank", sector: "Banking", exchange: "NSE" },
    { id: "NSE:EQ:INFY", symbol: "INFY", name: "Infosys", sector: "IT", exchange: "NSE" },
    { id: "NSE:EQ:SBIN", symbol: "SBIN", name: "State Bank of India", sector: "Banking", exchange: "NSE" },
    { id: "NSE:EQ:TCS", symbol: "TCS", name: "Tata Consultancy Services", sector: "IT", exchange: "NSE" },
    { id: "NSE:EQ:TITAN", symbol: "TITAN", name: "Titan Company", sector: "Consumer", exchange: "NSE" },
    { id: "NSE:EQ:ITC", symbol: "ITC", name: "ITC", sector: "FMCG", exchange: "NSE" },
  ];
  return base.map((b) => {
    const q = getQuote(b.id);
    return {
      id: b.id,
      symbol: b.symbol,
      name: b.name,
      sector: b.sector,
      exchange: b.exchange,
      ltp: q?.ltp ?? 0,
      change: q?.change ?? 0,
      changePct: q?.changePct ?? 0,
      volume: q?.volume ?? 0,
    };
  });
}

export function contractSnapshot(inst: MarketInstrument): TipContract {
  return {
    instrumentId: inst.id,
    displaySymbol: inst.symbol,
    underlying: inst.symbol,
    trackingMode: "manual",
  };
}

export function contractQuote(inst: MarketInstrument): { price: number; source: string } | null {
  return { price: inst.ltp, source: "fixture" };
}

export function isExpiredContract(c?: TipContract): boolean {
  if (!c?.expiry) return false;
  return new Date(c.expiry).getTime() < Date.now();
}

import { optionChain, optionUnderlyings } from "./market";

export function getInstrumentOptions(underlyingId?: string, expiry?: string) {
  const list = optionUnderlyings();
  const chosen = underlyingId && list.some((u) => u.id === underlyingId) ? underlyingId : list[0].id;
  const chain = optionChain(chosen, expiry);
  if (!chain) throw new Error("Option chain unavailable");
  return { underlyings: list, chain };
}

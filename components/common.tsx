import { Candle } from "@/lib/indicators";
import { getCandles, getQuote } from "@/lib/market";
import { Sparkline } from "./charts";

export function QuoteChip({ id, width = 90 }: { id: string; width?: number }) {
  const q = getQuote(id);
  if (!q) return <span className="faint">—</span>;
  const positive = q.changePct >= 0;
  return (
    <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}>
      <Sparkline points={getCandles(id).slice(-24).map((b) => b.c)} width={width} height={22} positive={positive} />
      <span className={`pill-chg ${positive ? "gain" : "loss"}`}>
        {positive ? "+" : ""}
        {q.changePct.toFixed(2)}%
      </span>
    </div>
  );
}

export function ModeBadge({ mode = "FIXTURE" }: { mode?: string }) {
  return (
    <span className="badge badge-outline" title="All values are synthetic fixture data. No live market feed is connected.">
      <span className="dot" style={{ background: "#8a97a8" }} />
      {mode} DATA
    </span>
  );
}

export function HeaderStat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "gain" | "loss" | "plain";
}) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${tone === "gain" ? "gain" : tone === "loss" ? "loss" : ""}`}>{value}</div>
      {sub ? <div className="stat-sub muted">{sub}</div> : null}
    </div>
  );
}

export function TimeframeTabs({ current, base }: { current: string; base: string }) {
  const opts = [
    { k: "1M", label: "1M" },
    { k: "3M", label: "3M" },
    { k: "6M", label: "6M" },
    { k: "1Y", label: "1Y" },
  ];
  return (
    <div className="chips">
      {opts.map((o) => (
        <a key={o.k} className={`chip ${current === o.k ? "active" : ""}`} href={`${base}?tf=${o.k}`}>
          {o.label}
        </a>
      ))}
    </div>
  );
}

export function sliceBars(bars: Candle[], tf: string): Candle[] {
  const n = tf === "1M" ? 22 : tf === "3M" ? 64 : tf === "6M" ? 126 : 250;
  return bars.slice(-n);
}

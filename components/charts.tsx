import { Candle } from "@/lib/indicators";

export function Sparkline({
  points,
  width = 120,
  height = 34,
  positive = true,
}: {
  points: number[];
  width?: number;
  height?: number;
  positive?: boolean;
}) {
  if (!points.length) return <svg width={width} height={height} aria-hidden="true" />;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const step = width / Math.max(1, points.length - 1);
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(2)},${(height - 3 - ((p - min) / span) * (height - 6)).toFixed(2)}`)
    .join(" ");
  const color = positive ? "#087d43" : "#b42318";
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="chart-svg">
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function CandleChart({
  bars,
  height = 300,
  showVolume = true,
  title,
}: {
  bars: Candle[];
  height?: number;
  showVolume?: boolean;
  title?: string;
}) {
  const data = bars.slice(-260);
  if (!data.length) {
    return <div className="empty"><p>No closed candles are available for this instrument.</p></div>;
  }
  const W = 720;
  const H = height;
  const labelBand = 26;
  const volH = showVolume ? 40 : 0;
  const volBottom = H - labelBand;
  const priceH = volBottom - volH - 8;
  const padL = 4;
  const padR = 58;
  const hi = Math.max(...data.map((b) => b.h));
  const lo = Math.min(...data.map((b) => b.l));
  const span = hi - lo || 1;
  const innerW = W - padL - padR;
  const slot = innerW / data.length;
  const y = (p: number) => 8 + priceH - ((p - lo) / span) * priceH;
  const maxVol = Math.max(...data.map((b) => b.v)) || 1;
  const gridLines = [0, 0.25, 0.5, 0.75, 1];
  const last = data[data.length - 1];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="chart-svg"
      role="img"
      aria-label={title ? `Price chart for ${title}, last ${data.length} daily candles` : "Price chart"}
    >
      {gridLines.map((g) => {
        const price = hi - g * span;
        const yy = y(price);
        return (
          <g key={g}>
            <line x1={0} x2={W - padR + 4} y1={yy} y2={yy} stroke="#eef2f5" strokeWidth="1" />
            <text className="chart-axis" x={W - 4} y={yy + 3.5} textAnchor="end" fill="#8a97a8" fontFamily="inherit">
              {price >= 1000 ? price.toFixed(0) : price.toFixed(2)}
            </text>
          </g>
        );
      })}
      {data.map((b, i) => {
        const cx = padL + i * slot + slot / 2;
        const up = b.c >= b.o;
        const color = up ? "#087d43" : "#b42318";
        const bodyTop = y(Math.max(b.o, b.c));
        const bodyBottom = y(Math.min(b.o, b.c));
        const h = Math.max(1, bodyBottom - bodyTop);
        const bw = Math.max(2, slot * 0.58);
        return (
          <g key={i}>
            <line x1={cx} x2={cx} y1={y(b.h)} y2={y(b.l)} stroke={color} strokeWidth="1" opacity="0.85" />
            <rect x={cx - bw / 2} y={bodyTop} width={bw} height={h} fill={color} opacity="0.9" rx="0.5" />
            {showVolume && (
              <rect
                x={cx - bw / 2}
                y={volBottom - (b.v / maxVol) * (volH - 4)}
                width={bw}
                height={(b.v / maxVol) * (volH - 4)}
                fill={color}
                opacity="0.22"
              />
            )}
          </g>
        );
      })}
      <line
        x1={0}
        x2={W - padR + 4}
        y1={y(last.c)}
        y2={y(last.c)}
        stroke="#087d43"
        strokeWidth="1"
        strokeDasharray="4 3"
        opacity="0.55"
      />
      {showVolume && (
        <line x1={0} x2={W - padR + 4} y1={volBottom} y2={volBottom} stroke="#eef2f5" strokeWidth="1" />
      )}
      <text className="chart-axis" x={padL + 2} y={H - 3} fill="#8a97a8">
        {data[0].t.slice(0, 10)}
      </text>
      <text className="chart-axis" x={W - padR - 54} y={H - 3} fill="#8a97a8">
        {last.t.slice(0, 10)}
      </text>
    </svg>
  );
}

export function OiBars({
  points,
}: {
  points: { strike: number; callOi: number; putOi: number }[];
}) {
  const W = 720;
  const H = 230;
  const pad = 30;
  const max = Math.max(...points.flatMap((p) => [p.callOi, p.putOi])) || 1;
  const slot = (W - pad * 2) / points.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label="Call and put open interest by strike">
      {points.map((p, i) => {
        const x = pad + i * slot;
        const ch = (p.callOi / max) * (H - 50);
        const ph = (p.putOi / max) * (H - 50);
        return (
          <g key={p.strike}>
            <rect x={x + 2} y={H - 26 - ch} width={slot / 2 - 3} height={ch} fill="#087d43" opacity="0.75" rx="1" />
            <rect x={x + slot / 2} y={H - 26 - ph} width={slot / 2 - 3} height={ph} fill="#b42318" opacity="0.6" rx="1" />
            <text x={x + slot / 2} y={H - 12} fontSize="8.5" fill="#8a97a8" textAnchor="middle">
              {p.strike}
            </text>
          </g>
        );
      })}
      <line x1={pad} x2={W - pad} y1={H - 26} y2={H - 26} stroke="#dde5e9" />
    </svg>
  );
}

export function Donut({ slices }: { slices: { label: string; value: number; color: string }[] }) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  let offset = 0;
  const R = 54;
  const C = 2 * Math.PI * R;
  return (
    <svg viewBox="0 0 140 140" width="136" height="136" role="img" aria-label="Allocation chart">
      <g transform="translate(70,70) rotate(-90)">
        {slices.map((s) => {
          const len = (s.value / total) * C;
          const el = <circle key={s.label} r={R} fill="none" stroke={s.color} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </g>
    </svg>
  );
}

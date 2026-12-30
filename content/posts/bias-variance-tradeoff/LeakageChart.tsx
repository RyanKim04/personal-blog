"use client";

import { usePlayOnce } from "@/components/mdx/usePlayOnce";
import data from "./data.json";

// Validation points are copied into training a few at a time.
const rows = data.leakage;
const END = rows.length - 1;

const L = 48, W = 500, T = 14, H = 210, MIN = 0.6;
const x = (n: number) => L + (n / rows[END].copied) * W;
const y = (v: number) => T + (1 - (v - MIN) / (1 - MIN)) * H;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const SERIES = [
  { key: "val", name: "Validation points", color: "var(--chart-2)" },
  { key: "fresh", name: "New points", color: "var(--accent)" },
] as const;
type Key = "copied" | (typeof SERIES)[number]["key"];

// Value at a fractional step, between two measured ones.
function at(key: Key, step: number) {
  const i = Math.min(Math.floor(step), END - 1);
  return rows[i][key] + (rows[i + 1][key] - rows[i][key]) * (step - i);
}

export default function LeakageChart() {
  const { t, ref, play } = usePlayOnce<HTMLDivElement>(4500);
  const step = t * END;
  const copied = at("copied", step);
  const done = rows.slice(0, Math.floor(step) + 1);
  // Keep the two moving labels apart where the lines cross.
  const [a, b] = SERIES.map((s) => y(at(s.key, step)));
  const push = Math.max(0, 15 - Math.abs(a - b)) / 2;
  const labelY = a <= b ? [a - push, b + push] : [a + push, b - push];

  return (
    <div className="power" ref={ref}>
      <svg viewBox="0 0 640 266" role="img" aria-label={`Accuracy as 0 to ${rows[END].copied} validation points are copied into training. On the validation points it goes from ${pct(rows[0].val)} to ${pct(rows[END].val)}. On new points it goes from ${pct(rows[0].fresh)} to ${pct(rows[END].fresh)}.`}>
        {[0.6, 0.7, 0.8, 0.9, 1].map((v) => (
          <g key={v}>
            <line x1={L} y1={y(v)} x2={L + W} y2={y(v)} stroke={v === MIN ? "var(--chart-axis)" : "var(--chart-grid)"} />
            <text x={L - 10} y={y(v) + 4} textAnchor="end" className="power-axis">{pct(v)}</text>
          </g>
        ))}
        {[0, 50, 100, 150, 200].map((n) => <text key={n} x={x(n)} y={T + H + 18} textAnchor="middle" className="power-axis">{n}</text>)}
        <text x={L + W / 2} y={T + H + 38} textAnchor="middle" className="power-axis">validation points copied into training</text>
        {SERIES.map(({ key, color }, i) => {
          const tip = [x(copied), y(at(key, step))].map((v) => v.toFixed(1));
          return (
            <g key={key}>
              <path d={`M ${[...done.map((r) => `${x(r.copied).toFixed(1)} ${y(r[key]).toFixed(1)}`), tip.join(" ")].join(" L ")}`} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
              {done.map((r) => <circle key={r.copied} cx={x(r.copied)} cy={y(r[key])} r={3.5} fill={color} />)}
              <circle cx={tip[0]} cy={tip[1]} r={4.5} fill={color} />
              <text x={x(copied) + 14} y={labelY[i] + 5} className="power-mark">{pct(at(key, step))}</text>
            </g>
          );
        })}
      </svg>
      <div className="power-foot chart-key">
        {SERIES.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}
        <button type="button" className="power-replay" onClick={play}>Replay</button>
      </div>
    </div>
  );
}

"use client";

import { useId, useState } from "react";
import data from "./data.json";

const { points, fresh, depths } = data.explorer;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

// Top: the feature space, [-1, 1] on both axes, once per dataset. Bottom: error by depth.
const S = 306, T = 28, GAP = 28;
const px = (v: number) => ((v + 1) / 2) * S;
const py = (v: number) => (1 - (v + 1) / 2) * S;
const L = 48, W = 580, CT = T + S + 28, CH = 130, YMAX = 0.4;
const cx = (d: number) => L + ((d - 1) / (depths.length - 1)) * W;
const cy = (v: number) => CT + (1 - v / YMAX) * CH;
const line = (key: "train" | "test") => `M ${depths.map((r) => `${cx(r.depth).toFixed(1)} ${cy(r[key]).toFixed(1)}`).join(" L ")}`;

type PanelProps = { x: number; title: string; pts: number[][]; wrong: number[]; leaves: number[][] };

// Shape is the true label, shading is the prediction, dark points are mistakes.
function Panel({ x, title, pts, wrong, leaves }: PanelProps) {
  const missed = new Set(wrong);
  const order = [...pts.keys()].sort((a, b) => Number(missed.has(a)) - Number(missed.has(b))); // mistakes on top
  return (
    <g transform={`translate(${x} ${T})`}>
      <text x={0} y={-11} className="power-mark">{title}</text>
      <text x={S} y={-11} textAnchor="end" className="power-mark">{wrong.length} of {pts.length} wrong</text>
      <rect width={S} height={S} fill="var(--panel)" />
      {leaves.map(([x0, y0, x1, y1, label], i) =>
        label ? <rect key={i} x={px(x0)} y={py(y1)} width={px(x1) - px(x0)} height={py(y0) - py(y1)} fill="var(--accent)" fillOpacity={0.18} /> : null,
      )}
      {order.map((i) => {
        const [a, b, label] = pts[i];
        const bad = missed.has(i);
        const style = bad
          ? { fill: "var(--text)", stroke: "var(--text)", strokeWidth: 1.6 }
          : { fill: "none", stroke: label ? "var(--accent)" : "var(--text-3)", strokeWidth: 1.2, opacity: 0.55 };
        return label ? <path key={i} d={`M ${px(a)} ${py(b) - 3.8} l 3.6 6.4 h -7.2 z`} {...style} /> : <circle key={i} cx={px(a)} cy={py(b)} r={2.8} {...style} />;
      })}
      <rect width={S} height={S} fill="none" stroke="var(--chart-axis)" />
    </g>
  );
}

export default function DepthExplorer() {
  const [depth, setDepth] = useState(11);
  const id = useId();
  const row = depths[depth - 1];

  return (
    <div className="power">
      <div className="power-controls">
        <label htmlFor={id} className="power-label">
          Tree depth = <span className="power-value">{depth}</span>
        </label>
        <input id={id} type="range" min={1} max={depths.length} step={1} value={depth} onChange={(e) => setDepth(Number(e.target.value))} />
      </div>
      <svg
        viewBox="0 0 640 532"
        role="img"
        aria-label={`Decision tree of depth ${depth}. It gets ${row.points_wrong.length} of ${points.length} training points and ${row.fresh_wrong.length} of ${fresh.length} new points wrong.`}
      >
        <Panel x={0} title="Training points" pts={points} wrong={row.points_wrong} leaves={row.leaves} />
        <Panel x={S + GAP} title="New points" pts={fresh} wrong={row.fresh_wrong} leaves={row.leaves} />

        {[0.2, 0.4].map((v) => <line key={v} x1={L} y1={cy(v)} x2={L + W} y2={cy(v)} stroke="var(--chart-grid)" />)}
        <line x1={L} y1={cy(0)} x2={L + W} y2={cy(0)} stroke="var(--chart-axis)" />
        <g className="power-axis" textAnchor="end">
          {[0, 0.2, 0.4].map((v) => <text key={v} x={L - 10} y={cy(v) + 4}>{pct(v)}</text>)}
        </g>
        <g className="power-axis" textAnchor="middle">
          {[1, 3, 5, 7, 9, 11].map((d) => <text key={d} x={cx(d)} y={CT + CH + 18}>{d}</text>)}
          <text x={L + W / 2} y={CT + CH + 34}>tree depth</text>
        </g>
        <line x1={cx(depth)} y1={CT} x2={cx(depth)} y2={cy(0)} stroke="var(--chart-ref)" strokeDasharray="3 3" />
        <path d={line("train")} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeDasharray="5 4" />
        <path d={line("test")} fill="none" stroke="var(--accent)" strokeWidth={2.5} />
        <circle cx={cx(depth)} cy={cy(row.train)} r={4.5} fill="var(--card)" stroke="var(--text-3)" strokeWidth={2} />
        <circle cx={cx(depth)} cy={cy(row.test)} r={4.5} fill="var(--card)" stroke="var(--accent)" strokeWidth={2.5} />
        <text x={cx(6)} y={cy(0.325)} textAnchor="middle" className="power-mark">error on new data</text>
        <text x={cx(6)} y={cy(0.11)} className="power-mark">training error</text>
      </svg>
    </div>
  );
}

"use client";

import { useId, useRef, useState } from "react";
import { usePlayOnce } from "@/components/mdx/usePlayOnce";
import data from "./data.json";

// Math.exp and Math.log can differ in the last digit between Node and the browser, which breaks
// hydration, so round before the value reaches an attribute.
const round = (v: number) => Math.round(v * 1e6) / 1e6;
const sigmoid = (z: number) => round(1 / (1 + Math.exp(-z)));
const COLORS = ["var(--chart-2)", "var(--accent)", "var(--text-2)"];
const NAMES = ["Circle", "Triangle", "Square"];

function Mark({ cx, cy, k, dark, faded }: { cx: number; cy: number; k: number; dark?: boolean; faded?: boolean }) {
  const style = { fill: dark ? "var(--text)" : COLORS[k], stroke: "var(--card)", strokeWidth: 0.8, opacity: faded ? 0.6 : 1 };
  if (k === 0) return <circle cx={cx} cy={cy} r={4.4} {...style} />;
  if (k === 1) return <path d={`M ${cx} ${cy - 5.4} l 5 9 h -10 z`} {...style} />;
  return <rect x={cx - 4} y={cy - 4} width={8} height={8} {...style} />;
}

// Two classes on [-1.5, 1.5] x [-1, 1]. The shading is the predicted probability of a triangle.
export function ThresholdBoundary() {
  const [cut, setCut] = useState(0.5);
  const id = useId();
  const { points, w, b } = data.boundary;
  const U = 640 / 3, H = 2 * U;
  const px = (v: number) => (v + 1.5) * U;
  const py = (v: number) => (1 - v) * U;
  const n2 = w[0] ** 2 + w[1] ** 2;
  // The point where the score equals z, on the line through the origin along w.
  const foot = (z: number) => [((z - b) * w[0]) / n2, ((z - b) * w[1]) / n2];
  const Z = 6, [ax, ay] = foot(-Z), [bx, by] = foot(Z);
  const [cx, cy] = foot(round(Math.log(cut / (1 - cut))));
  const [dx, dy] = [-w[1], w[0]].map((v) => (v / Math.sqrt(n2)) * 4);
  const wrong = points.map(([u, v, k]) => (sigmoid(w[0] * u + w[1] * v + b) >= cut ? 1 : 0) !== k);
  const missed = points.filter((q, i) => wrong[i] && q[2] === 1).length;
  const alarms = points.filter((q, i) => wrong[i] && q[2] === 0).length;
  return (
    <div className="power">
      <div className="power-controls">
        <label htmlFor={id} className="power-label">
          Threshold = <span className="power-value">{cut.toFixed(2)}</span>
        </label>
        <input id={id} type="range" min={0.05} max={0.95} step={0.05} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
      </div>
      <svg viewBox={`0 0 640 ${H.toFixed(1)}`} role="img" aria-label={`Two overlapping classes split by a straight line. At threshold ${cut.toFixed(2)}, ${missed} triangles are missed and ${alarms} circles are predicted as triangles.`}>
        <defs>
          <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={px(ax)} y1={py(ay)} x2={px(bx)} y2={py(by)}>
            {Array.from({ length: 25 }, (_, i) => i / 24).map((s) => <stop key={s} offset={s} stopColor="var(--accent)" stopOpacity={0.42 * sigmoid(-Z + 2 * Z * s)} />)}
          </linearGradient>
          <clipPath id={`${id}c`}><rect width={640} height={H} /></clipPath>
        </defs>
        <rect width={640} height={H} fill="var(--card)" />
        <rect width={640} height={H} fill={`url(#${id}g)`} />
        {points.map(([u, v, k], i) => <Mark key={i} cx={px(u)} cy={py(v)} k={k} dark={wrong[i]} />)}
        <line x1={px(cx - dx)} y1={py(cy - dy)} x2={px(cx + dx)} y2={py(cy + dy)} stroke="var(--text)" strokeWidth={2.5} clipPath={`url(#${id}c)`} />
        <rect x={0.5} y={0.5} width={639} height={H - 1} fill="none" stroke="var(--chart-axis)" />
      </svg>
      <div className="power-foot">
        <span>Triangles missed: <strong>{missed}</strong></span>
        <span>Circles predicted as triangles: <strong>{alarms}</strong></span>
      </div>
    </div>
  );
}

// Softmax on three example scores, one step at a time: exponentiate, then divide by the total.
export function SoftmaxSteps() {
  const { t, ref, play } = usePlayOnce<HTMLDivElement>(3600);
  const scores = [1, 0, -1];
  const exps = scores.map((z) => round(Math.exp(z)));
  const total = exps.reduce((a, b) => a + b, 0);
  const show = (step: number) => Math.min(Math.max((t * 3.6 - step) * 2, 0), 1);
  const num = (v: number, d: number) => v.toFixed(d).replace("-", "−");
  const A = 130, B = 290, C = 470, TOP = 32, H = 44, ROW = 54;
  const arrow = (x1: number, x2: number, y: number) => <path d={`M ${x1} ${y} H ${x2} m -6 -4.5 l 6 4.5 l -6 4.5`} fill="none" stroke="var(--chart-ref)" strokeWidth={1.5} />;
  return (
    <div className="power power-lg" ref={ref}>
      <svg viewBox="0 0 640 222" role="img" aria-label={`Scores ${scores.join(", ")} become ${exps.map((v) => v.toFixed(2)).join(", ")} after the exponential, with a total of ${total.toFixed(2)}. Dividing by the total gives ${exps.map((v) => `${Math.round((v / total) * 100)}%`).join(", ")}.`}>
        <g className="power-axis" textAnchor="middle">
          <text x={A + 45} y={16}>score</text>
          <text x={B + 50} y={16} opacity={show(0.5)}>e<tspan dy="-0.4em" fontSize="0.8em">score</tspan></text>
          <text x={(B + 100 + C) / 2} y={16} opacity={show(2)}>÷ total</text>
          <text x={C + 85} y={16} opacity={show(2)}>probability</text>
        </g>
        {NAMES.map((n, k) => {
          const y = TOP + k * ROW, mid = y + H / 2, p = exps[k] / total;
          return (
            <g key={n}>
              <Mark cx={7} cy={mid} k={k} />
              <text x={20} y={mid + 5} className="power-mark">{n}</text>
              <rect x={A} y={y} width={90} height={H} rx={5} fill="var(--card)" stroke="var(--chart-axis)" />
              <text x={A + 45} y={mid + 5} textAnchor="middle" className="power-mark">{num(scores[k], 0)}</text>
              <g opacity={show(0.5)}>
                {arrow(A + 102, B - 12, mid)}
                <rect x={B} y={y} width={100} height={H} rx={5} fill="var(--card)" stroke="var(--chart-axis)" />
                <text x={B + 50} y={mid + 5} textAnchor="middle" className="power-mark">{num(exps[k], 2)}</text>
              </g>
              <g opacity={show(2)}>
                {arrow(B + 112, C - 12, mid)}
                <rect x={C} y={y} width={170} height={H} rx={5} fill="var(--line)" />
                <rect x={C} y={y} width={170 * p * show(2.4)} height={H} rx={5} fill={COLORS[k]} fillOpacity={0.45} />
                <text x={C + 158} y={mid + 5} textAnchor="end" className="power-mark">{Math.round(p * 100)}%</text>
              </g>
            </g>
          );
        })}
        <g className="power-axis" textAnchor="middle">
          <text x={B + 50} y={TOP + 3 * ROW + 14} opacity={show(1.3)}>total {total.toFixed(2)}</text>
          <text x={C + 85} y={TOP + 3 * ROW + 14} opacity={show(2.6)}>total 100%</text>
        </g>
      </svg>
      <div className="power-foot"><button type="button" className="power-replay" onClick={play}>Replay</button></div>
    </div>
  );
}

// Three classes on [-1, 1]^2. The reader moves the point, the bars show its softmax probabilities.
export function SoftmaxMap() {
  const [at, setAt] = useState([0.1, 0.05]);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const { points, W, b, regions } = data.three;
  const S = 400;
  const px = (v: number) => ((v + 1) / 2) * S;
  const py = (v: number) => (1 - (v + 1) / 2) * S;
  const clamp = (v: number) => Math.min(Math.max(v, -0.97), 0.97);

  const z = W.map((r, k) => r[0] * at[0] + r[1] * at[1] + b[k]);
  const top = Math.max(...z);
  const e = z.map((v) => round(Math.exp(v - top)));
  const p = e.map((v) => v / e.reduce((s, q) => s + q, 0));

  function move(ev: React.PointerEvent) {
    const box = svg.current!.getBoundingClientRect(), k = S / box.width;
    setAt([clamp((((ev.clientX - box.left) * k) / S) * 2 - 1), clamp(1 - (((ev.clientY - box.top) * k) / S) * 2)]);
  }
  function onKey(ev: React.KeyboardEvent) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    setAt(([u, v]) => [clamp(u + d[0] * 0.05), clamp(v + d[1] * 0.05)]);
  }

  return (
    <div className="power softmax">
      <svg ref={svg} viewBox={`0 0 ${S} ${S}`} role="group" aria-label="Three classes, each with its own region. The regions meet along straight lines.">
        <g onClick={(ev) => move(ev as unknown as React.PointerEvent)}>
          <rect width={S} height={S} fill="var(--card)" />
          {regions.map((r, k) => <path key={k} d={`M ${r.map(([u, v]) => `${px(u)} ${py(v)}`).join(" L ")} Z`} fill={COLORS[k]} fillOpacity={0.2} stroke="var(--card)" strokeWidth={2} />)}
          {points.map(([u, v, k], i) => <Mark key={i} cx={px(u)} cy={py(v)} k={k} faded />)}
        </g>
        <rect x={0.5} y={0.5} width={S - 1} height={S - 1} fill="none" stroke="var(--chart-axis)" />
        {/* Only the handle blocks touch scrolling. */}
        <g
          tabIndex={0}
          role="button"
          aria-label={`Movable point. ${NAMES.map((n, k) => `${n} ${Math.round(p[k] * 100)}%`).join(", ")}. Use the arrow keys to move it.`}
          style={{ cursor: "grab", touchAction: "none" }}
          onPointerDown={(ev) => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); }}
          onPointerMove={(ev) => { if (dragging.current) move(ev); }}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; }}
          onKeyDown={onKey}
        >
          <circle cx={px(at[0])} cy={py(at[1])} r={34} fill="transparent" />
          <circle cx={px(at[0])} cy={py(at[1])} r={11} fill="var(--text)" stroke="var(--card)" strokeWidth={3} />
        </g>
      </svg>
      <div className="softmax-bars">
        {NAMES.map((n, k) => (
          <div key={n}>
            <div className="softmax-row">
              <span><svg viewBox="0 0 12 12" aria-hidden="true"><Mark cx={6} cy={6} k={k} /></svg>{n}</span>
              <span>score {z[k].toFixed(1).replace("-", "−")}</span>
            </div>
            <div className="softmax-track"><div style={{ width: `${p[k] * 100}%`, background: COLORS[k] }} /></div>
            <strong>{Math.round(p[k] * 100)}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

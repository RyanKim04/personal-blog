"use client";

import { usePlayOnce } from "@/components/mdx/usePlayOnce";
import data from "./data.json";

const { points, line, path } = data.students;
// Math.exp and Math.log can differ in the last digit between Node and the browser, which breaks
// hydration, so round before the value reaches an attribute.
const round = (v: number) => Math.round(v * 1e6) / 1e6;
export const sigmoid = (z: number) => round(1 / (1 + Math.exp(-z)));
export const pct = (v: number) => `${Math.round(v * 100)}%`;
const FAIL = "var(--chart-2)", PASS = "var(--accent)";

export type Scale = (v: number) => number;
export const curve = (f: Scale, x: Scale, y: Scale, from = 0, to = 10) =>
  `M ${Array.from({ length: 121 }, (_, i) => from + ((to - from) * i) / 120).map((h) => `${x(h).toFixed(1)} ${y(f(h)).toFixed(1)}`).join(" L ")}`;

// Circles failed (y = 0), triangles passed (y = 1).
export function Student({ cx, cy, pass, dark }: { cx: number; cy: number; pass: boolean; dark?: boolean }) {
  const style = { fill: dark ? "var(--text)" : pass ? PASS : FAIL, stroke: "var(--card)", strokeWidth: 1 };
  return pass ? <path d={`M ${cx} ${cy - 6} l 5.6 10 h -11.2 z`} {...style} /> : <circle cx={cx} cy={cy} r={4.8} {...style} />;
}

export function Hours({ x, y, ticks = [0, 2, 4, 6, 8, 10] }: { x: Scale; y: number; ticks?: number[] }) {
  return (
    <g className="power-axis" textAnchor="middle">
      {ticks.map((h) => <text key={h} x={x(h)} y={y}>{h}</text>)}
      <text x={x(5)} y={y + 21}>hours studied</text>
    </g>
  );
}

// The same students, fitted with a straight line and with a logistic curve.
export function LineVsSigmoid() {
  const W = 262, H = 190, T = 30, MIN = -0.3, MAX = 1.3;
  const y = (v: number) => T + ((MAX - v) / (MAX - MIN)) * H;
  const fit = path[path.length - 1];
  const panels = [
    { title: "Linear regression", left: 44, f: (h: number) => line[0] * h + line[1] },
    { title: "Logistic regression", left: 44 + W + 56, f: (h: number) => sigmoid(fit.w * h + fit.b) },
  ];
  return (
    <div className="power power-lg">
      <svg viewBox="0 0 640 266" role="img" aria-label="Pass or fail against hours studied. A straight line goes below 0 for few hours and above 1 for many hours. The logistic curve is S-shaped and stays between 0 and 1.">
        {panels.map(({ title, left, f }) => {
          const x = (h: number) => left + (h / 10) * W;
          return (
            <g key={title}>
              <text x={left} y={16} className="power-mark">{title}</text>
              <rect x={left} y={T} width={W} height={H} fill="var(--panel)" />
              <rect x={left} y={y(1)} width={W} height={y(0) - y(1)} fill="var(--card)" />
              {[0, 1].map((v) => (
                <g key={v}>
                  <line x1={left} y1={y(v)} x2={left + W} y2={y(v)} stroke="var(--chart-ref)" />
                  <text x={left - 10} y={y(v) + 4} textAnchor="end" className="power-axis">{v}</text>
                </g>
              ))}
              <path d={curve(f, x, y)} fill="none" stroke="var(--text)" strokeWidth={2.5} />
              {points.map(([h, c], i) => <Student key={i} cx={x(h)} cy={y(c)} pass={c === 1} />)}
              <Hours x={x} y={T + H + 18} />
            </g>
          );
        })}
      </svg>
      <div className="power-foot chart-key">
        <span><i style={{ background: PASS }} />Passed (1)</span>
        <span><i style={{ background: FAIL, borderRadius: "50%" }} />Failed (0)</span>
      </div>
    </div>
  );
}

// Two students one hour apart, under a flat and a steep curve. Illustrative weights, both centred on five hours.
export function Steepness() {
  const W = 262, H = 190, T = 30, pair = [4.5, 5.5];
  const y = (v: number) => T + (1 - v) * H;
  const panels = [{ title: "Small w", left: 48, w: 0.5 }, { title: "Large w", left: 48 + W + 60, w: 4 }];
  return (
    <div className="power power-lg">
      <svg viewBox="0 0 640 266" role="img" aria-label={panels.map(({ title, w }) => `${title}: students with 4.5 and 5.5 hours get a ${pair.map((h) => pct(sigmoid(w * (h - 5)))).join(" and ")} chance of passing.`).join(" ")}>
        {panels.map(({ title, left, w }) => {
          const x = (h: number) => left + (h / 10) * W;
          const p = (h: number) => sigmoid(w * (h - 5));
          return (
            <g key={title}>
              <text x={left} y={16} className="power-mark">{title}</text>
              <rect x={left} y={T} width={W} height={H} fill="var(--card)" />
              <rect x={x(pair[0])} y={T} width={x(pair[1]) - x(pair[0])} height={H} fill="var(--line)" />
              {[0, 1].map((v) => (
                <g key={v}>
                  <line x1={left} y1={y(v)} x2={left + W} y2={y(v)} stroke="var(--chart-axis)" />
                  <text x={left - 8} y={y(v) + 4} textAnchor="end" className="power-axis">{pct(v)}</text>
                </g>
              ))}
              <path d={curve(p, x, y)} fill="none" stroke="var(--text)" strokeWidth={2.5} />
              {pair.map((h, i) => (
                <g key={h}>
                  <circle cx={x(h)} cy={y(p(h))} r={5.5} fill="var(--accent)" stroke="var(--card)" strokeWidth={1.5} />
                  <text x={x(h) + (i ? 14 : -14)} y={y(p(h)) + (i ? 2 : 8)} textAnchor={i ? "start" : "end"} className="power-mark">{pct(p(h))}</text>
                </g>
              ))}
              <Hours x={x} y={T + H + 18} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Gradient descent from a flat curve to the maximum likelihood fit. A line joins each student to
// the curve, so its length is how far the prediction is from what happened.
const SURPRISES = [
  { h: 3.2, text: "but passed", side: -1, at: 0.72 },
  { h: 6, text: "but failed", side: 1, at: 0.4 },
];

export function LikelihoodFit() {
  const { t, ref, play } = usePlayOnce<HTMLDivElement>(4800);
  const L = 48, W = 580, T = 14, H = 250;
  const x = (h: number) => L + (h / 10) * W;
  const y = (v: number) => T + (1 - v) * H;

  const at = t * (path.length - 1), i = Math.min(Math.floor(at), path.length - 2);
  const mix = (k: "w" | "b") => path[i][k] + (path[i + 1][k] - path[i][k]) * (at - i);
  const w = mix("w"), b = mix("b");
  const p = (h: number) => sigmoid(w * h + b);
  const likelihood = points.reduce((a, [h, c]) => a * (c ? p(h) : 1 - p(h)), 1);

  return (
    <div className="power power-lg" ref={ref}>
      <svg viewBox={`0 0 640 ${T + H + 46}`} role="img" aria-label="The curve starts flat at 50% and bends into an S shape. A vertical line joins each student to the curve. Most lines get shorter as the curve bends. Two stay long: a student who passed with about three hours and one who failed with six.">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={L} y1={y(v)} x2={L + W} y2={y(v)} stroke={v === 0.5 ? "var(--chart-grid)" : "var(--chart-axis)"} />
            <text x={L - 10} y={y(v) + 4} textAnchor="end" className="power-axis">{pct(v)}</text>
          </g>
        ))}
        <text x={L + 8} y={T + 24} className="power-axis">chance to pass</text>
        {points.map(([h, c], k) => <line key={k} x1={x(h)} y1={y(c)} x2={x(h)} y2={y(p(h))} stroke={c ? PASS : FAIL} strokeWidth={4} opacity={0.5} />)}
        <path d={curve(p, x, y)} fill="none" stroke="var(--text)" strokeWidth={2.5} />
        {points.map(([h, c], k) => <Student key={k} cx={x(h)} cy={y(c)} pass={c === 1} />)}
        {SURPRISES.map((s) => (
          <text key={s.h} x={x(s.h) + 12 * s.side} y={y(s.at)} textAnchor={s.side < 0 ? "end" : "start"} className="power-mark">
            predicted {pct(p(s.h))}
            <tspan x={x(s.h) + 12 * s.side} dy="1.25em">{s.text}</tspan>
          </text>
        ))}
        <Hours x={x} y={T + H + 20} />
      </svg>
      <div className="power-foot chart-key">
        <span><i style={{ background: PASS }} />Passed</span>
        <span><i style={{ background: FAIL, borderRadius: "50%" }} />Failed</span>
        <span>Likelihood: <strong>{likelihood.toFixed(7)}</strong></span>
        <button type="button" className="power-replay" onClick={play}>Replay</button>
      </div>
    </div>
  );
}

// Cross-entropy for one student, as a function of the predicted chance of passing (STAT 441 L1, slide 21).
export function CrossEntropy() {
  const L = 48, W = 500, T = 14, H = 230, MAX = 5, AT = 0.9;
  const x = (p: number) => L + p * W;
  const y = (v: number) => T + (1 - v / MAX) * H;
  const series = [
    { name: "Passed", color: PASS, loss: (p: number) => round(-Math.log(p)), from: round(Math.exp(-MAX)), to: 1 },
    { name: "Failed", color: FAIL, loss: (p: number) => round(-Math.log(1 - p)), from: 0, to: round(1 - Math.exp(-MAX)) },
  ];
  return (
    <div className="power power-lg">
      <svg viewBox="0 0 640 296" role="img" aria-label="Loss against the predicted chance of passing. For a student who passed, the loss is near 0 when the prediction is near 100% and shoots up near 0%. For a student who failed it is the mirror image. At a 90% prediction, the loss is 0.1 if the student passed and 2.3 if they failed.">
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={L} y1={y(v)} x2={L + W} y2={y(v)} stroke={v ? "var(--chart-grid)" : "var(--chart-axis)"} />
            <text x={L - 10} y={y(v) + 4} textAnchor="end" className="power-axis">{v}</text>
          </g>
        ))}
        <line x1={x(AT)} y1={T} x2={x(AT)} y2={y(0)} stroke="var(--chart-ref)" strokeDasharray="3 3" />
        {series.map((s) => <path key={s.name} d={curve(s.loss, x, y, s.from, s.to)} fill="none" stroke={s.color} strokeWidth={2.5} />)}
        {series.map((s) => (
          <g key={s.name}>
            <circle cx={x(AT)} cy={y(s.loss(AT))} r={5.5} fill={s.color} stroke="var(--card)" strokeWidth={1.5} />
            <text x={x(AT) + (s.name === "Passed" ? 10 : -14)} y={y(s.loss(AT)) - (s.name === "Passed" ? 16 : 6)} textAnchor={s.name === "Passed" ? "start" : "end"} className="power-mark">{s.name.toLowerCase()}: {s.loss(AT).toFixed(1)}</text>
          </g>
        ))}
        <g className="power-axis" textAnchor="middle">
          {[0, 0.25, 0.5, 0.75, 1].map((v) => <text key={v} x={x(v)} y={T + H + 20}>{pct(v)}</text>)}
          <text x={x(0.5)} y={T + H + 42}>predicted chance of passing</text>
        </g>
      </svg>
      <div className="power-foot chart-key">
        {series.map((s) => <span key={s.name}><i style={{ background: s.color }} />Loss if the student {s.name.toLowerCase()}</span>)}
      </div>
    </div>
  );
}

"use client";

// Not used in this post. Kept for a later post on regularization, see notes.md.
import { useId, useState } from "react";
import { Hours, Student, curve, pct, sigmoid } from "./CurveFigures";

// Perfectly separated students, symmetric around five hours, so the best curve for any fixed
// weight has its midpoint at exactly five. The dark circle is a new student who failed.
const SEPARATED = [1, 1.7, 2.4, 3.1, 3.8, 6.2, 6.9, 7.6, 8.3, 9];
const NEW = 5.6;

export function SeparableCurve() {
  const [w, setW] = useState(1);
  const id = useId();
  const L = 48, W = 580, T = 14, H = 210;
  const x = (h: number) => L + (h / 10) * W;
  const y = (v: number) => T + (1 - v) * H;
  const p = (h: number) => sigmoid(w * (h - 5));
  const loss = SEPARATED.reduce((a, h) => a + Math.log(1 + Math.exp(-w * Math.abs(h - 5))), 0) / SEPARATED.length;
  const lossText = loss < 0.0001 ? "< 0.0001" : loss.toFixed(4);
  return (
    <div className="power power-lg">
      <div className="power-controls">
        <label htmlFor={id} className="power-label">
          Weight <span className="power-var">w</span> = <span className="power-value">{w.toFixed(1)}</span>
        </label>
        <input id={id} type="range" min={0.5} max={10} step={0.1} value={w} onChange={(e) => setW(Number(e.target.value))} />
      </div>
      <svg viewBox="0 0 640 272" role="img" aria-label={`With weight ${w.toFixed(1)}, all ten training students are classified correctly and the training loss is ${lossText}. A new student who studied ${NEW} hours and failed gets a ${(p(NEW) * 100).toFixed(1)}% chance of passing.`}>
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={L} y1={y(v)} x2={L + W} y2={y(v)} stroke={v === 0.5 ? "var(--chart-grid)" : "var(--chart-axis)"} />
            <text x={L - 10} y={y(v) + 4} textAnchor="end" className="power-axis">{pct(v)}</text>
          </g>
        ))}
        <line x1={x(5)} y1={y(1)} x2={x(5)} y2={y(0)} stroke="var(--chart-ref)" strokeDasharray="3 3" />
        <text x={x(5) - 10} y={y(0.9)} textAnchor="end" className="power-mark">boundary</text>
        <path d={curve(p, x, y)} fill="none" stroke="var(--text)" strokeWidth={2.5} />
        <line x1={x(NEW)} y1={y(0)} x2={x(NEW)} y2={y(p(NEW))} stroke="var(--text)" strokeWidth={1.5} strokeDasharray="2 3" />
        <circle cx={x(NEW)} cy={y(p(NEW))} r={3.5} fill="var(--text)" />
        {SEPARATED.map((h) => <Student key={h} cx={x(h)} cy={y(h > 5 ? 1 : 0)} pass={h > 5} />)}
        <Student cx={x(NEW)} cy={y(0)} pass={false} dark />
        <text x={x(NEW) + 14} y={y(0.09)} className="power-mark">new student, failed</text>
        <Hours x={x} y={T + H + 20} />
      </svg>
      <div className="power-foot">
        <span>Training loss: <strong>{lossText}</strong></span>
        <span>New student&rsquo;s predicted chance of passing: <strong>{(p(NEW) * 100).toFixed(1)}%</strong></span>
      </div>
    </div>
  );
}

"use client";

import { usePlayOnce } from "@/components/mdx/usePlayOnce";
import data from "./data.json";

const clamp = (v: number) => Math.min(Math.max(v, 0), 1);

// One cloud of shots, centred on zero. Every target reuses it, so only bias (shift) and variance (spread) differ.
const SHOTS = data.shots;

// The classic dartboard picture of bias and variance. Illustrative, not measured. Each shot is
// one retrained model, so they land one at a time.
export function BiasVarianceTargets() {
  const { t, ref, play } = usePlayOnce<HTMLDivElement>(3500);
  const R = 100, cols = [210, 470], rows = [136, 356];
  const landed = (i: number) => clamp(t * (SHOTS.length + 1) - i);
  return (
    <div className="power" ref={ref}>
      <svg viewBox="0 0 640 460" role="img" aria-label="Four targets. Low bias, low variance: shots packed on the bullseye. Low bias, high variance: shots scattered around the bullseye. High bias, low variance: shots packed together away from the bullseye. High bias, high variance: shots scattered and off centre.">
        {["Low variance", "High variance"].map((t, i) => <text key={t} x={cols[i]} y={18} textAnchor="middle" className="power-mark">{t}</text>)}
        {["Low bias", "High bias"].map((t, i) => <text key={t} x={0} y={rows[i] + 5} className="power-mark">{t}</text>)}
        {rows.map((cy, r) => cols.map((cx, c) => {
          const spread = c ? 52 : 14, dx = r ? -26 : 0, dy = r ? -46 : 0;
          return (
            <g key={`${r}${c}`}>
              {[1, 0.7, 0.4].map((k, i) => <circle key={k} cx={cx} cy={cy} r={R * k} fill={i === 1 ? "var(--line)" : "var(--card)"} stroke="var(--chart-ref)" />)}
              <circle cx={cx} cy={cy} r={R * 0.15} fill="var(--chart-2)" />
              {SHOTS.map(([x, y], i) => <circle key={i} cx={cx + dx + x * spread} cy={cy + dy + y * spread} r={3.6 + 6 * (1 - landed(i))} opacity={landed(i)} fill="var(--accent)" stroke="var(--card)" strokeWidth={0.75} />)}
            </g>
          );
        }))}
      </svg>
      <div className="power-foot"><button type="button" className="power-replay" onClick={play}>Replay</button></div>
    </div>
  );
}

// Which part of the data does which job. Widths are 60/20/20.
export function DataSplit() {
  const parts = [
    { name: "Training", share: 60, job: ["fit parameters"], fill: "var(--line)", text: "var(--text)" },
    { name: "Validation", share: 20, job: ["hyperparameter tuning", "model selection"], fill: "var(--chart-2)", text: "var(--text)" },
    { name: "Test", share: 20, job: ["final", "evaluation"], fill: "var(--accent)", text: "var(--card)" },
  ];
  let x = 0;
  return (
    <div className="power">
      <svg viewBox="0 0 640 124" role="img" aria-label="Training, 60% of the data, fits the parameters. Validation, 20%, is for hyperparameter tuning and model selection. Test, 20%, is for the final evaluation.">
        {parts.map((p) => {
          const w = (p.share / 100) * 640, left = x;
          x += w;
          const end = p.name === "Test";
          return (
            <g key={p.name}>
              <rect x={left} y={26} width={w - (end ? 0 : 4)} height={52} rx={6} fill={p.fill} />
              <text x={left + (w - 4) / 2} y={57} textAnchor="middle" className="power-mark" style={{ fill: p.text }}>{p.share}%</text>
              <text x={end ? 640 : left} y={16} textAnchor={end ? "end" : "start"} className="power-mark">{p.name}</text>
              {p.job.map((t, i) => <text key={t} x={end ? 640 : left} y={98 + i * 16} textAnchor={end ? "end" : "start"} className="power-axis">{t}</text>)}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// 5-fold cross-validation next to a held-out test set, with the real fold errors of the depth-3 tree.
// The steps appear in order: five rounds, the average, the final training, the test.
export function FoldDiagram() {
  const { t, ref, play } = usePlayOnce<HTMLDivElement>(4900);
  const errors = data.folds;
  const shown = (step: number) => clamp((t * 8.4 - step) * 2.5);
  const pct = (v: number) => `${+(v * 100).toFixed(1)}%`;
  const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
  const x0 = 66, w = 78, h = 32, step = 40, top = 28;
  const tx = x0 + 5 * w + 8, tw = 82; // test column
  const bottom = top + 4 * step + h, last = bottom + 48;
  return (
    <div className="power" ref={ref}>
      <svg viewBox={`0 0 640 ${last + h + 4}`} role="img" aria-label={`Five rounds. Each trains on four folds and validates on the fifth, while the test set stays held out. The errors are ${errors.map(pct).join(", ")}, averaging ${pct(mean)}. At the end, one new model is trained on all five folds combined and evaluated on the test set.`}>
        {errors.map((_, f) => <text key={f} x={x0 + f * w + (w - 4) / 2} y={16} textAnchor="middle" className="power-axis">fold {f + 1}</text>)}
        <text x={tx + tw / 2} y={16} textAnchor="middle" className="power-axis">test set</text>
        <text x={640} y={16} textAnchor="end" className="power-axis">error</text>
        {errors.map((e, r) => {
          const y = top + r * step;
          return (
            <g key={r} opacity={shown(r)}>
              <text x={0} y={y + 21} className="power-axis">round {r + 1}</text>
              {errors.map((_, f) => (
                <g key={f}>
                  <rect x={x0 + f * w} y={y} width={w - 4} height={h} rx={5} fill={f === r ? "var(--chart-2)" : "var(--line)"} />
                  <text x={x0 + f * w + (w - 4) / 2} y={y + 21} textAnchor="middle" className={f === r ? "power-mark" : "power-axis"}>{f === r ? "validate" : "train"}</text>
                </g>
              ))}
              <text x={640} y={y + 21} textAnchor="end" className="power-mark" opacity={shown(r + 0.4)}>{pct(e)}</text>
            </g>
          );
        })}
        <rect x={tx} y={top + 0.75} width={tw} height={bottom - top - 1.5} rx={5} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="4 4" />
        <text x={tx + tw / 2} y={(top + bottom) / 2 + 4} textAnchor="middle" className="power-axis">not used</text>
        <text x={640} y={bottom + 26} textAnchor="end" className="power-mark" opacity={shown(5.2)}>average {pct(mean)}</text>

        <g opacity={shown(6.2)}>
          <text x={0} y={last + 21} className="power-axis">finally</text>
          <rect x={x0} y={last} width={5 * w - 4} height={h} rx={5} fill="var(--line)" />
          <text x={x0 + (5 * w - 4) / 2} y={last + 21} textAnchor="middle" className="power-mark">train once on all five folds combined</text>
        </g>
        <g opacity={shown(7.4)}>
          <rect x={tx} y={last} width={tw} height={h} rx={5} fill="var(--accent)" />
          <text x={tx + tw / 2} y={last + 21} textAnchor="middle" className="power-mark" style={{ fill: "var(--card)" }}>evaluate</text>
        </g>
      </svg>
      <div className="power-foot"><button type="button" className="power-replay" onClick={play}>Replay</button></div>
    </div>
  );
}

"use client";

import { useId, useRef, useState } from "react";
import { usePlayOnce } from "@/components/mdx/usePlayOnce";
import data from "./example.json";

// The training students and the plane z = 0, in a box the reader can turn. Hours point up.
const [HOURS, MISSED, SLEEP] = data.box;
const unit = (v: number, [lo, hi]: number[]) => ((v - lo) / (hi - lo)) * 2 - 1;
type Vec = [number, number, number];
const place = ([h, m, s]: number[]): Vec => [unit(m, MISSED), unit(s, SLEEP), unit(h, HOURS)];

const POINTS = data.points.map((p) => ({
  at: place(p),
  pass: p[3] === 1,
  above: data.w[0] * p[0] + data.w[1] * p[1] + data.w[2] * p[2] + data.b >= 0,
}));
const PLANE = data.plane.map(place);
const half = ([lo, hi]: number[]) => (hi - lo) / 2;
const NORMAL: Vec = [data.w[1] * half(MISSED), data.w[2] * half(SLEEP), data.w[0] * half(HOURS)];
const SIDES = [-1, 1];
const EDGES: [Vec, Vec][] = SIDES.flatMap((a) => SIDES.flatMap((b): [Vec, Vec][] => [
  [[-1, a, b], [1, a, b]],
  [[a, -1, b], [a, 1, b]],
  [[a, b, -1], [a, b, 1]],
]));

const S = 134, CX = 320, CY = 222, REST = 18;
const round = (v: number) => Math.round(v * 1e4) / 1e4; // same digits on the server and in the browser

export default function Boundary3D() {
  const { t, ref, play } = usePlayOnce<HTMLDivElement>(4800);
  const [turn, setTurn] = useState(REST);
  const [tilt, setTilt] = useState(18);
  const drag = useRef<{ x: number; y: number; turn: number; tilt: number } | null>(null);
  const id = useId();

  // The opening spin ends at the resting view.
  const yaw = ((turn - 200 * (1 - t) ** 2) * Math.PI) / 180, pitch = (tilt * Math.PI) / 180;
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)].map(round);
  const project = ([x, y, z]: Vec) => [round(CX + S * (x * cy - y * sy)), round(CY - S * (z * cp + (x * sy + y * cy) * sp))];
  const depth = ([x, y, z]: Vec) => (x * sy + y * cy) * cp - z * sp;
  const viewerAbove = -NORMAL[0] * sy * cp - NORMAL[1] * cy * cp + NORMAL[2] * sp > 0;

  const sorted = [...POINTS].sort((a, b) => depth(b.at) - depth(a.at));
  const draw = (above: boolean) => sorted.filter((p) => p.above === above).map((p, i) => {
    const [x, y] = project(p.at);
    const style = { fill: p.pass ? "var(--accent)" : "var(--chart-2)", stroke: "var(--card)", strokeWidth: 0.8 };
    return p.pass ? <path key={i} d={`M ${x} ${round(y - 5.6)} l 5.2 9.4 h -10.4 z`} {...style} /> : <circle key={i} cx={x} cy={y} r={4.5} {...style} />;
  });

  // Label the floor edges nearest the reader and the leftmost upright edge.
  const nearY = cy > 0 ? -1 : 1, nearX = sy > 0 ? -1 : 1;
  const upright = SIDES.flatMap((a) => SIDES.map((b) => [a, b])).sort((p, q) => project([p[0], p[1], 0])[0] - project([q[0], q[1], 0])[0])[0];
  const floor = project([0, 0, -1]);
  const label = (at: Vec, text: string, push: number) => {
    const [x, y] = project(at);
    const dx = x - floor[0], dy = y - floor[1], len = Math.sqrt(dx * dx + dy * dy) || 1;
    return <text x={round(x + (dx / len) * push)} y={round(y + (dy / len) * push * 0.6 + 14)} textAnchor={dx < -30 ? "end" : dx > 30 ? "start" : "middle"}>{text}</text>;
  };
  const [ux] = project([upright[0], upright[1], 0]);

  return (
    <div className="power power-lg" ref={ref}>
      <div className="power-controls">
        <label htmlFor={id} className="power-label">Rotate</label>
        <input id={id} type="range" min={-180} max={180} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
      </div>
      <svg
        viewBox="0 10 640 430"
        role="img"
        aria-label="A box with hours studied pointing up, and classes missed and hours of sleep along the floor. A flat tilted plane cuts through it. Most students above the plane passed and most below it failed. The plane is higher for students who missed more classes and slept less."
        style={{ cursor: "grab", touchAction: "pan-y" }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, turn, tilt }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const next = d.turn - (e.clientX - d.x) * 0.5;
          setTurn(Math.round(((((next + 180) % 360) + 360) % 360) - 180));
          setTilt(Math.min(Math.max(d.tilt + (e.clientY - d.y) * 0.3, 0), 30));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        {EDGES.map(([a, b], i) => {
          const [p, q] = [project(a), project(b)];
          return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="var(--chart-axis)" />;
        })}
        {draw(!viewerAbove)}
        <path d={`M ${PLANE.map((p) => project(p).join(" ")).join(" L ")} Z`} fill="var(--text)" fillOpacity={0.16} stroke="var(--text)" strokeWidth={1.5} strokeLinejoin="round" />
        {draw(viewerAbove)}
        <g className="power-axis">
          {label([0, nearY, -1], "classes missed", 14)}
          {label([nearX, 0, -1], "hours of sleep", 14)}
          <text x={ux - 10} y={project([upright[0], upright[1], 1])[1] + 4} textAnchor="end">{HOURS[1]}</text>
          <text x={ux - 10} y={project([upright[0], upright[1], 0])[1] + 4} textAnchor="end">hours</text>
          <text x={ux - 10} y={project([upright[0], upright[1], -1])[1] + 4} textAnchor="end">{HOURS[0]}</text>
        </g>
      </svg>
      <div className="power-foot chart-key">
        <span><i style={{ background: "var(--accent)" }} />Passed</span>
        <span><i style={{ background: "var(--chart-2)", borderRadius: "50%" }} />Failed</span>
        <button type="button" className="power-replay" onClick={() => { setTurn(REST); setTilt(18); play(); }}>Replay</button>
      </div>
    </div>
  );
}

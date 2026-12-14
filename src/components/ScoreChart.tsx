"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { scoreLabel } from "@/lib/domain/score";
import { formatDateTime } from "@/lib/domain/time";

const H = 240, PAD = { l: 64, r: 12, t: 12, b: 26 };

/** Courbe du score absolu (en escalier : les LP bougent par sauts). Survol / clavier = repère + valeur. */
export function ScoreChart({ points, color, startMs, endMs, nowMs }: { points: { t: number; score: number }[]; color: string; startMs: number; endMs: number; nowMs: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [W, setW] = useState(640);
  const svg = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Le repère SVG suit la largeur réelle : le texte garde sa taille sur téléphone.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const xEnd = Math.min(endMs, nowMs);
  const model = useMemo(() => {
    if (points.length === 0) return null;
    const scores = points.map((p) => p.score);
    const lo = Math.floor((Math.min(...scores) - 30) / 100) * 100;
    const hi = Math.ceil((Math.max(...scores) + 30) / 100) * 100;
    const x = (t: number) => PAD.l + ((t - startMs) / Math.max(1, xEnd - startMs)) * (W - PAD.l - PAD.r);
    const y = (s: number) => PAD.t + (1 - (s - lo) / Math.max(1, hi - lo)) * (H - PAD.t - PAD.b);
    let d = "";
    points.forEach((p, i) => {
      d += i === 0 ? `M${x(p.t)},${y(p.score)}` : `H${x(p.t)}V${y(p.score)}`;
    });
    d += `H${x(xEnd)}`;
    const step = hi - lo > 800 ? 400 : hi - lo > 400 ? 200 : 100;
    const ticks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
    const days: number[] = [];
    for (let t = startMs; t <= xEnd; t += 86400_000) days.push(t);
    return { x, y, d, ticks, days };
  }, [points, startMs, xEnd, W]);

  if (!model) return <p className="muted">Pas encore de rang classé : la courbe apparaîtra après les placements.</p>;
  const { x, y, d, ticks, days } = model;
  const h = hover !== null ? points[hover] : null;

  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const t = startMs + (((e.clientX - r.left) / r.width) * W - PAD.l) / (W - PAD.l - PAD.r) * (xEnd - startMs);
    let idx = 0;
    points.forEach((p, i) => { if (p.t <= t) idx = i; });
    setHover(idx);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") setHover((v) => Math.min(points.length - 1, (v ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHover((v) => Math.max(0, (v ?? points.length) - 1));
    else return;
    e.preventDefault();
  };

  return (
    <div ref={box} style={{ position: "relative" }}>
      <svg
        ref={svg}
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        style={{ height: H }}
        preserveAspectRatio="none"
        role="img"
        tabIndex={0}
        aria-label={`Courbe du score : de ${points[0].score} à ${points.at(-1)!.score} points. Flèches gauche/droite pour parcourir.`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        <g className="grid">
          {ticks.map((v) => <line key={v} x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} />)}
        </g>
        <g className="axis">
          {ticks.map((v) => (
            <text key={v} x={PAD.l - 8} y={y(v) + 4} textAnchor="end">{scoreLabel(v).split(" · ")[0]}</text>
          ))}
          {days.map((t, i) => (
            <text key={t} x={x(t)} y={H - 6} textAnchor={i === 0 ? "start" : "middle"}>J{i + 1}</text>
          ))}
        </g>
        <path className="series" d={d} stroke={color} />
        <circle cx={x(points.at(-1)!.t)} cy={y(points.at(-1)!.score)} r={4} fill={color} stroke="var(--glass-opaque)" strokeWidth={2} />
        {h && (
          <g aria-hidden="true">
            <line x1={x(h.t)} x2={x(h.t)} y1={PAD.t} y2={H - PAD.b} stroke="var(--muted)" strokeDasharray="3 3" />
            <circle cx={x(h.t)} cy={y(h.score)} r={5} fill={color} stroke="var(--glass-opaque)" strokeWidth={2} />
          </g>
        )}
        <rect x={PAD.l} y={PAD.t} width={W - PAD.l - PAD.r} height={H - PAD.t - PAD.b} fill="transparent" />
      </svg>
      {h && (
        <div
          role="status"
          className="chart-tip"
          style={{ left: `${Math.min(80, Math.max(8, (x(h.t) / W) * 100))}%`, top: `${(y(h.score) / H) * 100}%` }}
        >
          <strong className="num">{h.score} pts</strong>
          <span>{scoreLabel(h.score)}</span>
          <span className="muted">{formatDateTime(new Date(h.t).toISOString())}</span>
        </div>
      )}
    </div>
  );
}

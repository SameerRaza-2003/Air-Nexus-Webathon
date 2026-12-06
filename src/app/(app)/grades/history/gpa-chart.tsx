"use client";

import { useState } from "react";

type Point = { term: string; number: number | null; sgpa: number | null; cgpa: number | null };

// Validated pair (light surface #fbf9f5): CVD ΔE 21.9, both ≥ 3:1 contrast.
const SGPA = "#c27a2c";
const CGPA = "#3b6fb0";

const W = 640;
const H = 260;
const PAD = { top: 16, right: 92, bottom: 40, left: 40 };

/** SGPA and CGPA per semester on one 4.0 scale, with a crosshair tooltip. */
export function GpaChart({ points }: { points: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const values = points.flatMap((p) => [p.sgpa, p.cgpa]).filter((v): v is number => v != null);
  const lo = Math.max(0, Math.min(2.5, Math.floor((Math.min(...values) - 0.25) * 2) / 2));
  const ticks = Array.from({ length: Math.round((4 - lo) / 0.5) + 1 }, (_, i) => lo + i * 0.5);

  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (4 - lo)) * ih;
  const path = (key: "sgpa" | "cgpa") =>
    points
      .map((p, i) => (p[key] == null ? null : `${x(i)},${y(p[key]!)}`))
      .filter(Boolean)
      .map((pt, i) => `${i ? "L" : "M"}${pt}`)
      .join(" ");

  const last = points.length - 1;
  const endLabels = (["cgpa", "sgpa"] as const)
    .map((k) => ({ k, v: points[last][k] }))
    .filter((e): e is { k: "sgpa" | "cgpa"; v: number } => e.v != null)
    .map((e) => ({ ...e, y: y(e.v) }));
  // Keep the two end labels from overlapping.
  if (endLabels.length === 2 && Math.abs(endLabels[0].y - endLabels[1].y) < 16) {
    const mid = (endLabels[0].y + endLabels[1].y) / 2;
    const [hi, lo2] = endLabels[0].y < endLabels[1].y ? [endLabels[0], endLabels[1]] : [endLabels[1], endLabels[0]];
    hi.y = mid - 8;
    lo2.y = mid + 8;
  }

  const hp = hover != null ? points[hover] : null;

  return (
    <figure className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[13px] text-ink-2" aria-hidden>
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full" style={{ background: SGPA }} /> SGPA (that semester)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full" style={{ background: CGPA }} /> CGPA (running total)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`SGPA and CGPA over ${points.length} semesters. Latest CGPA ${points[last].cgpa?.toFixed(2) ?? "unknown"}.`}
        onMouseLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--color-rule-2)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 font-mono text-[11px]">
              {t.toFixed(1)}
            </text>
          </g>
        ))}
        {points.map((p, i) => (
          <text key={p.term} x={x(i)} y={H - PAD.bottom + 20} textAnchor="middle" className="fill-ink-3 font-mono text-[11px]">
            {p.number != null ? `S${p.number}` : p.term}
          </text>
        ))}

        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--color-ink-3)" strokeWidth={1} />}

        {(
          [
            ["sgpa", SGPA],
            ["cgpa", CGPA],
          ] as const
        ).map(([k, color]) => (
          <g key={k}>
            <path d={path(k)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) =>
              p[k] == null ? null : (
                <circle key={i} cx={x(i)} cy={y(p[k]!)} r={hover === i || i === last ? 5 : 4} fill={color} stroke="var(--color-sheet)" strokeWidth={2} />
              ),
            )}
          </g>
        ))}

        {endLabels.map((e) => (
          <text key={e.k} x={x(last) + 12} y={e.y} dy="0.32em" className="fill-ink-2 text-[12px]">
            {e.k.toUpperCase()} <tspan className="fill-ink font-mono font-semibold">{e.v.toFixed(2)}</tspan>
          </text>
        ))}

        {points.map((p, i) => {
          const half = points.length === 1 ? iw / 2 : iw / (points.length - 1) / 2;
          return (
            <rect
              key={p.term}
              x={x(i) - half}
              y={PAD.top}
              width={half * 2}
              height={ih}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              tabIndex={0}
              aria-label={`${p.term}: SGPA ${p.sgpa?.toFixed(2) ?? "—"}, CGPA ${p.cgpa?.toFixed(2) ?? "—"}`}
            />
          );
        })}
      </svg>

      {hp && hover != null && (
        <div
          className="pointer-events-none absolute top-10 z-10 min-w-36 rounded-md border border-rule bg-sheet px-3 py-2 text-[12px] shadow-md"
          style={{
            left: `${(x(hover) / W) * 100}%`,
            transform: x(hover) > W / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
          }}
        >
          <p className="mb-1 font-medium text-ink">
            {hp.number != null && `Semester ${hp.number} · `}
            {hp.term}
          </p>
          <p className="flex items-center justify-between gap-4 text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: SGPA }} /> SGPA
            </span>
            <span className="num text-ink">{hp.sgpa?.toFixed(2) ?? "—"}</span>
          </p>
          <p className="flex items-center justify-between gap-4 text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: CGPA }} /> CGPA
            </span>
            <span className="num text-ink">{hp.cgpa?.toFixed(2) ?? "—"}</span>
          </p>
        </div>
      )}
    </figure>
  );
}

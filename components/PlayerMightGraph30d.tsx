"use client";

import React from "react";

export type MightSnapshotPoint = {
  snapshot_date: string;
  might: number;
  kills?: number;
};

function fmt(n: number) {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
}

export function PlayerMightGraph30d({ points }: { points: MightSnapshotPoint[] }) {
  if (!points || points.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-[#220d1c] border border-[#5c274e] text-xs text-[#e4c7dc]">
        No 30-day might snapshots recorded yet for this player. Snapshots are saved automatically during syncs.
      </div>
    );
  }

  const w = 600;
  const h = 150;
  const px = 14;
  const py = 18;

  const vals = points.map((p) => Number(p.might));
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = maxVal - minVal || 1;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? w / 2
        : px + (idx / (points.length - 1)) * (w - px * 2);
    const y = h - py - ((Number(p.might) - minVal) / span) * (h - py * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const netDelta = vals[vals.length - 1] - vals[0];

  return (
    <div className="p-4 rounded-xl bg-[#220d1c] border border-[#5c274e] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold uppercase text-[#f9a8d4]">
          30-Day Might Trend ({points.length} {points.length === 1 ? "snapshot" : "snapshots"})
        </span>
        <span className={netDelta >= 0 ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>
          {netDelta >= 0 ? "+" : ""}
          {fmt(netDelta)} over window
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible">
        <line
          x1={px}
          y1={h - py}
          x2={w - px}
          y2={h - py}
          stroke="#5c274e"
          strokeWidth="1"
        />
        <polyline
          fill="none"
          stroke="#f472b6"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={coords.join(" ")}
        />
      </svg>

      <div className="flex justify-between text-[11px] text-[#e4c7dc]">
        <span>{points[0].snapshot_date}</span>
        <span>
          Low: {fmt(minVal)} · High: {fmt(maxVal)}
        </span>
        <span>{points[points.length - 1].snapshot_date}</span>
      </div>
    </div>
  );
}

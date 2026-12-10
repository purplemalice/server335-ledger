"use client";

import React, { useEffect, useState } from "react";

const SERVER_TIME_OFFSET_HOURS = -2;

function formatServerClock(nowMs: number): string {
  const shifted = new Date(nowMs + SERVER_TIME_OFFSET_HOURS * 60 * 60 * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  const ss = String(shifted.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss} ST`;
}

export function ServerTimeClock() {
  const [label, setLabel] = useState<string>(() => formatServerClock(Date.now()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setLabel(formatServerClock(Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span
      title="Server Time (UTC-2)"
      className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#6b305b] font-mono text-xs font-semibold text-[#f9a8d4] tabular-nums"
    >
      {label}
    </span>
  );
}

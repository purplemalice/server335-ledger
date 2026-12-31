"use client";

import { useState } from "react";

function formatCompact(n: number): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
}

type RosterItem = {
  playerId: string;
  name: string;
  might: number;
  kills: number;
  castleLevel: number | null;
  mightDelta: number;
  killsDelta: number;
  kvkInnerTime: string;
  kvkTotalTime: string;
  badge?: { label: string; tone: "emerald" | "amber" };
};

type ChangeItem = {
  playerId: string;
  name: string;
  might: number;
  castleLevel: number | null;
  kind: "new" | "from" | "left" | "to";
  otherTag?: string;
};

export default function AllianceTabs({
  tag,
  roster,
  gained,
  lost,
}: {
  tag: string;
  roster: RosterItem[];
  gained: ChangeItem[];
  lost: ChangeItem[];
}) {
  const [tab, setTab] = useState<"roster" | "movement">("roster");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
        <button
          type="button"
          onClick={() => setTab("roster")}
          className={`rounded-lg px-3.5 py-1.5 text-sm font-medium ${
            tab === "roster"
              ? "bg-amber-400/15 text-amber-300 border border-amber-400/40"
              : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
          }`}
        >
          Roster &amp; Might ({roster.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("movement")}
          className={`rounded-lg px-3.5 py-1.5 text-sm font-medium ${
            tab === "movement"
              ? "bg-amber-400/15 text-amber-300 border border-amber-400/40"
              : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
          }`}
        >
          Joined / Left{" "}
          <span className="ml-1 text-xs">
            <span className="text-emerald-400">+{gained.length}</span>
            <span className="text-zinc-500"> / </span>
            <span className="text-rose-400">-{lost.length}</span>
          </span>
        </button>
      </div>

      {tab === "roster" && (
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Player</th>
                <th className="px-4 py-3 text-right">Lv</th>
                <th className="px-4 py-3 text-right">Might</th>
                <th className="px-4 py-3 text-right">Kills</th>
                <th className="px-4 py-3 text-right">KvK Inner</th>
                <th className="px-4 py-3 text-right">KvK Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {roster.map((p) => (
                <tr key={p.playerId} className="hover:bg-zinc-800/40">
                  <td className="px-4 py-2.5 font-medium">
                    <span>{p.name}</span>
                    {p.badge && (
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          p.badge.tone === "emerald"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {p.badge.label}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">{p.castleLevel ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right font-medium text-white">
                    {formatCompact(p.might)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-amber-300">
                    {formatCompact(p.kills)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-zinc-300">{p.kvkInnerTime}</td>
                  <td className="px-4 py-2.5 text-right text-zinc-400">{p.kvkTotalTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "movement" && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/20 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-emerald-400">
              Joined [{tag}] ({gained.length})
            </h2>
            {gained.length === 0 ? (
              <p className="text-xs text-zinc-500">No new members this event.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/70 text-xs">
                {gained.map((p) => (
                  <div key={p.playerId} className="flex justify-between py-1.5">
                    <span className="font-medium text-zinc-200">{p.name}</span>
                    <span className="text-zinc-400">
                      {p.kind === "new" ? "NEW to S335" : `from [${p.otherTag}]`} ·{" "}
                      {formatCompact(p.might)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-rose-500/20 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-rose-400">
              Left [{tag}] ({lost.length})
            </h2>
            {lost.length === 0 ? (
              <p className="text-xs text-zinc-500">No members left this event.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/70 text-xs">
                {lost.map((p) => (
                  <div key={p.playerId} className="flex justify-between py-1.5">
                    <span className="font-medium text-zinc-200">{p.name}</span>
                    <span className="text-zinc-400">
                      {p.kind === "left" ? "LEFT S335" : `to [${p.otherTag}]`} ·{" "}
                      {formatCompact(p.might)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

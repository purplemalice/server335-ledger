// app/alliances/[tag]/page.tsx
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function formatDuration(sec: number) {
  if (sec <= 0) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatTag(tag: string) {
  return !tag || tag === "No alliance" ? "No alliance" : `[${tag}]`;
}

type PlayerRow = {
  day: string;
  uid: number;
  name: string;
  alliance_id: number;
  alliance_tag: string;
  sanctuary_lv: number;
  inner_seconds: number;
  outer_seconds: number;
  total_seconds: number;
  entered_inner: boolean;
};

export default async function AlliancePage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag: rawTag } = await params;
  const tag = decodeURIComponent(rawTag);

  const { data: battles } = await supabase
    .from("kvk_battles")
    .select("*")
    .order("day", { ascending: false });

  const battleList = battles ?? [];
  const latestBattle = battleList[0];
  const prevBattle = battleList[1];

  if (!latestBattle) {
    return (
      <main className="mx-auto max-w-6xl p-6 space-y-4">
        <Link href="/kvk" className="text-xs text-amber-300 hover:underline">
          ← Back to KvK
        </Link>
        <h1 className="text-2xl font-bold">{formatTag(tag)}</h1>
        <p className="text-zinc-400">No KvK battles synced yet.</p>
      </main>
    );
  }

  // Latest battle players (whole server, so we can track transfers too)
  const { data: latestRows } = await supabase
    .from("kvk_player_contributions")
    .select("*")
    .eq("day", latestBattle.day)
    .order("inner_seconds", { ascending: false })
    .order("total_seconds", { ascending: false });

  const currAll = ((latestRows ?? []) as PlayerRow[]).filter(
    (p) => (p.total_seconds ?? 0) > 0
  );
  const roster = currAll.filter((p) => (p.alliance_tag || "No alliance") === tag);

  // Previous battle players for gained / lost funnel
  let prevAll: PlayerRow[] = [];
  if (prevBattle) {
    const { data: prevRows } = await supabase
      .from("kvk_player_contributions")
      .select("*")
      .eq("day", prevBattle.day);
    prevAll = ((prevRows ?? []) as PlayerRow[]).filter(
      (p) => (p.total_seconds ?? 0) > 0
    );
  }

  const prevByUid = new Map<number, PlayerRow>(prevAll.map((p) => [p.uid, p]));
  const currByUid = new Map<number, PlayerRow>(currAll.map((p) => [p.uid, p]));

  type ChangeEntry = {
    uid: number;
    name: string;
    sanctuary_lv: number;
    kind: "new" | "from" | "left" | "to";
    otherTag?: string;
  };

  const gained: ChangeEntry[] = [];
  const lost: ChangeEntry[] = [];
  const badgeMap = new Map<number, { label: string; tone: "emerald" | "amber" }>();

  if (prevBattle) {
    for (const p of roster) {
      const prev = prevByUid.get(p.uid);
      if (!prev) {
        gained.push({
          uid: p.uid,
          name: p.name,
          sanctuary_lv: p.sanctuary_lv,
          kind: "new",
        });
        badgeMap.set(p.uid, { label: "NEW", tone: "emerald" });
      } else {
        const prevTag = prev.alliance_tag || "No alliance";
        if (prevTag !== tag) {
          gained.push({
            uid: p.uid,
            name: p.name,
            sanctuary_lv: p.sanctuary_lv,
            kind: "from",
            otherTag: prevTag,
          });
          badgeMap.set(p.uid, {
            label: `from ${formatTag(prevTag)}`,
            tone: "amber",
          });
        }
      }
    }

    for (const prev of prevAll) {
      if ((prev.alliance_tag || "No alliance") === tag) {
        const curr = currByUid.get(prev.uid);
        if (!curr) {
          lost.push({
            uid: prev.uid,
            name: prev.name,
            sanctuary_lv: prev.sanctuary_lv,
            kind: "left",
          });
        } else {
          const currTag = curr.alliance_tag || "No alliance";
          if (currTag !== tag) {
            lost.push({
              uid: prev.uid,
              name: prev.name,
              sanctuary_lv: prev.sanctuary_lv,
              kind: "to",
              otherTag: currTag,
            });
          }
        }
      }
    }
  }

  const totalInner = roster.reduce((s, p) => s + (p.inner_seconds ?? 0), 0);
  const totalTime = roster.reduce((s, p) => s + (p.total_seconds ?? 0), 0);
  const innerCount = roster.filter((p) => p.entered_inner).length;
  const avgLv =
    roster.length > 0
      ? (roster.reduce((s, p) => s + (p.sanctuary_lv ?? 0), 0) / roster.length).toFixed(1)
      : "—";

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/kvk" className="text-xs text-amber-300 hover:underline">
            ← Back to KvK
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {formatTag(tag)} · Server 335
          </h1>
          <p className="text-sm text-zinc-400">
            Latest KvK roster &amp; weekly movement ({latestBattle.day}
            {prevBattle ? ` vs ${prevBattle.day}` : ""})
          </p>
        </div>
      </div>

      {/* Summary Stats */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 grid gap-4 md:grid-cols-4">
        <div>
          <p className="text-xs uppercase text-zinc-400">Active Players</p>
          <p className="text-lg font-semibold">{roster.length}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Entered Inner Ring</p>
          <p className="text-lg font-semibold">{innerCount}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Inner / Total Time</p>
          <p className="text-lg font-semibold text-amber-300">
            {formatDuration(totalInner)}{" "}
            <span className="text-zinc-400 font-normal text-sm">
              / {formatDuration(totalTime)}
            </span>
          </p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Avg Sanctuary Lv</p>
          <p className="text-lg font-semibold">{avgLv}</p>
        </div>
      </section>

      {/* Weekly Gained / Lost Funnel */}
      {prevBattle && (
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/20 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-emerald-400">
              Gained vs {prevBattle.day} ({gained.length})
            </h2>
            {gained.length === 0 ? (
              <p className="text-xs text-zinc-500">No players gained this week.</p>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-zinc-800/70 text-xs">
                {gained.map((p) => (
                  <div key={p.uid} className="flex justify-between py-1.5">
                    <span className="font-medium text-zinc-200">{p.name}</span>
                    <span className="text-zinc-400">
                      {p.kind === "new" ? "NEW to S335" : `from ${formatTag(p.otherTag ?? "")}`} · Lv {p.sanctuary_lv}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-rose-500/20 bg-zinc-900/60 p-4 space-y-2">
            <h2 className="text-sm font-semibold text-rose-400">
              Lost vs {prevBattle.day} ({lost.length})
            </h2>
            {lost.length === 0 ? (
              <p className="text-xs text-zinc-500">No players lost this week.</p>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-zinc-800/70 text-xs">
                {lost.map((p) => (
                  <div key={p.uid} className="flex justify-between py-1.5">
                    <span className="font-medium text-zinc-200">{p.name}</span>
                    <span className="text-zinc-400">
                      {p.kind === "left" ? "LEFT S335" : `to ${formatTag(p.otherTag ?? "")}`} · Lv {p.sanctuary_lv}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Roster Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          {formatTag(tag)} Roster ({roster.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Player</th>
                <th className="px-4 py-3 text-right">Lv</th>
                <th className="px-4 py-3 text-right">Inner Time</th>
                <th className="px-4 py-3 text-right">Outer Time</th>
                <th className="px-4 py-3 text-right">Total Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {roster.map((p) => {
                const badge = badgeMap.get(p.uid);
                return (
                  <tr key={p.uid} className="hover:bg-zinc-800/40">
                    <td className="px-4 py-2.5 font-medium">
                      <span>{p.name}</span>
                      {badge && (
                        <span
                          className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            badge.tone === "emerald"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">{p.sanctuary_lv}</td>
                    <td className="px-4 py-2.5 text-right text-amber-300">
                      {formatDuration(p.inner_seconds)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatDuration(p.outer_seconds)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatDuration(p.total_seconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

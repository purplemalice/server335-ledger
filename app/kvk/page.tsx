// app/kvk/page.tsx
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import KvkImportForm from "@/components/KvkImportForm";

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

type SearchParams = {
  day?: string;
  alliance?: string;
};

export default async function KvkPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  const { data: battles } = await supabase
    .from("kvk_battles")
    .select("*")
    .order("day", { ascending: false });

  const battleList = battles ?? [];
  const activeDay = params.day ?? battleList[0]?.day;
  const activeBattle = battleList.find((b) => b.day === activeDay) ?? battleList[0];

  if (!activeBattle) {
    return (
      <main className="mx-auto max-w-6xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">Server 335 · Kingdom War (KvK)</h1>
          <KvkImportForm />
        </div>
        <p className="text-zinc-400">
          No KvK battles synced yet. Use <strong>Admin Import</strong> above to paste your
          battle JSON.
        </p>
      </main>
    );
  }

  const { data: playerRows } = await supabase
    .from("kvk_player_contributions")
    .select("*")
    .eq("day", activeBattle.day)
    .order("inner_seconds", { ascending: false })
    .order("total_seconds", { ascending: false });

  const allPlayers = (playerRows ?? []).filter((p) => (p.total_seconds ?? 0) > 0);

  // Roll up alliance leaderboard from stored player rows
  const allianceMap = new Map<
    string,
    {
      tag: string;
      players: number;
      innerPlayers: number;
      innerSeconds: number;
      outerSeconds: number;
      lvSum: number;
    }
  >();

  let totalServerSeconds = 0;

  for (const p of allPlayers) {
    totalServerSeconds += p.total_seconds ?? 0;
    const tag = p.alliance_tag || "No alliance";
    const entry = allianceMap.get(tag) ?? {
      tag,
      players: 0,
      innerPlayers: 0,
      innerSeconds: 0,
      outerSeconds: 0,
      lvSum: 0,
    };
    entry.players += 1;
    if (p.entered_inner) entry.innerPlayers += 1;
    entry.innerSeconds += p.inner_seconds ?? 0;
    entry.outerSeconds += p.outer_seconds ?? 0;
    entry.lvSum += p.sanctuary_lv ?? 0;
    allianceMap.set(tag, entry);
  }

  const alliances = Array.from(allianceMap.values())
    .map((a) => ({
      ...a,
      totalSeconds: a.innerSeconds + a.outerSeconds,
      avgLv: (a.lvSum / a.players).toFixed(1),
      sharePct:
        totalServerSeconds > 0
          ? (((a.innerSeconds + a.outerSeconds) / totalServerSeconds) * 100).toFixed(1)
          : "0.0",
    }))
    .sort((a, b) => b.innerSeconds - a.innerSeconds || b.players - a.players);

  const selectedAlliance = params.alliance ?? "";
  const filteredPlayers = selectedAlliance
    ? allPlayers.filter((p) => p.alliance_tag === selectedAlliance)
    : allPlayers;

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Server 335 · Kingdom War (KvK)
          </h1>
          <p className="text-sm text-zinc-400">
            Alliance &amp; player war-zone contributions synced from Last Asylum Tracker.
          </p>
        </div>

        {/* Date Selector */}
        <div className="flex flex-wrap gap-2">
          {battleList.map((b) => (
            <Link
              key={b.day}
              href={`/kvk?day=${b.day}`}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                b.day === activeBattle.day
                  ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {b.day}
            </Link>
          ))}
        </div>
      </div>

      {/* Password-gated Admin JSON Import */}
      <KvkImportForm />

      {/* Battle Summary Card */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 grid gap-4 md:grid-cols-4">
        <div>
          <p className="text-xs uppercase text-zinc-400">Matchup</p>
          <p className="text-lg font-semibold">
            S{activeBattle.attacker_server} (ATK) vs S{activeBattle.host_server} (DEF)
          </p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Winner</p>
          <p className="text-lg font-semibold text-amber-300">
            S{activeBattle.winner_server}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">S335 Participants</p>
          <p className="text-lg font-semibold">{allPlayers.length}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Entered Inner Ring</p>
          <p className="text-lg font-semibold">{activeBattle.total_inner_players}</p>
        </div>
      </section>

      {/* Alliance Contribution Leaderboard */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">S335 Alliance Contributions</h2>
          {selectedAlliance && (
            <Link
              href={`/kvk?day=${activeBattle.day}`}
              className="text-xs text-amber-300 hover:underline"
            >
              Clear filter ([{selectedAlliance}])
            </Link>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Alliance</th>
                <th className="px-4 py-3 text-right">Players</th>
                <th className="px-4 py-3 text-right">Inner Ring</th>
                <th className="px-4 py-3 text-right">Inner Time</th>
                <th className="px-4 py-3 text-right">Total Time</th>
                <th className="px-4 py-3 text-right">Avg Lv</th>
                <th className="px-4 py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {alliances.map((a) => (
                <tr
                  key={a.tag}
                  className={
                    selectedAlliance === a.tag ? "bg-amber-400/10" : "hover:bg-zinc-800/40"
                  }
                >
                  <td className="px-4 py-2.5 font-medium">
                    <Link
                      href={`/kvk?day=${activeBattle.day}&alliance=${encodeURIComponent(a.tag)}`}
                      className="hover:underline"
                    >
                      {a.tag === "No alliance" ? a.tag : `[${a.tag}]`}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-right">{a.players}</td>
                  <td className="px-4 py-2.5 text-right">{a.innerPlayers}</td>
                  <td className="px-4 py-2.5 text-right text-amber-300">
                    {formatDuration(a.innerSeconds)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {formatDuration(a.totalSeconds)}
                  </td>
                  <td className="px-4 py-2.5 text-right">{a.avgLv}</td>
                  <td className="px-4 py-2.5 text-right">{a.sharePct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Player Contributions Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          Player Contributions{" "}
          {selectedAlliance ? `— [${selectedAlliance}]` : `(${filteredPlayers.length})`}
        </h2>

        <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/60">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-4 py-3 text-left">Player</th>
                <th className="px-4 py-3 text-left">Alliance</th>
                <th className="px-4 py-3 text-right">Lv</th>
                <th className="px-4 py-3 text-right">Inner Time</th>
                <th className="px-4 py-3 text-right">Outer Time</th>
                <th className="px-4 py-3 text-right">Total Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {filteredPlayers.map((p) => (
                <tr key={p.uid} className="hover:bg-zinc-800/40">
                  <td className="px-4 py-2.5 font-medium">{p.name}</td>
                  <td className="px-4 py-2.5 text-zinc-300">
                    {p.alliance_tag === "No alliance" ? p.alliance_tag : `[${p.alliance_tag}]`}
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
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

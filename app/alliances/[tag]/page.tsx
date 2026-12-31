// app/alliances/[tag]/page.tsx
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import AllianceTabs from "@/components/AllianceTabs";

export const dynamic = "force-dynamic";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

function formatCompact(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatDuration(sec: number) {
  if (sec <= 0) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

type Reading = {
  playerId: string;
  playerName: string;
  allianceId: string;
  allianceName: string;
  might: number;
  kills: number;
  castleLevel: number | null;
};

export default async function AlliancePage({
  params,
}: {
  params: Promise<{ tag: string }>;
}) {
  const { tag: rawTag } = await params;
  const tag = decodeURIComponent(rawTag);

  const supabase = createClient(
    cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  );

  // 1. Load latest Server 335 event + its snapshots
  const { data: events } = await supabase
    .from("events")
    .select("id, name")
    .eq("server_id", 335)
    .order("id", { ascending: false });

  const { data: allSnapshotsRaw } = await supabase
    .from("snapshots")
    .select("id, event_id, label, captured_at")
    .or("label.is.null,label.not.like.officer:%")
    .order("id", { ascending: true });

  const allSnapshots = allSnapshotsRaw ?? [];
  const activeEvent =
    (events ?? []).find((ev) =>
      allSnapshots.some((s) => s.event_id === ev.id)
    ) ?? events?.[0];

  const eventSnaps = activeEvent
    ? allSnapshots.filter((s) => s.event_id === activeEvent.id)
    : [];

  let startMembers: Reading[] = [];
  let endMembers: Reading[] = [];

  if (eventSnaps.length > 0) {
    const snapIds = eventSnaps.map((s) => s.id);
    const allRows: Record<string, unknown>[] = [];
    let pageFrom = 0;
    const pageSize = 1000;
    while (true) {
      const { data: pageData, error } = await supabase
        .from("member_readings")
        .select("*")
        .in("snapshot_id", snapIds)
        .order("id", { ascending: true })
        .range(pageFrom, pageFrom + pageSize - 1);
      if (error || !pageData || pageData.length === 0) break;
      allRows.push(...pageData);
      if (pageData.length < pageSize) break;
      pageFrom += pageSize;
    }

    const rowsBySnap = new Map<number, Reading[]>();
    for (const r of allRows) {
      const sid = Number(r.snapshot_id);
      if (!rowsBySnap.has(sid)) rowsBySnap.set(sid, []);
      rowsBySnap.get(sid)!.push({
        playerId: String(r.player_id),
        playerName: String(r.player_name),
        allianceId: String(r.alliance_id),
        allianceName: String(r.alliance_name),
        might: Number(r.might),
        kills: Number(r.kills),
        castleLevel: r.castle_level ? Number(r.castle_level) : null,
      });
    }

    const startSnap = eventSnaps.find((s) => s.label === "start") || eventSnaps[0];
    startMembers = rowsBySnap.get(startSnap.id) ?? [];

    const latestByPlayer = new Map<string, Reading>();
    for (const s of eventSnaps) {
      for (const m of rowsBySnap.get(s.id) ?? []) {
        if (m.might > 0) latestByPlayer.set(m.playerId, m);
      }
    }
    endMembers = Array.from(latestByPlayer.values());
  }

  // Filter to this alliance
  const startRoster = startMembers.filter((m) => m.allianceId === tag);
  const currRoster = endMembers
    .filter((m) => m.allianceId === tag)
    .sort((a, b) => b.might - a.might);

  const allianceName =
    currRoster[0]?.allianceName || startRoster[0]?.allianceName || tag;

  // Compute Joined / Left vs start snapshot (across whole server to show transfers)
  const startById = new Map<string, Reading>(startMembers.map((m) => [m.playerId, m]));
  const endById = new Map<string, Reading>(endMembers.map((m) => [m.playerId, m]));

  const gained: {
    playerId: string;
    name: string;
    might: number;
    castleLevel: number | null;
    kind: "new" | "from";
    otherTag?: string;
  }[] = [];

  const lost: {
    playerId: string;
    name: string;
    might: number;
    castleLevel: number | null;
    kind: "left" | "to";
    otherTag?: string;
  }[] = [];

  for (const m of currRoster) {
    const prev = startById.get(m.playerId);
    if (!prev) {
      gained.push({
        playerId: m.playerId,
        name: m.playerName,
        might: m.might,
        castleLevel: m.castleLevel,
        kind: "new",
      });
    } else if (prev.allianceId !== tag) {
      gained.push({
        playerId: m.playerId,
        name: m.playerName,
        might: m.might,
        castleLevel: m.castleLevel,
        kind: "from",
        otherTag: prev.allianceId,
      });
    }
  }

  for (const prev of startRoster) {
    const curr = endById.get(prev.playerId);
    if (!curr) {
      lost.push({
        playerId: prev.playerId,
        name: prev.playerName,
        might: prev.might,
        castleLevel: prev.castleLevel,
        kind: "left",
      });
    } else if (curr.allianceId !== tag) {
      lost.push({
        playerId: prev.playerId,
        name: prev.playerName,
        might: prev.might,
        castleLevel: prev.castleLevel,
        kind: "to",
        otherTag: curr.allianceId,
      });
    }
  }

  const totalMight = currRoster.reduce((s, m) => s + m.might, 0);
  const totalKills = currRoster.reduce((s, m) => s + m.kills, 0);

  // Also load latest KvK data for this alliance
  const { data: battles } = await supabase
    .from("kvk_battles")
    .select("day")
    .order("day", { ascending: false })
    .limit(1);
  const latestKvkDay = battles?.[0]?.day;

  let kvkRows: {
    uid: number;
    name: string;
    sanctuary_lv: number;
    inner_seconds: number;
    outer_seconds: number;
    total_seconds: number;
  }[] = [];

  if (latestKvkDay) {
    const { data } = await supabase
      .from("kvk_player_contributions")
      .select("*")
      .eq("day", latestKvkDay)
      .eq("alliance_tag", tag)
      .order("inner_seconds", { ascending: false });
    kvkRows = (data ?? []).filter((p) => (p.total_seconds ?? 0) > 0);
  }

  const kvkByName = new Map(kvkRows.map((p) => [p.name.toLowerCase(), p]));

  const rosterData = currRoster.map((m) => {
    const prev = startById.get(m.playerId);
    let badge: { label: string; tone: "emerald" | "amber" } | undefined;
    if (!prev) {
      badge = { label: "NEW", tone: "emerald" };
    } else if (prev.allianceId !== tag) {
      badge = { label: `from [${prev.allianceId}]`, tone: "amber" };
    }
    const kvk = kvkByName.get(m.playerName.toLowerCase());
    return {
      playerId: m.playerId,
      name: m.playerName,
      might: m.might,
      kills: m.kills,
      castleLevel: m.castleLevel,
      mightDelta: prev ? m.might - prev.might : 0,
      killsDelta: prev ? m.kills - prev.kills : 0,
      kvkInnerTime: kvk ? formatDuration(kvk.inner_seconds) : "—",
      kvkTotalTime: kvk ? formatDuration(kvk.total_seconds) : "—",
      badge,
    };
  });

  return (
    <main className="mx-auto max-w-6xl p-6 space-y-6">
      <div>
        <Link href="/" className="text-xs text-amber-300 hover:underline">
          ← Back to Home
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          [{tag}] {allianceName}
        </h1>
        <p className="text-sm text-zinc-400">
          {activeEvent ? `Event: ${activeEvent.name}` : "Server 335 Alliance"}
          {latestKvkDay ? ` · Latest KvK: ${latestKvkDay}` : ""}
        </p>
      </div>

      {/* Summary Stats */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 grid gap-4 md:grid-cols-4">
        <div>
          <p className="text-xs uppercase text-zinc-400">Total Might</p>
          <p className="text-lg font-semibold text-white">{formatCompact(totalMight)}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Total Kills</p>
          <p className="text-lg font-semibold text-amber-300">{formatCompact(totalKills)}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Members</p>
          <p className="text-lg font-semibold">{currRoster.length}</p>
        </div>
        <div>
          <p className="text-xs uppercase text-zinc-400">Joined / Left</p>
          <p className="text-lg font-semibold">
            <span className="text-emerald-400">+{gained.length}</span>
            <span className="text-zinc-500"> / </span>
            <span className="text-rose-400">-{lost.length}</span>
          </p>
        </div>
      </section>

      <AllianceTabs tag={tag} roster={rosterData} gained={gained} lost={lost} />
    </main>
  );
}

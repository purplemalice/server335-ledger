import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getLapPlayer, lapFetch } from "@/lib/lapApi";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

function findAvatarUrl(obj: unknown, seen = new Set<object>()): string | null {
  if (!obj || typeof obj !== "object") return null;
  if (seen.has(obj as object)) return null;
  seen.add(obj as object);

  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findAvatarUrl(item, seen);
      if (found) return found;
    }
    return null;
  }

  const record = obj as Record<string, unknown>;
  const priorityKeys = [
    "avatar",
    "avatar_url",
    "avatarUrl",
    "photo",
    "photo_url",
    "pfp",
    "icon",
    "image",
    "image_url",
    "portrait",
    "head_img",
    "headImg",
  ];

  for (const key of priorityKeys) {
    const val = record[key];
    if (typeof val === "string" && /^https?:\/\//i.test(val.trim())) {
      return val.trim();
    }
  }

  for (const val of Object.values(record)) {
    if (typeof val === "string" && val.includes("phs-image.globallap.com")) {
      return val.trim();
    }
    if (val && typeof val === "object") {
      const found = findAvatarUrl(val, seen);
      if (found) return found;
    }
  }

  return null;
}

function toIsoTimestamp(val: unknown): string | null {
  if (val == null || val === "") return null;
  if (typeof val === "number" && Number.isFinite(val)) {
    const ms = val < 1e12 ? val * 1000 : val;
    return new Date(ms).toISOString();
  }
  if (typeof val === "string") {
    const asNum = Number(val);
    if (Number.isFinite(asNum) && asNum > 0) {
      const ms = asNum < 1e12 ? asNum * 1000 : asNum;
      return new Date(ms).toISOString();
    }
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  return null;
}

const RAVEN_GEAR_NAMES: Record<number, string> = {
  0: "Heart of Wisdom",
  1: "Feather of the Night",
  2: "Sharp Beak",
  3: "Tail of Wind",
  4: "Attacker's Claw",
  5: "Eye of Perception",
};

const RAVEN_SET_NAMES: Record<number, string> = {
  0: "Night Raven Mask",
  1: "Raven Feather Cloak",
};

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const nameParam = searchParams.get("name");
    const fresh = searchParams.get("fresh") === "1";

    if (!id && !nameParam) {
      return NextResponse.json({ error: "Missing player id" }, { status: 400 });
    }

    let raw: any;
    try {
      if (!id) throw new Error("404");
      raw = await getLapPlayer(id, fresh);
    } catch (err: any) {
      if (!String(err?.message || "").includes("404")) throw err;

      let lookupName = nameParam?.trim() || "";
      if (!lookupName && id) {
        const supabase = getSupabase();
        const { data } = await supabase
          .from("member_readings")
          .select("player_name")
          .eq("player_id", id)
          .limit(1)
          .single();
        lookupName = data?.player_name?.trim() || "";
      }

      if (!lookupName) throw err;
      raw = await lapFetch(`/v1/players/335/${encodeURIComponent(lookupName)}`, fresh);
    }

    const p = raw.player || raw.data || raw;
    const avatar = findAvatarUrl(p) ?? findAvatarUrl(raw);
    const playerId = String(p.uid ?? p.id ?? id ?? "");

    // Fetch per-player Arena + Raven data from lastasylumtracker.com
    let arenaApiData: any = null;
    if (playerId) {
      try {
        const arenaRes = await fetch(
          `https://lastasylumtracker.com/api/players/${encodeURIComponent(playerId)}/arena`,
          { next: { revalidate: 300 } }
        );
        if (arenaRes.ok) {
          const parsed = await arenaRes.json();
          if (parsed?.ok && parsed?.arena) {
            arenaApiData = parsed;
          }
        }
      } catch {
        // Non-fatal: player simply won't show Arena/Raven if unavailable
      }
    }

    // Normalize squads: map troops[].n -> troopCount, troops[].tier -> T9, heroes[].lv -> level
    const squads = Array.isArray(p.squads)
      ? p.squads.map((s: any, idx: number) => {
          const troopsArr = Array.isArray(s.troops) ? s.troops : [];
          const summedTroops = troopsArr.reduce(
            (sum: number, t: any) =>
              sum + (Number(t?.n ?? t?.count ?? t?.amount ?? 0) || 0),
            0
          );
          const highestTier = troopsArr.reduce((max: number, t: any) => {
            const tierNum = Number(t?.tier ?? 0);
            return tierNum > max ? tierNum : max;
          }, 0);

          const heroesArr = Array.isArray(s.heroes)
            ? s.heroes.map((h: any) => ({
                ...h,
                level: h.level ?? h.lv ?? null,
              }))
            : [];

          return {
            team: typeof s.squad === "number" ? s.squad - 1 : typeof s.team === "number" ? s.team : idx,
            label: s.name ?? `Squad ${idx + 1}`,
            power: Number(s.power) || 0,
            raven: s.raven ?? null,
            heroes: heroesArr,
            troops: troopsArr,
            troopCount:
              s.troop_count ??
              s.troops_count ??
              s.troopCount ??
              (summedTroops > 0 ? summedTroops : null),
            troopCapacity: s.troop_capacity ?? s.troops_capacity ?? s.troopCapacity ?? null,
            troopTier:
              s.troop_tier ??
              s.troops_tier ??
              s.tier ??
              (highestTier > 0 ? `T${highestTier}` : null),
            lastFound: s.last_found ?? s.lastFound ?? s.refreshed_at ?? null,
          };
        })
      : [];

    // Arena Defensive Lineup (prefer live /arena endpoint)
    const rawArena = arenaApiData?.arena ?? p.arena_lineup ?? p.arena ?? p.defensive_lineup ?? null;
    const arenaLineup = rawArena
      ? {
          power: Number(rawArena.power ?? p.arena_power ?? 0) || 0,
          lastRefreshed:
            toIsoTimestamp(arenaApiData?.fetched_at) ??
            rawArena.last_refreshed ??
            rawArena.refreshed_at ??
            null,
          teams: Array.isArray(rawArena.teams ?? rawArena.squads)
            ? (rawArena.teams ?? rawArena.squads).map((t: any, idx: number) => ({
                team: idx + 1,
                label: t.name ?? `Team ${idx + 1}`,
                power: Number(t.power) || 0,
                heroPower: t.hero_power != null ? Number(t.hero_power) : null,
                troops: t.troops != null ? Number(t.troops) : null,
                heroes: Array.isArray(t.heroes)
                  ? t.heroes.map((h: any) => ({ ...h, level: h.level ?? h.lv ?? null }))
                  : [],
              }))
            : [],
        }
      : null;

    // Raven infograph data (prefer live /arena endpoint)
    const rawRaven = arenaApiData?.arena?.raven ?? p.raven ?? p.raven_info ?? null;
    const raven = rawRaven
      ? {
          power: Number(rawRaven.power ?? 0) || 0,
          stars: rawRaven.stars != null ? Number(rawRaven.stars) : null,
          level: rawRaven.level ?? rawRaven.lv ?? null,
          skinUrl: rawRaven.skin_url
            ? `https://lastasylumtracker.com${rawRaven.skin_url}`
            : null,
          skillIcon: rawRaven.skill_icon
            ? `https://lastasylumtracker.com${rawRaven.skill_icon}`
            : null,
          skillName: rawRaven.skill_name ?? rawRaven.ability_name ?? "Raven Fireworks",
          skillLevel: rawRaven.skill_level ?? rawRaven.ability_level ?? rawRaven.lv ?? null,
          skillSummary:
            rawRaven.skill_summary ??
            rawRaven.description ??
            (rawRaven.skill_pct != null
              ? `Targets the 2 enemies with the highest HP, dealing ${Number(
                  rawRaven.skill_pct
                ).toLocaleString()}% ATK Physical DMG (CD: 13s)`
              : null),
          gears: [
            ...(Array.isArray(rawRaven.gear)
              ? rawRaven.gear.map((g: any) => ({
                  name: RAVEN_GEAR_NAMES[Number(g.slot)] ?? `Gear ${Number(g.slot) + 1}`,
                  level: g.lv ?? g.level ?? null,
                  icon: g.icon ? `https://lastasylumtracker.com${g.icon}` : null,
                  frame: g.frame ? `https://lastasylumtracker.com${g.frame}` : null,
                }))
              : []),
            ...(Array.isArray(rawRaven.sets)
              ? rawRaven.sets.map((s: any) => ({
                  name: RAVEN_SET_NAMES[Number(s.slot)] ?? `Set ${Number(s.slot) + 1}`,
                  level: s.lv ?? s.level ?? null,
                  icon: s.icon ? `https://lastasylumtracker.com${s.icon}` : null,
                  frame: s.frame ? `https://lastasylumtracker.com${s.frame}` : null,
                }))
              : []),
          ],
        }
      : null;

    // Normalize growth: convert API array (observed_at, power, kills, level) into { snapshots: [...] }
    const rawGrowth = p.growth ?? p.history ?? null;
    let growth: { snapshots: Array<Record<string, unknown>> } | null = null;

    if (Array.isArray(rawGrowth) && rawGrowth.length > 0) {
      const normalized = rawGrowth
        .map((g: any) => ({
          recorded_at: toIsoTimestamp(g.observed_at ?? g.recorded_at ?? g.capturedAt),
          power: Number(g.power ?? g.might ?? 0) || 0,
          kills: g.kills != null ? Number(g.kills) : null,
          sanctuary_level: g.sanctuary_level ?? g.level ?? null,
        }))
        .sort((a, b) =>
          String(a.recorded_at || "").localeCompare(String(b.recorded_at || ""))
        );
      growth = { snapshots: normalized };
    } else if (rawGrowth && Array.isArray(rawGrowth.snapshots)) {
      growth = rawGrowth;
    } else if (playerId) {
      const supabase = getSupabase();
      const { data: historyRows } = await supabase
        .from("member_readings")
        .select("recorded_at, power, kills, sanctuary_level")
        .eq("player_id", playerId)
        .order("recorded_at", { ascending: true })
        .limit(90);

      if (Array.isArray(historyRows) && historyRows.length > 0) {
        growth = { snapshots: historyRows };
      }
    }

    const latestSanctuary =
      p.sanctuary?.lv != null
        ? Number(p.sanctuary.lv)
        : growth?.snapshots?.[growth.snapshots.length - 1]?.sanctuary_level != null
        ? Number(growth.snapshots[growth.snapshots.length - 1].sanctuary_level)
        : null;

    return NextResponse.json({
      id: playerId,
      name: p.nick ?? p.name ?? p.nick_name ?? "Unknown",
      server: Number(p.kid ?? p.server ?? 335),
      power: Number(p.power) || 0,
      kills: Number(p.kills) || 0,
      damage: p.damage != null ? Number(p.damage) : null,
      castle: latestSanctuary,
      skin: p.sanctuary?.skin ?? p.skin_name ?? p.skin ?? null,
      vip: p.vip != null ? Number(p.vip) : null,
      gender: p.gender ?? null,
      language: p.language ?? null,
      likes: p.likes != null ? Number(p.likes) : null,
      status: p.status ?? null,
      ranks: {
        power: p.power_rank ?? p.ranks?.power ?? null,
        kills: p.kills_rank ?? p.ranks?.kills ?? null,
        heroPower: p.hero_power_rank ?? p.ranks?.hero_power ?? null,
      },
      topHero: p.top_hero ?? p.topHero ?? null,
      squadsRefreshed: p.squads_refreshed_at ?? p.squadsRefreshed ?? null,
      avatar,
      city:
        p.x != null && p.y != null
          ? { server: Number(p.kid ?? 335), x: Number(p.x), y: Number(p.y) }
          : null,
      alliance: p.alliance
        ? {
            tag: p.alliance.abbreviation ?? p.alliance.tag ?? "",
            name: p.alliance.name ?? "",
            memberCount: p.alliance.member_count ?? null,
          }
        : null,
      squads,
      arenaLineup,
      raven,
      growth,
      cached: Boolean(raw.cached),
      quota: raw.quota ?? null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch player detail" },
      { status: 500 }
    );
  }
}

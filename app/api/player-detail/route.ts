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
      // Fallback: look up by server + player name if old LastAsylum.gg ID returns 404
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

    // Squads + troop counts / tier / last_found
    const squads = Array.isArray(p.squads)
      ? p.squads.map((s: any, idx: number) => ({
          team: typeof s.squad === "number" ? s.squad - 1 : idx,
          label: s.name ?? `Squad ${idx + 1}`,
          power: Number(s.power) || 0,
          heroes: Array.isArray(s.heroes) ? s.heroes : [],
          troops: Array.isArray(s.troops) ? s.troops : [],
          troopCount:
            s.troop_count ??
            s.troops_count ??
            s.troopCount ??
            (Array.isArray(s.troops)
              ? s.troops.reduce(
                  (sum: number, t: any) => sum + (Number(t?.count ?? t?.amount ?? t) || 0),
                  0
                )
              : null),
          troopCapacity: s.troop_capacity ?? s.troops_capacity ?? s.troopCapacity ?? null,
          troopTier: s.troop_tier ?? s.troops_tier ?? s.tier ?? null,
          lastFound: s.last_found ?? s.lastFound ?? s.refreshed_at ?? null,
        }))
      : [];

    // Arena Defensive Lineup
    const rawArena = p.arena_lineup ?? p.arena ?? p.defensive_lineup ?? null;
    const arenaLineup = rawArena
      ? {
          power: Number(rawArena.power ?? p.arena_power ?? 0) || 0,
          lastRefreshed: rawArena.last_refreshed ?? rawArena.refreshed_at ?? null,
          teams: Array.isArray(rawArena.teams ?? rawArena.squads)
            ? (rawArena.teams ?? rawArena.squads).map((t: any, idx: number) => ({
                team: idx + 1,
                label: t.name ?? `Team ${idx + 1}`,
                power: Number(t.power) || 0,
                heroPower: t.hero_power != null ? Number(t.hero_power) : null,
                troops: t.troops != null ? Number(t.troops) : null,
                heroes: Array.isArray(t.heroes) ? t.heroes : [],
              }))
            : [],
        }
      : null;

    // Raven infograph data
    const rawRaven = p.raven ?? p.raven_info ?? null;
    const raven = rawRaven
      ? {
          power: Number(rawRaven.power ?? 0) || 0,
          stars: rawRaven.stars != null ? Number(rawRaven.stars) : null,
          level: rawRaven.level ?? rawRaven.lv ?? null,
          skillName: rawRaven.skill_name ?? rawRaven.ability_name ?? "Raven Fireworks",
          skillLevel: rawRaven.skill_level ?? rawRaven.ability_level ?? null,
          skillSummary: rawRaven.skill_summary ?? rawRaven.description ?? null,
          skillTiers: Array.isArray(rawRaven.skill_tiers ?? rawRaven.tiers ?? rawRaven.stars_perks)
            ? rawRaven.skill_tiers ?? rawRaven.tiers ?? rawRaven.stars_perks
            : [],
          gears: Array.isArray(rawRaven.gears ?? rawRaven.items ?? rawRaven.skills)
            ? rawRaven.gears ?? rawRaven.items ?? rawRaven.skills
            : [],
        }
      : null;

    // Growth history (1d / 7d / 30d) from API or Supabase member_readings fallback
    let growth = p.growth ?? p.history ?? null;
    if (!growth && playerId) {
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

    return NextResponse.json({
      id: playerId,
      name: p.nick ?? p.name ?? p.nick_name ?? "Unknown",
      server: Number(p.kid ?? p.server ?? 335),
      power: Number(p.power) || 0,
      kills: Number(p.kills) || 0,
      damage: p.damage != null ? Number(p.damage) : null,
      castle: p.sanctuary?.lv != null ? Number(p.sanctuary.lv) : null,
      skin: p.sanctuary?.skin ?? p.skin ?? null,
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

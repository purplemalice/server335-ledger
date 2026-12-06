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

    const squads = Array.isArray(p.squads)
      ? p.squads.map((s: any, idx: number) => ({
          team: typeof s.squad === "number" ? s.squad - 1 : idx,
          power: Number(s.power) || 0,
          heroes: Array.isArray(s.heroes) ? s.heroes : [],
          troops: Array.isArray(s.troops) ? s.troops : [],
        }))
      : [];

    return NextResponse.json({
      id: String(p.uid ?? id),
      name: p.nick ?? p.name ?? "Unknown",
      server: Number(p.kid ?? p.server ?? 335),
      power: Number(p.power) || 0,
      kills: Number(p.kills) || 0,
      damage: p.damage != null ? Number(p.damage) : null,
      castle: p.sanctuary?.lv != null ? Number(p.sanctuary.lv) : null,
      vip: p.vip != null ? Number(p.vip) : null,
      likes: p.likes != null ? Number(p.likes) : null,
      avatar,
      city:
        p.x != null && p.y != null
          ? { server: Number(p.kid ?? 335), x: Number(p.x), y: Number(p.y) }
          : null,
      alliance: p.alliance
        ? {
            tag: p.alliance.abbreviation ?? p.alliance.tag ?? "",
            name: p.alliance.name ?? "",
          }
        : null,
      squads,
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

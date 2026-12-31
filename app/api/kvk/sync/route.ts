// app/api/kvk/sync/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseS335Contributions, type RawKvkPayload } from "@/lib/parseKvk";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const KVK_BASE_URL = "https://lastasylumtracker.com/api/servers/catalog/335/kvk";

function getLatestSaturdayUTC(): string {
  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0 = Sun, 6 = Sat
  const daysSinceSaturday = (dayOfWeek + 1) % 7;
  const sat = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceSaturday)
  );
  return sat.toISOString().slice(0, 10); // YYYY-MM-DD
}

async function saveKvkPayload(raw: RawKvkPayload) {
  if (!raw?.day || !Array.isArray(raw?.people)) {
    throw new Error("Invalid KvK payload (missing day or people array).");
  }

  const parsed = parseS335Contributions(raw, 335);

  // 1. Upsert battle summary
  const { error: battleError } = await supabase.from("kvk_battles").upsert(
    {
      day: parsed.day,
      host_server: parsed.host,
      attacker_server: parsed.attacker,
      winner_server: parsed.winner,
      decided_at: parsed.decidedAt,
      hold_json: parsed.hold,
      total_s335_players: parsed.totalS335Players,
      total_inner_players: parsed.totalInnerPlayers,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "day" }
  );

  if (battleError) throw new Error(battleError.message);

  // 2. Upsert all Server 335 player contributions in chunks of 500
  const rows = parsed.players.map((p) => ({
    day: parsed.day,
    uid: p.uid,
    name: p.name,
    alliance_id: p.alliance_id,
    alliance_tag: p.alliance_tag,
    sanctuary_lv: p.sanctuary_lv,
    inner_seconds: p.inner_seconds,
    outer_seconds: p.outer_seconds,
    total_seconds: p.total_seconds,
    entered_inner: p.entered_inner,
  }));

  const chunkSize = 500;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error: playerError } = await supabase
      .from("kvk_player_contributions")
      .upsert(chunk, { onConflict: "day,uid" });

    if (playerError) throw new Error(playerError.message);
  }

  return {
    ok: true,
    day: parsed.day,
    totalS335Players: parsed.totalS335Players,
    totalInnerPlayers: parsed.totalInnerPlayers,
    alliances: parsed.alliances.length,
  };
}

// GET: Used by Vercel Cron (every Saturday) or direct visit /api/kvk/sync?day=YYYY-MM-DD
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const day = searchParams.get("day") ?? getLatestSaturdayUTC();
    const url = `${KVK_BASE_URL}?day=${encodeURIComponent(day)}`;

    const res = await fetch(url, {
      headers: {
        "User-Agent": "Nevermore335Watch/1.0",
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Failed to fetch KvK data for ${day}: ${res.status}` },
        { status: res.status }
      );
    }

    const raw = (await res.json()) as RawKvkPayload;
    const result = await saveKvkPayload(raw);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

// POST: Password-protected manual JSON import (used by KvkImportForm)
export async function POST(req: Request) {
  try {
    const adminPassword = process.env.KVK_ADMIN_PASSWORD;
    const provided = req.headers.get("x-admin-password");

    if (!adminPassword || provided !== adminPassword) {
      return NextResponse.json(
        { error: "Unauthorized — invalid admin password." },
        { status: 401 }
      );
    }

    const body = await req.json();
    let raw: RawKvkPayload;

    if (body.sourceUrl && typeof body.sourceUrl === "string") {
      const res = await fetch(body.sourceUrl, {
        headers: {
          "User-Agent": "Nevermore335Watch/1.0",
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `Failed to fetch sourceUrl: ${res.status}` },
          { status: res.status }
        );
      }
      raw = (await res.json()) as RawKvkPayload;
    } else {
      raw = body as RawKvkPayload;
    }

    const result = await saveKvkPayload(raw);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

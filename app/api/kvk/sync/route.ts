// app/api/kvk/sync/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { parseS335Contributions, type RawKvkPayload } from "@/lib/parseKvk";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    let raw: RawKvkPayload;

    // Option A: Pass the DevTools request URL { sourceUrl: "https://..." }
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
      // Option B: Paste/POST the raw JSON payload directly
      raw = body as RawKvkPayload;
    }

    if (!raw?.day || !Array.isArray(raw?.people)) {
      return NextResponse.json(
        { error: "Invalid KvK payload (missing day or people array)." },
        { status: 400 }
      );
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

    if (battleError) {
      return NextResponse.json({ error: battleError.message }, { status: 500 });
    }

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

      if (playerError) {
        return NextResponse.json({ error: playerError.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      ok: true,
      day: parsed.day,
      totalS335Players: parsed.totalS335Players,
      totalInnerPlayers: parsed.totalInnerPlayers,
      alliances: parsed.alliances.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Adjust these if your existing Supabase table uses different names
const PLAYERS_TABLE = "players";
const ALLIANCE_TAG = "NODC";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function GET() {
  try {
    const supabase = getSupabase();

    // 1. Load alliance members from your existing table
    const { data: players, error: pErr } = await supabase
      .from(PLAYERS_TABLE)
      .select("*")
      .ilike("alliance_tag", ALLIANCE_TAG)
      .order("might", { ascending: false });

    if (pErr) {
      return NextResponse.json({ error: pErr.message }, { status: 500 });
    }

    // 2. Load open follow-up flags
    const { data: followups, error: fErr } = await supabase
      .from("desk_followups")
      .select("*")
      .neq("status", "resolved");

    if (fErr) {
      return NextResponse.json({ error: fErr.message }, { status: 500 });
    }

    const followupMap = new Map<string, any>();
    (followups || []).forEach((f) => followupMap.set(String(f.player_id), f));

    const members = (players || []).map((p: any) => {
      const pid = String(p.player_id ?? p.id ?? "");
      const flag = followupMap.get(pid) || null;
      return {
        player_id: pid,
        name: p.name ?? p.player_name ?? "Unknown",
        might: Number(p.might ?? 0),
        kills: Number(p.kills ?? p.total_kills ?? 0),
        last_seen: p.updated_at ?? p.last_seen ?? null,
        followup: flag,
      };
    });

    return NextResponse.json({ members });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load members" },
      { status: 500 }
    );
  }
}

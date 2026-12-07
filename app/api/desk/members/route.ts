import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function GET() {
  try {
    const rawTag = await getDeskAllianceTag();
    if (!rawTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const allianceTag = rawTag.replace(/^\[|\]$/g, "").trim();
    const supabase = getSupabase();

    // 1. Get the most recent snapshot
    const { data: latestSnap, error: snapErr } = await supabase
      .from("snapshots")
      .select("id, captured_at, label")
      .order("captured_at", { ascending: false })
      .limit(1)
      .single();

    if (snapErr || !latestSnap) {
      return NextResponse.json({
        members: [],
        alliance_tag: allianceTag,
        snapshot: null,
        message: "No snapshots synced yet.",
      });
    }

    // 2. Pull alliance members from member_readings for that snapshot
    const { data: rows, error: readErr } = await supabase
      .from("member_readings")
      .select("player_id, player_name, alliance_id, alliance_name, might, kills, castle_level")
      .eq("snapshot_id", latestSnap.id)
      .ilike("alliance_id", allianceTag)
      .order("might", { ascending: false });

    if (readErr) {
      return NextResponse.json({ error: readErr.message }, { status: 500 });
    }

    const members = (rows || []).map((r) => ({
      id: r.player_id,
      player_id: r.player_id,
      name: r.player_name,
      player_name: r.player_name,
      alliance_id: r.alliance_id,
      alliance_name: r.alliance_name,
      power: r.might ?? 0,
      might: r.might ?? 0,
      kills: r.kills ?? 0,
      castle: r.castle_level ?? null,
      castle_level: r.castle_level ?? null,
    }));

    return NextResponse.json({
      members,
      alliance_tag: allianceTag,
      snapshot: latestSnap,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load alliance members" },
      { status: 500 }
    );
  }
}

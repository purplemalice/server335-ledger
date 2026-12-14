import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

const TIER_KEYS = ["T10", "T9", "T8", "T7", "T6", "T5-", "Unlisted"] as const;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function GET() {
  try {
    const rawTag = await getDeskAllianceTag();
    if (!rawTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const allianceTag = rawTag.replace(/^[|]$/g, "").trim();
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
        troop_counts: { T10: 0, T9: 0, T8: 0, T7: 0, T6: 0, "T5-": 0, Unlisted: 0 },
        alliance_tag: allianceTag,
        snapshot: null,
        message: "No snapshots synced yet.",
      });
    }

    // 2. Pull alliance members (including squad-derived troop_tier) for that snapshot
    const { data: rows, error: readErr } = await supabase
      .from("member_readings")
      .select(
        "player_id, player_name, alliance_id, alliance_name, might, kills, castle_level, troop_tier"

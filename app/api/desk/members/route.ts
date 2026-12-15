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

    const allianceTag = rawTag.replace(/^\[|\]$/g, "").trim();
    const supabase = getSupabase();

    // 1. Get the most recent snapshot
    const { data: recentReading, error: snapErr } = await supabase
      .from("member_readings")
      .select("snapshot_id, snapshots!inner(id, captured_at, label)")
      .ilike("alliance_id", allianceTag)
      .order("snapshots(captured_at)", { ascending: false })
      .limit(1)
      .maybeSingle();
    const latestSnap = (recentReading as any)?.snapshots as { id: number; captured_at: string; label: string | null } | undefined;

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
      )
      .eq("snapshot_id", latestSnap.id)
      .ilike("alliance_id", allianceTag)
      .order("might", { ascending: false });

    if (readErr) {
      return NextResponse.json({ error: readErr.message }, { status: 500 });
    }

    const troop_counts: Record<string, number> = {
      T10: 0,
      T9: 0,
      T8: 0,
      T7: 0,
      T6: 0,
      "T5-": 0,
      Unlisted: 0,
    };

    const members = (rows || []).map((r: any) => {
      const normalizedTier =
        r.troop_tier && (TIER_KEYS as readonly string[]).includes(r.troop_tier)
          ? r.troop_tier
          : "Unlisted";

      troop_counts[normalizedTier] = (troop_counts[normalizedTier] || 0) + 1;

      return {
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
        troop_tier: normalizedTier,
      };
    });

    return NextResponse.json({
      members,
      troop_counts,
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

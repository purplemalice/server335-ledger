import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function GET(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const playerIdParam = (searchParams.get("id") || "").trim();
  const playerNameParam = (searchParams.get("name") || "").trim();

  if (!playerIdParam && !playerNameParam) {
    return NextResponse.json({ error: "Missing player id or name" }, { status: 400 });
  }

  const supabase = getSupabase();

  const { data: latestSnap } = await supabase
    .from("snapshots")
    .select("id, captured_at")
    .order("captured_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let memberRow: Record<string, unknown> | null = null;

  if (latestSnap?.id) {
    let q = supabase
      .from("member_readings")
      .select("player_id, player_name, alliance_id, alliance_name, might, kills, castle_level, troop_tier, snapshot_id")
      .eq("snapshot_id", latestSnap.id);
    if (playerIdParam) {
      q = q.eq("player_id", playerIdParam);
    } else {
      q = q.ilike("player_name", playerNameParam);
    }
    const { data } = await q.limit(1).maybeSingle();
    memberRow = data;
  }

  if (!memberRow) {
    let q = supabase
      .from("member_readings")
      .select("player_id, player_name, alliance_id, alliance_name, might, kills, castle_level, troop_tier, snapshot_id")
      .order("snapshot_id", { ascending: false });
    if (playerIdParam) {
      q = q.eq("player_id", playerIdParam);
    } else {
      q = q.ilike("player_name", playerNameParam);
    }
    const { data } = await q.limit(1).maybeSingle();
    memberRow = data;
  }

  const resolvedId = String(memberRow?.player_id || playerIdParam || "");
  const resolvedName = String(memberRow?.player_name || playerNameParam || "");
  const nameLower = resolvedName.toLowerCase();

  const [{ data: duelRows }, { data: theftRows }, { data: followupRows }] = await Promise.all([
    resolvedName
      ? supabase
          .from("alliance_duel_contributions")
          .select("week_start_date, points")
          .eq("alliance_tag", allianceTag)
          .ilike("player_name", resolvedName)
          .order("week_start_date", { ascending: false })
          .limit(12)
      : Promise.resolve({ data: [] }),
    supabase
      .from("desk_thefts")
      .select("id, victim_name, attacker_name, attacker_alliance, incident_date, status, notes")
      .eq("alliance_tag", allianceTag)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("desk_followups")
      .select("id, player_name, status, reason, notes, created_at")
      .eq("alliance_tag", allianceTag)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const thefts = (theftRows || []).filter(
    (t: Record<string, unknown>) =>
      String(t.victim_name || "").toLowerCase() === nameLower ||
      String(t.attacker_name || "").toLowerCase() === nameLower
  );

  const followups = (followupRows || []).filter(
    (f: Record<string, unknown>) => String(f.player_name || "").toLowerCase() === nameLower
  );

  const duelHistory = duelRows || [];
  const totalDuelPoints = duelHistory.reduce((acc: number, r: { points?: number | null }) => acc + (Number(r.points) || 0), 0);

  return NextResponse.json({
    profile: {
      player_id: resolvedId || null,
      player_name: resolvedName,
      alliance_tag: allianceTag,
      alliance_id: memberRow?.alliance_id || null,
      alliance_name: memberRow?.alliance_name || null,
      might: memberRow?.might ?? null,
      kills: memberRow?.kills ?? null,
      castle_level: memberRow?.castle_level ?? null,
      troop_tier: memberRow?.troop_tier || null,
      snapshot_at: latestSnap?.captured_at || null,
      duel_history: duelHistory,
      total_duel_points: totalDuelPoints,
      thefts,
      followups,
    },
  });
}
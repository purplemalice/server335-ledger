import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

const BASELINE_WEEKLY_POINTS = 18_000_000;

export async function GET(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const weekStart = (searchParams.get("week") || "").trim();

  const supabase = getSupabase();
  let query = supabase
    .from("alliance_duel_contributions")
    .select("*")
    .eq("alliance_tag", allianceTag)
    .order("points", { ascending: false });

  if (weekStart) {
    query = query.eq("week_start_date", weekStart);
  } else {
    query = query.order("week_start_date", { ascending: false }).limit(200);
  }

  const [{ data, error }, { data: memberRows }, { data: allDuelRows }] =
    await Promise.all([
      query,
      supabase
        .from("member_readings")
        .select("player_name")
        .ilike("alliance_id", `%${allianceTag}%`)
        .limit(500),
      supabase
        .from("alliance_duel_contributions")
        .select("week_start_date, player_name, points")
        .eq("alliance_tag", allianceTag)
        .limit(3000),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rosterNames = Array.from(
    new Set(
      [...(memberRows || []), ...(allDuelRows || [])]
        .map((r: any) => String(r.player_name || "").trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  // Build weekly summary history for clickable week calendar/pills
  const weekMap = new Map<
    string,
    {
      week_start_date: string;
      total_points: number;
      member_count: number;
      met_baseline_count: number;
      under_baseline_count: number;
    }
  >();

  for (const row of allDuelRows || []) {
    const wk = String(row.week_start_date || "").trim();
    if (!wk) continue;
    const pts = Number(row.points) || 0;
    const existing = weekMap.get(wk) || {
      week_start_date: wk,
      total_points: 0,
      member_count: 0,
      met_baseline_count: 0,
      under_baseline_count: 0,
    };
    existing.total_points += pts;
    existing.member_count += 1;
    if (pts >= BASELINE_WEEKLY_POINTS) {
      existing.met_baseline_count += 1;
    } else {
      existing.under_baseline_count += 1;
    }
    weekMap.set(wk, existing);
  }

  const availableWeeks = Array.from(weekMap.values()).sort((a, b) =>
    b.week_start_date.localeCompare(a.week_start_date)
  );

  return NextResponse.json({
    contributions: data || [],
    rosterNames,
    availableWeeks,
  });
}

export async function POST(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const body = await req.json();
  const weekStartDate = String(body.week_start_date || "").trim();
  const mode = body.mode === "add" ? "add" : "set";
  const entries = Array.isArray(body.entries) ? body.entries : [];

  if (!weekStartDate) {
    return NextResponse.json({ error: "Week start date is required." }, { status: 400 });
  }

  const cleaned = entries
    .map((item: any) => ({
      player_name: String(item.player_name || "").trim(),
      player_uid: String(item.player_uid || "").trim(),
      points: Math.max(0, Math.round(Number(item.points) || 0)),
      source_note: String(item.source_note || "screenshot").trim(),
    }))
    .filter((item: any) => item.player_name.length > 0);

  if (cleaned.length === 0) {
    return NextResponse.json(
      { error: "Provide at least one player name and point total." },
      { status: 400 }
    );
  }

  const supabase = getSupabase();

  let finalRows = cleaned.map((item: any) => ({
    alliance_tag: allianceTag,
    week_start_date: weekStartDate,
    player_uid: item.player_uid,
    player_name: item.player_name,
    points: item.points,
    source_note: item.source_note,
    updated_at: new Date().toISOString(),
  }));

  if (mode === "add") {
    const names = cleaned.map((c: any) => c.player_name);
    const { data: existingRows } = await supabase
      .from("alliance_duel_contributions")
      .select("player_name, points")
      .eq("alliance_tag", allianceTag)
      .eq("week_start_date", weekStartDate)
      .in("player_name", names);

    const existingMap = new Map<string, number>();
    for (const row of existingRows || []) {
      existingMap.set(String(row.player_name), Number(row.points) || 0);
    }

    finalRows = finalRows.map((row: any) => ({
      ...row,
      points: (existingMap.get(row.player_name) || 0) + row.points,
    }));
  }

  const { error } = await supabase
    .from("alliance_duel_contributions")
    .upsert(finalRows, { onConflict: "alliance_tag,week_start_date,player_name" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    savedCount: finalRows.length,
    message: `Saved ${finalRows.length} Alliance Duel entries for ${weekStartDate}.`,
  });
}

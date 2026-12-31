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
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

  let dailyQuery = supabase
    .from("alliance_duel_daily_contributions")
    .select("player_name, day_index, points, week_start_date")
    .eq("alliance_tag", allianceTag);

  if (weekStart) {
    query = query.eq("week_start_date", weekStart);
    dailyQuery = dailyQuery.eq("week_start_date", weekStart);
  } else {
    query = query.order("week_start_date", { ascending: false }).limit(200);
    dailyQuery = dailyQuery.order("week_start_date", { ascending: false }).limit(1200);
  }

  const [
    { data, error },
    { data: dailyData },
    { data: memberRows },
    { data: allDuelRows },
    { data: aliasRows },
  ] = await Promise.all([
    query,
    dailyQuery,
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
    supabase
      .from("alliance_player_aliases")
      .select("alias_name, canonical_name")
      .eq("alliance_tag", allianceTag),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rosterNames = Array.from(
    new Set(
      [...(memberRows || []), ...(allDuelRows || [])]
        .map((r: any) => String(r.player_name || "").trim())
        .filter((name) => name.length > 0 && !/^\d+$/.test(name))
    )
  ).sort((a, b) => a.localeCompare(b));

  const aliases: Record<string, string> = {};
  for (const row of aliasRows || []) {
    const aliasKey = String(row.alias_name || "").trim().toLowerCase();
    const canonicalVal = String(row.canonical_name || "").trim();
    if (aliasKey && canonicalVal) {
      aliases[aliasKey] = canonicalVal;
    }
  }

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
    dailyContributions: dailyData || [],
    rosterNames,
    aliases,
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
  const uploadMode = body.upload_mode === "daily" ? "daily" : "weekly";
  const dayIndex = uploadMode === "daily" ? Number(body.day_index) : -1;
  const entries = Array.isArray(body.entries) ? body.entries : [];

  if (!weekStartDate) {
    return NextResponse.json({ error: "Week start date is required." }, { status: 400 });
  }

  if (uploadMode === "daily" && (Number.isNaN(dayIndex) || dayIndex < 0 || dayIndex > 5)) {
    return NextResponse.json(
      { error: "Valid day_index (0 = Mon through 5 = Sat) is required for daily uploads." },
      { status: 400 }
    );
  }

  const rawCleaned = entries
    .map((item: any) => ({
      player_name: String(item.player_name || "").trim(),
      player_uid: String(item.player_uid || "").trim(),
      points: Math.max(0, Math.round(Number(item.points) || 0)),
      source_note: String(item.source_note || "screenshot").trim(),
    }))
    .filter((item: any) => item.player_name.length > 0);

  if (rawCleaned.length === 0) {
    return NextResponse.json(
      { error: "Provide at least one player name and point total." },
      { status: 400 }
    );
  }

  // Deduplicate by player_name (case-insensitive) to prevent Postgres ON CONFLICT DO UPDATE errors
  const dedupMap = new Map<string, (typeof rawCleaned)[number]>();
  for (const item of rawCleaned) {
    const key = item.player_name.toLowerCase();
    const existing = dedupMap.get(key);
    if (existing) {
      dedupMap.set(key, {
        ...existing,
        points: mode === "add" ? existing.points + item.points : item.points,
        source_note: item.source_note || existing.source_note,
      });
    } else {
      dedupMap.set(key, item);
    }
  }
  const cleaned = Array.from(dedupMap.values());

  const supabase = getSupabase();
  const nowIso = new Date().toISOString();

  // --- SAVE CONFIRMED PLAYER ALIASES (scoped to this alliance) ---
  const newAliases = Array.isArray(body.aliases) ? body.aliases : [];
  if (newAliases.length > 0) {
    const aliasDedup = new Map<string, { alliance_tag: string; alias_name: string; canonical_name: string; updated_at: string }>();
    for (const a of newAliases) {
      const aliasName = String(a?.alias_name || "").trim().toLowerCase();
      const canonicalName = String(a?.canonical_name || "").trim();
      if (aliasName && canonicalName && aliasName !== canonicalName.toLowerCase()) {
        aliasDedup.set(aliasName, {
          alliance_tag: allianceTag,
          alias_name: aliasName,
          canonical_name: canonicalName,
          updated_at: nowIso,
        });
      }
    }
    const aliasRowsToSave = Array.from(aliasDedup.values());
    if (aliasRowsToSave.length > 0) {
      await supabase
        .from("alliance_player_aliases")
        .upsert(aliasRowsToSave, { onConflict: "alliance_tag,alias_name" });
    }
  }

  // --- DAY-BY-DAY UPLOAD ---
  if (uploadMode === "daily") {
    let dailyRows = cleaned.map((item) => ({
      alliance_tag: allianceTag,
      week_start_date: weekStartDate,
      day_index: dayIndex,
      player_uid: item.player_uid,
      player_name: item.player_name,
      points: item.points,
      source_note: item.source_note,
      updated_at: nowIso,
    }));

    if (mode === "add") {
      const names = cleaned.map((c) => c.player_name);
      const { data: existingDaily } = await supabase
        .from("alliance_duel_daily_contributions")
        .select("player_name, points")
        .eq("alliance_tag", allianceTag)
        .eq("week_start_date", weekStartDate)
        .eq("day_index", dayIndex)
        .in("player_name", names);

      const existingMap = new Map<string, number>();
      for (const row of existingDaily || []) {
        existingMap.set(String(row.player_name), Number(row.points) || 0);
      }

      dailyRows = dailyRows.map((row) => ({
        ...row,
        points: (existingMap.get(row.player_name) || 0) + row.points,
      }));
    }

    const { error: dailyErr } = await supabase
      .from("alliance_duel_daily_contributions")
      .upsert(dailyRows, {
        onConflict: "alliance_tag,week_start_date,day_index,player_name",
      });

    if (dailyErr) {
      return NextResponse.json({ error: dailyErr.message }, { status: 500 });
    }

    // Recompute weekly totals from all daily entries for these players
    const affectedNames = cleaned.map((c) => c.player_name);
    const { data: allDaysForPlayers, error: fetchDaysErr } = await supabase
      .from("alliance_duel_daily_contributions")
      .select("player_name, player_uid, points")
      .eq("alliance_tag", allianceTag)
      .eq("week_start_date", weekStartDate)
      .in("player_name", affectedNames);

    if (fetchDaysErr) {
      return NextResponse.json({ error: fetchDaysErr.message }, { status: 500 });
    }

    const weeklySumMap = new Map<string, { player_name: string; player_uid: string; points: number }>();
    for (const row of allDaysForPlayers || []) {
      const key = String(row.player_name).toLowerCase();
      const existing = weeklySumMap.get(key);
      if (existing) {
        existing.points += Number(row.points) || 0;
      } else {
        weeklySumMap.set(key, {
          player_name: String(row.player_name),
          player_uid: String(row.player_uid || ""),
          points: Number(row.points) || 0,
        });
      }
    }

    const weeklyRollupRows = Array.from(weeklySumMap.values()).map((item) => ({
      alliance_tag: allianceTag,
      week_start_date: weekStartDate,
      player_uid: item.player_uid,
      player_name: item.player_name,
      points: item.points,
      source_note: "daily-rollup",
      updated_at: nowIso,
    }));

    if (weeklyRollupRows.length > 0) {
      const { error: rollupErr } = await supabase
        .from("alliance_duel_contributions")
        .upsert(weeklyRollupRows, {
          onConflict: "alliance_tag,week_start_date,player_name",
        });

      if (rollupErr) {
        return NextResponse.json({ error: rollupErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      ok: true,
      savedCount: dailyRows.length,
      message: `Saved ${dailyRows.length} ${DAY_LABELS[dayIndex]} entries and updated weekly totals for ${weekStartDate}.`,
    });
  }

  // --- WEEKLY TOTAL UPLOAD ---
  let finalRows = cleaned.map((item) => ({
    alliance_tag: allianceTag,
    week_start_date: weekStartDate,
    player_uid: item.player_uid,
    player_name: item.player_name,
    points: item.points,
    source_note: item.source_note,
    updated_at: nowIso,
  }));

  if (mode === "add") {
    const names = cleaned.map((c) => c.player_name);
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

    finalRows = finalRows.map((row) => ({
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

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

function getPreviousWeekIso(mondayIso: string): string {
  const d = new Date(`${mondayIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
}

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
    { data: memberRows, error: memberErr },
    { data: allDuelRows },
    { data: aliasRows },
    { data: statusRows },
    { data: settingsRow },
  ] = await Promise.all([
    query,
    dailyQuery,
    supabase
      .from("member_readings")
      .select("player_name, snapshot_id")
      .ilike("alliance_id", `%${allianceTag}%`)
      .order("snapshot_id", { ascending: false })
      .limit(500),
    supabase
      .from("alliance_duel_contributions")
      .select("week_start_date, player_name, points")
      .eq("alliance_tag", allianceTag)
      .limit(5000),
    supabase
      .from("alliance_player_aliases")
      .select("alias_name, canonical_name")
      .eq("alliance_tag", allianceTag),
    supabase
      .from("alliance_member_statuses")
      .select("player_name, status, note")
      .eq("alliance_tag", allianceTag),
    supabase
      .from("desk_settings")
      .select("duel_webhook")
      .eq("alliance_tag", allianceTag)
      .maybeSingle(),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (memberErr) {
    console.error("member_readings query error:", memberErr.message);
  }

  // Full historical roster (for past weeks and alias matching)
  const rosterNames = Array.from(
    new Set(
      [...(memberRows || []), ...(allDuelRows || [])]
        .map((r: any) => String(r.player_name || "").trim())
        .filter((name) => name.length > 0 && !/^\d+$/.test(name))
    )
  ).sort((a, b) => a.localeCompare(b));

  // Current active roster (strictly the single latest snapshot_id)
  const validReadings = (memberRows || []).filter((r: any) => {
    const name = String(r.player_name || "").trim();
    return name.length > 0 && !/^\d+$/.test(name);
  });

  const latestSnapshotId = validReadings[0]?.snapshot_id;

  const currentRosterNames = Array.from(
    new Set(
      validReadings
        .filter((r: any) => r.snapshot_id === latestSnapshotId)
        .map((r: any) => String(r.player_name).trim())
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

  const memberStatuses: Record<string, { status: string; note: string }> = {};
  for (const row of statusRows || []) {
    const key = String(row.player_name || "").trim().toLowerCase();
    if (key) {
      memberStatuses[key] = {
        status: String(row.status || "active"),
        note: String(row.note || ""),
      };
    }
  }

  // Build weekly summary history, previous-week lookup, and multi-week streaks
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

  const playerWeeksMap = new Map<string, Map<string, number>>();

  for (const row of allDuelRows || []) {
    const wk = String(row.week_start_date || "").trim();
    const pName = String(row.player_name || "").trim().toLowerCase();
    if (!wk || !pName) continue;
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

    if (!playerWeeksMap.has(pName)) {
      playerWeeksMap.set(pName, new Map());
    }
    playerWeeksMap.get(pName)!.set(wk, pts);
  }

  const availableWeeks = Array.from(weekMap.values()).sort((a, b) =>
    b.week_start_date.localeCompare(a.week_start_date)
  );

  // Previous week totals for trend arrows
  const prevWeekIso = weekStart ? getPreviousWeekIso(weekStart) : "";
  const prevWeekTotals: Record<string, number> = {};
  if (prevWeekIso) {
    for (const [pName, wkMap] of playerWeeksMap.entries()) {
      if (wkMap.has(prevWeekIso)) {
        prevWeekTotals[pName] = wkMap.get(prevWeekIso)!;
      }
    }
  }

  // Consecutive weeks >= baseline ending at selected week
  const orderedWeeksDesc = availableWeeks.map((w) => w.week_start_date);
  const streaks: Record<string, number> = {};
  for (const [pName, wkMap] of playerWeeksMap.entries()) {
    let streak = 0;
    for (const wk of orderedWeeksDesc) {
      if (weekStart && wk > weekStart) continue;
      const pts = wkMap.get(wk) || 0;
      if (pts >= BASELINE_WEEKLY_POINTS) {
        streak += 1;
      } else {
        break;
      }
    }
    if (streak > 0) streaks[pName] = streak;
  }

  return NextResponse.json({
    contributions: data || [],
    dailyContributions: dailyData || [],
    rosterNames,
    currentRosterNames,
    aliases,
    memberStatuses,
    prevWeekTotals,
    streaks,
    hasWebhook: Boolean(settingsRow?.duel_webhook),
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
    const aliasDedup = new Map<
      string,
      { alliance_tag: string; alias_name: string; canonical_name: string; updated_at: string }
    >();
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

// --- PATCH: Save member status/note, save webhook in desk_settings, OR post weekly Discord recap ---
export async function PATCH(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const body = await req.json();
  const action = String(body.action || "");

  if (action === "update-status") {
    const playerName = String(body.player_name || "").trim();
    const status = String(body.status || "active").trim();
    const note = String(body.note || "").trim();
    if (!playerName) {
      return NextResponse.json({ error: "player_name is required." }, { status: 400 });
    }
    const supabase = getSupabase();
    const { error } = await supabase.from("alliance_member_statuses").upsert(
      {
        alliance_tag: allianceTag,
        player_name: playerName,
        status,
        note,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "alliance_tag,player_name" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: `Updated status for ${playerName}.` });
  }

  if (action === "save-webhook") {
    const webhookUrl = String(body.webhook_url || "").trim();
    if (
      webhookUrl &&
      !webhookUrl.startsWith("https://discord.com/api/webhooks/") &&
      !webhookUrl.startsWith("https://discordapp.com/api/webhooks/")
    ) {
      return NextResponse.json(
        { error: "Please enter a valid Discord webhook URL." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from("desk_settings")
      .update({
        duel_webhook: webhookUrl,
        updated_at: new Date().toISOString(),
      })
      .eq("alliance_tag", allianceTag);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({
      ok: true,
      hasWebhook: Boolean(webhookUrl),
      message: webhookUrl
        ? `Saved Discord webhook for [${allianceTag}].`
        : `Cleared Discord webhook for [${allianceTag}].`,
    });
  }

  if (action === "discord-recap") {
    const supabase = getSupabase();
    const { data: settingsRow } = await supabase
      .from("desk_settings")
      .select("duel_webhook")
      .eq("alliance_tag", allianceTag)
      .maybeSingle();

    const webhookUrl = settingsRow?.duel_webhook?.trim();
    if (!webhookUrl) {
      return NextResponse.json(
        {
          error: `No Discord webhook configured for [${allianceTag}] yet. Add duel_webhook in Settings.`,
        },
        { status: 400 }
      );
    }

    const summaryText = String(body.content || "").trim();
    if (!summaryText) {
      return NextResponse.json({ error: "Recap content is empty." }, { status: 400 });
    }

    const hookRes = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: summaryText }),
    });

    if (!hookRes.ok) {
      return NextResponse.json(
        { error: "Discord webhook rejected the recap message." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, message: "Posted weekly duel recap to Discord." });
  }

  return NextResponse.json({ error: "Unknown PATCH action." }, { status: 400 });
}

// --- DELETE: Remove a saved alias, delete a single player's row, OR clear a whole week ---
export async function DELETE(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const aliasName = (searchParams.get("alias") || "").trim().toLowerCase();
  const playerName = (searchParams.get("player") || "").trim();
  const weekStart = (searchParams.get("week") || "").trim();
  const clearWeek = searchParams.get("clearWeek") === "1";

  const supabase = getSupabase();

  // Clear the entire selected week
  if (clearWeek && weekStart) {
    const [{ error: dailyErr }, { error: weeklyErr }] = await Promise.all([
      supabase
        .from("alliance_duel_daily_contributions")
        .delete()
        .eq("alliance_tag", allianceTag)
        .eq("week_start_date", weekStart),
      supabase
        .from("alliance_duel_contributions")
        .delete()
        .eq("alliance_tag", allianceTag)
        .eq("week_start_date", weekStart),
    ]);

    if (dailyErr || weeklyErr) {
      return NextResponse.json(
        { error: dailyErr?.message || weeklyErr?.message || "Clear week failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Cleared all duel entries for week of ${weekStart}.`,
    });
  }

  // Delete a single player's duel rows for a specific week
  if (playerName && weekStart) {
    const [{ error: dailyErr }, { error: weeklyErr }] = await Promise.all([
      supabase
        .from("alliance_duel_daily_contributions")
        .delete()
        .eq("alliance_tag", allianceTag)
        .eq("week_start_date", weekStart)
        .eq("player_name", playerName),
      supabase
        .from("alliance_duel_contributions")
        .delete()
        .eq("alliance_tag", allianceTag)
        .eq("week_start_date", weekStart)
        .eq("player_name", playerName),
    ]);

    if (dailyErr || weeklyErr) {
      return NextResponse.json(
        { error: dailyErr?.message || weeklyErr?.message || "Delete failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Deleted "${playerName}" from ${weekStart}.`,
    });
  }

  if (!aliasName) {
    return NextResponse.json(
      { error: "alias, (player + week), or (clearWeek=1 + week) query params required." },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("alliance_player_aliases")
    .delete()
    .eq("alliance_tag", allianceTag)
    .eq("alias_name", aliasName);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, message: `Deleted alias "${aliasName}".` });
}

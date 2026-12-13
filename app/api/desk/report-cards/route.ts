import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

function getPreviousWeekMonday(mondayIso: string): string {
  const d = new Date(`${mondayIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const supabase = getSupabase();

  const [{ data: reports, error }, { data: memberRows }, { data: duelRows }] =
    await Promise.all([
      supabase
        .from("player_report_cards")
        .select("*")
        .eq("alliance_tag", allianceTag)
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("member_readings")
        .select("player_id, player_name")
        .ilike("alliance_id", `%${allianceTag}%`)
        .limit(500),
      supabase
        .from("alliance_duel_contributions")
        .select("player_uid, player_name")
        .eq("alliance_tag", allianceTag)
        .limit(500),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rosterMap = new Map<string, { player_id: string; player_name: string }>();
  for (const r of [...(memberRows || []), ...(duelRows || [])]) {
    const name = String((r as any).player_name || "").trim();
    const id = String((r as any).player_id ?? (r as any).player_uid ?? "").trim();
    if (!name) continue;
    if (!rosterMap.has(name.toLowerCase()) || id) {
      rosterMap.set(name.toLowerCase(), {
        player_id: id || rosterMap.get(name.toLowerCase())?.player_id || name,
        player_name: name,
      });
    }
  }

  const roster = Array.from(rosterMap.values()).sort((a, b) =>
    a.player_name.localeCompare(b.player_name)
  );

  return NextResponse.json({
    reports: reports || [],
    roster,
  });
}

export async function POST(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const body = await req.json();
  const player_name = String(body.player_name || "").trim();
  const player_id = String(body.player_id || player_name).trim();
  const category = String(body.category || "OTHER").trim();
  const severity = String(body.severity || "warning").trim();
  const details = String(body.details || "").trim();
  const week_start_date = String(body.week_start_date || "").trim();
  const reported_by = String(body.reported_by || "Officer").trim();

  if (!player_name || !week_start_date) {
    return NextResponse.json(
      { error: "Player name and week are required." },
      { status: 400 }
    );
  }

  const supabase = getSupabase();

  const { error: insErr } = await supabase.from("player_report_cards").insert({
    alliance_tag: allianceTag,
    player_id,
    player_name,
    category,
    severity,
    details,
    week_start_date,
    reported_by,
  });

  if (insErr) {
    return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  let autoEscalatedMsg = "";

  // Check if Unshielded was logged for 2 consecutive weeks
  if (category === "UNSHIELDED") {
    const prevWeek = getPreviousWeekMonday(week_start_date);
    const { data: prevUnshielded } = await supabase
      .from("player_report_cards")
      .select("id")
      .eq("alliance_tag", allianceTag)
      .ilike("player_name", player_name)
      .eq("category", "UNSHIELDED")
      .eq("week_start_date", prevWeek)
      .limit(1);

    if (prevUnshielded && prevUnshielded.length > 0) {
      await supabase.from("desk_followups").insert({
        alliance_tag: allianceTag,
        player_id,
        player_name,
        reason: `Repeat infraction: ${player_name} logged as Unshielded for 2 consecutive weeks (${prevWeek} & ${week_start_date}).`,
        status: "open",
        officer_note: details || "Auto-flagged from Player Report Cards.",
        updated_at: new Date().toISOString(),
      });
      autoEscalatedMsg =
        " ⚠️ 2nd consecutive unshielded week detected — automatically added to Follow-up Queue!";
    }
  } else if (severity === "strike") {
    await supabase.from("desk_followups").insert({
      alliance_tag: allianceTag,
      player_id,
      player_name,
      reason: `Officer Strike logged (${category.replace(/_/g, " ")}): ${
        details || "Review conduct/activity."
      }`,
      status: "open",
      officer_note: `Reported by ${reported_by}`,
      updated_at: new Date().toISOString(),
    });
    autoEscalatedMsg = " ⚠️ Strike automatically added to Follow-up Queue!";
  }

  return NextResponse.json({
    ok: true,
    message: `Saved report card for ${player_name}.${autoEscalatedMsg}`,
  });
}

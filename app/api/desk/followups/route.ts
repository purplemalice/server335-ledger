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
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("desk_followups")
      .select("*")
      .eq("alliance_tag", allianceTag)
      .order("updated_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ followups: data || [] });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load follow-ups" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const body = await req.json();
    const { action, id, player_id, player_name, reason, status, officer_note } = body;
    const supabase = getSupabase();

    // Auto-scan live alliance roster from Last Asylum Tracker API
    if (action === "auto-scan") {
      const cleanTag = allianceTag.replace(/^\[|\]$/g, "").trim();
      const apiRes = await fetch(
        `https://api.lastasylumtracker.com/v1/alliances/335/${encodeURIComponent(cleanTag)}`,
        {
          headers: {
            "x-api-key": process.env.LAST_ASYLUM_API_KEY || "",
          },
          cache: "no-store",
        }
      );

      if (!apiRes.ok) {
        return NextResponse.json(
          { error: `Tracker API returned ${apiRes.status}` },
          { status: 502 }
        );
      }

      const apiData = await apiRes.json();
      const members = Array.isArray(apiData?.members) ? apiData.members : [];

      const { data: existing } = await supabase
        .from("desk_followups")
        .select("player_id, status")
        .eq("alliance_tag", allianceTag)
        .neq("status", "resolved");

      const activeIds = new Set((existing || []).map((e) => String(e.player_id)));
      const toInsert: any[] = [];

      for (const m of members) {
        const pid = String(m.id ?? m.player_id ?? "");
        const pname = String(m.name ?? m.player_name ?? "").trim();
        if (!pid || !pname || activeIds.has(pid)) continue;

        const reasons: string[] = [];
        if (m.active === false) reasons.push("Inactive status");
        if (typeof m.daily_tech === "number" && m.daily_tech === 0) reasons.push("0 daily tech");
        if (typeof m.daily_honor === "number" && m.daily_honor === 0) reasons.push("0 daily honor");

        if (reasons.length > 0) {
          toInsert.push({
            alliance_tag: allianceTag,
            player_id: pid,
            player_name: pname,
            reason: reasons.join(" · "),
            status: "open",
            officer_note: "",
            updated_at: new Date().toISOString(),
          });
        }
      }

      if (toInsert.length > 0) {
        const { error: insErr } = await supabase.from("desk_followups").insert(toInsert);
        if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message:
          toInsert.length > 0
            ? `Added ${toInsert.length} member(s) to [${allianceTag}] follow-up queue.`
            : "All members active & donating — 0 new flags!",
      });
    }

    if (id) {
      const { error } = await supabase
        .from("desk_followups")
        .update({
          status: status ?? "open",
          officer_note: officer_note ?? "",
          reason: reason ?? "",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("alliance_tag", allianceTag);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Follow-up updated." });
    }

    if (!player_id || !player_name) {
      return NextResponse.json({ error: "Player ID and name are required." }, { status: 400 });
    }

    const { error } = await supabase.from("desk_followups").insert({
      alliance_tag: allianceTag,
      player_id: String(player_id),
      player_name,
      reason: reason || "Activity check",
      status: status || "open",
      officer_note: officer_note || "",
      updated_at: new Date().toISOString(),
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: `Flagged ${player_name} for follow-up.` });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

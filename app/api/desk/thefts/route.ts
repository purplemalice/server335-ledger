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
      .from("desk_thefts")
      .select("*")
      .eq("alliance_tag", allianceTag)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ thefts: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load thefts" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const body = await req.json();
    const {
      action,
      id,
      victim_name,
      attacker_name,
      attacker_alliance,
      incident_date,
      status,
      notes,
      alertLeaders,
    } = body;

    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase
        .from("desk_thefts")
        .delete()
        .eq("id", id)
        .eq("alliance_tag", allianceTag);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Theft record deleted." });
    }

    if (action === "status" && id) {
      const { error } = await supabase
        .from("desk_thefts")
        .update({ status: status || "open" })
        .eq("id", id)
        .eq("alliance_tag", allianceTag);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: `Marked as ${status}.` });
    }

    if (!victim_name?.trim() || !attacker_name?.trim() || !incident_date) {
      return NextResponse.json(
        { error: "Victim, attacker, and date are required." },
        { status: 400 }
      );
    }

    const { error } = await supabase.from("desk_thefts").insert({
      alliance_tag: allianceTag,
      victim_name: victim_name.trim(),
      attacker_name: attacker_name.trim(),
      attacker_alliance: attacker_alliance?.trim() || "",
      incident_date,
      status: status || "open",
      notes: notes?.trim() || "",
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (alertLeaders) {
      const { data: settings } = await supabase
        .from("desk_settings")
        .select("thefts_webhook, leaders_webhook")
        .eq("alliance_tag", allianceTag)
        .maybeSingle();

      const targetWebhook =
        (settings?.thefts_webhook || "").trim() ||
        (settings?.leaders_webhook || "").trim();

      if (targetWebhook) {
        const attackerTag = attacker_alliance?.trim() ? `[${attacker_alliance.trim()}] ` : "";
        await fetch(targetWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `🚨 **[${allianceTag}] Theft Logged**\nVictim: **${victim_name.trim()}**\nAttacker: **${attackerTag}${attacker_name.trim()}**\nDate: ${incident_date}${
              notes?.trim() ? `\nNotes: ${notes.trim()}` : ""
            }`,
          }),
        });
      }
    }

    return NextResponse.json({ ok: true, message: "Theft logged!" });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

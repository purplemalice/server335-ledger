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
      .from("desk_caravans")
      .select("*")
      .eq("alliance_tag", allianceTag)
      .order("run_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ caravans: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load caravans" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const body = await req.json();
    const { action, id, player_name, run_date, status, escort_name, notes } = body;
    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase
        .from("desk_caravans")
        .delete()
        .eq("id", id)
        .eq("alliance_tag", allianceTag);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Caravan entry removed." });
    }

    if (!player_name?.trim() || !run_date) {
      return NextResponse.json({ error: "Player name and date are required." }, { status: 400 });
    }

    const { error } = await supabase.from("desk_caravans").insert({
      alliance_tag: allianceTag,
      player_name: player_name.trim(),
      run_date,
      status: status || "completed",
      escort_name: escort_name?.trim() || "",
      notes: notes?.trim() || "",
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    try {
      const { data: settings } = await supabase
        .from("desk_settings")
        .select("caravan_webhook")
        .eq("alliance_tag", allianceTag)
        .single();

      if (settings?.caravan_webhook?.trim()) {
        await fetch(settings.caravan_webhook.trim(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            embeds: [
              {
                title: `[${allianceTag}] Caravan Logged`,
                color: 0x10b981,
                fields: [
                  { name: "Member", value: player_name.trim(), inline: true },
                  { name: "Date", value: run_date, inline: true },
                  { name: "Status", value: status || "completed", inline: true },
                  ...(escort_name?.trim()
                    ? [{ name: "Escort", value: escort_name.trim(), inline: true }]
                    : []),
                  ...(notes?.trim() ? [{ name: "Notes", value: notes.trim(), inline: false }] : []),
                ],
                timestamp: new Date().toISOString(),
              },
            ],
          }),
        });
      }
    } catch (discordErr) {
      console.error("Caravan Discord webhook failed:", discordErr);
    }

    return NextResponse.json({ ok: true, message: "Caravan run logged!" });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

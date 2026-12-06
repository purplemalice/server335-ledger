import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function GET() {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("desk_caravans")
      .select("*")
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
    const body = await req.json();
    const { adminPassword, action, id, player_name, run_date, status, escort_name, notes } = body;

    if (!process.env.ADMIN_PASSWORD || adminPassword !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid officer password." }, { status: 401 });
    }

    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase.from("desk_caravans").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Caravan entry removed." });
    }

    if (!player_name?.trim() || !run_date) {
      return NextResponse.json({ error: "Player name and date are required." }, { status: 400 });
    }

    const { error } = await supabase.from("desk_caravans").insert({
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
        .select("caravan_webhook, alliance_tag")
        .eq("id", 1)
        .single();

      if (settings?.caravan_webhook?.trim()) {
        const tag = settings.alliance_tag || "NODC";
        await fetch(settings.caravan_webhook.trim(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            embeds: [
              {
                title: `[${tag}] Caravan Logged`,
                color: 0x10b981,
                fields: [
                  { name: "Member", value: player_name.trim(), inline: true },
                  { name: "Date", value: run_date, inline: true },
                  { name: "Status", value: status || "completed", inline: true },
                  ...(escort_name?.trim() ? [{ name: "Escort", value: escort_name.trim(), inline: true }] : []),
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

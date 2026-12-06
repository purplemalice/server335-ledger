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
      .from("desk_thefts")
      .select("*")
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
    const body = await req.json();
    const {
      adminPassword,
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

    if (!process.env.ADMIN_PASSWORD || adminPassword !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid officer password." }, { status: 401 });
    }

    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase.from("desk_thefts").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Theft record deleted." });
    }

    if (action === "status" && id) {
      const { error } = await supabase
        .from("desk_thefts")
        .update({ status: status || "open" })
        .eq("id", id);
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
        .select("leaders_webhook")
        .eq("id", 1)
        .single();

      if (settings?.leaders_webhook) {
        const tag = attacker_alliance?.trim() ? `[${attacker_alliance.trim()}] ` : "";
        await fetch(settings.leaders_webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `🚨 **Theft Logged**\nVictim: **${victim_name.trim()}**\nAttacker: **${tag}${attacker_name.trim()}**\nDate: ${incident_date}${notes?.trim() ? `\nNotes: ${notes.trim()}` : ""}`,
          }),
        });
      }
    }

    return NextResponse.json({ ok: true, message: "Theft logged!" });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

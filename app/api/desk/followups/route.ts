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
      .from("desk_followups")
      .select("*")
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
    const body = await req.json();
    const { adminPassword, id, player_id, player_name, reason, status, officer_note } = body;

    if (!process.env.ADMIN_PASSWORD || adminPassword !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid officer password." }, { status: 401 });
    }

    const supabase = getSupabase();

    if (id) {
      const { error } = await supabase
        .from("desk_followups")
        .update({
          status: status ?? "open",
          officer_note: officer_note ?? "",
          reason: reason ?? "",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Follow-up updated." });
    }

    if (!player_id || !player_name) {
      return NextResponse.json({ error: "Player ID and name are required." }, { status: 400 });
    }

    const { error } = await supabase.from("desk_followups").insert({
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

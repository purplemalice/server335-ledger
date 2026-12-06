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
      .from("desk_calendar")
      .select("*")
      .order("event_date", { ascending: true })
      .order("event_time_utc", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ events: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load calendar" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      adminPassword,
      action,
      id,
      title,
      event_date,
      event_time_utc,
      category,
      notes,
      visible_to_members,
    } = body;

    if (!process.env.ADMIN_PASSWORD || adminPassword !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid officer password." }, { status: 401 });
    }

    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase.from("desk_calendar").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Event removed." });
    }

    if (!title?.trim() || !event_date) {
      return NextResponse.json({ error: "Event title and date are required." }, { status: 400 });
    }

    const { error } = await supabase.from("desk_calendar").insert({
      title: title.trim(),
      event_date,
      event_time_utc: event_time_utc || "00:00",
      category: category || "Event",
      notes: notes?.trim() || "",
      visible_to_members: visible_to_members !== false,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: "Event added to calendar!" });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

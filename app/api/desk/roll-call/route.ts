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
    const { data: calls, error: cErr } = await supabase
      .from("desk_roll_calls")
      .select("*")
      .eq("alliance_tag", allianceTag)
      .order("is_open", { ascending: false })
      .order("event_date", { ascending: true });

    if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 });

    const callIds = (calls || []).map((c) => c.id);
    let entries: any[] = [];

    if (callIds.length > 0) {
      const { data: entryRows, error: eErr } = await supabase
        .from("desk_roll_call_entries")
        .select("*")
        .in("roll_call_id", callIds)
        .order("updated_at", { ascending: false });

      if (eErr) return NextResponse.json({ error: eErr.message }, { status: 500 });
      entries = entryRows || [];
    }

    const byCall = new Map<number, any[]>();
    entries.forEach((e) => {
      const list = byCall.get(e.roll_call_id) || [];
      list.push(e);
      byCall.set(e.roll_call_id, list);
    });

    const rollCalls = (calls || []).map((c) => ({
      ...c,
      entries: byCall.get(c.id) || [],
    }));

    return NextResponse.json({ rollCalls });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load roll calls" },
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
    const { action } = body;
    const supabase = getSupabase();

    // Member RSVP
    if (action === "rsvp") {
      const { roll_call_id, player_name, status, role, note } = body;
      if (!roll_call_id || !player_name?.trim()) {
        return NextResponse.json(
          { error: "Roll call and player name are required." },
          { status: 400 }
        );
      }

      // Verify roll call belongs to this alliance
      const { data: call } = await supabase
        .from("desk_roll_calls")
        .select("id")
        .eq("id", roll_call_id)
        .eq("alliance_tag", allianceTag)
        .single();

      if (!call) {
        return NextResponse.json({ error: "Roll call not found for this alliance." }, { status: 404 });
      }

      const { error } = await supabase.from("desk_roll_call_entries").upsert(
        {
          roll_call_id,
          player_name: player_name.trim(),
          status: status || "in",
          role: role?.trim() || "",
          note: note?.trim() || "",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "roll_call_id,player_name" }
      );

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: `RSVP saved for ${player_name.trim()}!` });
    }

    if (action === "create") {
      const { title, event_date, event_time_utc, notes, announceToDiscord } = body;
      if (!title?.trim() || !event_date) {
        return NextResponse.json({ error: "Title and date are required." }, { status: 400 });
      }

      const { error } = await supabase.from("desk_roll_calls").insert({
        alliance_tag: allianceTag,
        title: title.trim(),
        event_date,
        event_time_utc: event_time_utc || "00:00",
        notes: notes?.trim() || "",
        is_open: true,
      });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });

      if (announceToDiscord) {
        const { data: settings } = await supabase
          .from("desk_settings")
          .select("members_webhook")
          .eq("alliance_tag", allianceTag)
          .single();

        if (settings?.members_webhook) {
          await fetch(settings.members_webhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: `📋 **[${allianceTag}] Roll Call Open: ${title.trim()}**\nDate: ${event_date} · ${event_time_utc || "00:00"} ST (UTC)${notes?.trim() ? `\n${notes.trim()}` : ""}`,
            }),
          });
        }
      }

      return NextResponse.json({ ok: true, message: "Roll call created!" });
    }

    if (action === "toggle" && body.id) {
      const { error } = await supabase
        .from("desk_roll_calls")
        .update({ is_open: Boolean(body.is_open) })
        .eq("id", body.id)
        .eq("alliance_tag", allianceTag);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({
        ok: true,
        message: body.is_open ? "Roll call reopened." : "Roll call closed.",
      });
    }

    if (action === "delete" && body.id) {
      const { error } = await supabase
        .from("desk_roll_calls")
        .delete()
        .eq("id", body.id)
        .eq("alliance_tag", allianceTag);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Roll call deleted." });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Request failed" }, { status: 500 });
  }
}

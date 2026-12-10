import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

const DEFAULT_SERVER_OFFSET_HOURS = -2;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

function toUnixSeconds(
  eventDate: string,
  eventTimeSt: string,
  offsetHours = DEFAULT_SERVER_OFFSET_HOURS
): number | null {
  const cleanTime = (eventTimeSt || "00:00").slice(0, 5);
  const dateMatch = eventDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = cleanTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  // Server Time is UTC-2, so true UTC is +2 hours ahead: hour - (-2) = hour + 2
  const utcMs = Date.UTC(year, month, day, hour - offsetHours, minute, 0);
  return Number.isNaN(utcMs) ? null : Math.floor(utcMs / 1000);
}

export async function GET() {
  try {
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("desk_calendar")
      .select("*")
      .eq("alliance_tag", allianceTag)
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
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const body = await req.json();
    const {
      action,
      id,
      title,
      event_date,
      event_time_utc,
      server_timezone_offset_hours,
      category,
      notes,
      visible_to_members,
      announceToDiscord,
    } = body;

    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase
        .from("desk_calendar")
        .delete()
        .eq("id", id)
        .eq("alliance_tag", allianceTag);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Event removed." });
    }

    if (!title?.trim() || !event_date) {
      return NextResponse.json({ error: "Event title and date are required." }, { status: 400 });
    }

    const cleanTime = event_time_utc || "00:00";
    const isPublic = visible_to_members !== false;
    const offsetHours =
      typeof server_timezone_offset_hours === "number"
        ? server_timezone_offset_hours
        : DEFAULT_SERVER_OFFSET_HOURS;

    const { error } = await supabase.from("desk_calendar").insert({
      alliance_tag: allianceTag,
      title: title.trim(),
      event_date,
      event_time_utc: cleanTime,
      category: category || "Event",
      notes: notes?.trim() || "",
      visible_to_members: isPublic,
      reminded_60m: false,
      reminded_15m: false,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (announceToDiscord) {
      const { data: settings } = await supabase
        .from("desk_settings")
        .select("members_webhook, leaders_webhook")
        .eq("alliance_tag", allianceTag)
        .single();

      const webhookUrl = isPublic ? settings?.members_webhook : settings?.leaders_webhook;
      if (webhookUrl) {
        const unix = toUnixSeconds(event_date, cleanTime, offsetHours);
        const countdown = unix
          ? `<t:${unix}:F> (<t:${unix}:R>)`
          : `${event_date} · ${cleanTime} ST (UTC${offsetHours >= 0 ? `+${offsetHours}` : offsetHours})`;

        await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            embeds: [
              {
                title: `📅 [${allianceTag}] ${title.trim()}`,
                description: `**Category:** ${category || "Event"}\n**Starts:** ${countdown}${
                  notes?.trim() ? `\n\n${notes.trim()}` : ""
                }`,
                color: 0xf472b6,
              },
            ],
          }),
        });
      }
    }

    return NextResponse.json({ ok: true, message: "Event added to calendar!" });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

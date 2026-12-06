import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const secret = process.env.CRON_SECRET;
    if (secret && authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const job = searchParams.get("job") || "shield";
    const supabase = getSupabase();

    const { data: settings, error: sErr } = await supabase
      .from("desk_settings")
      .select("shield_webhook, members_webhook")
      .eq("id", 1)
      .single();

    if (sErr || !settings) {
      return NextResponse.json({ error: "Alliance settings not found." }, { status: 400 });
    }

    if (job === "shield") {
      if (!settings.shield_webhook) {
        return NextResponse.json({ error: "No shield_webhook configured." }, { status: 400 });
      }
      const res = await fetch(settings.shield_webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content:
            "🛡️ **Friday Shield-Up Reminder [NODC]**\nRaid / Kill Event is coming up. Pop your shields, recall gatherers, and check your garrison before reset!",
        }),
      });
      if (!res.ok) {
        return NextResponse.json({ error: `Discord returned ${res.status}` }, { status: 500 });
      }
      return NextResponse.json({ ok: true, job: "shield" });
    }

    if (job === "week-ahead") {
      if (!settings.members_webhook) {
        return NextResponse.json({ error: "No members_webhook configured." }, { status: 400 });
      }

      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const nextWeek = new Date(now.getTime() + 7 * 86400_000).toISOString().slice(0, 10);

      const { data: events } = await supabase
        .from("desk_calendar")
        .select("*")
        .eq("visible_to_members", true)
        .gte("event_date", today)
        .lte("event_date", nextWeek)
        .order("event_date", { ascending: true })
        .order("event_time_utc", { ascending: true });

      const lines =
        events && events.length > 0
          ? events.map(
              (e: any) =>
                `• **${e.event_date} ${e.event_time_utc} ST** — ${e.title} (${e.category})`
            )
          : ["• No scheduled events yet — check `/desk/calendar` for updates."];

      const res = await fetch(settings.members_webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `📅 **[NODC] Week Ahead (Server Time / UTC)**\n\n${lines.join("\n")}`,
        }),
      });
      if (!res.ok) {
        return NextResponse.json({ error: `Discord returned ${res.status}` }, { status: 500 });
      }
      return NextResponse.json({ ok: true, job: "week-ahead", count: events?.length || 0 });
    }

    return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Cron failed" }, { status: 500 });
  }
}

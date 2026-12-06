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
      .from("desk_notices")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ notices: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load notices" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { adminPassword, action, id, title, content, channel } = body;

    if (!process.env.ADMIN_PASSWORD || adminPassword !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid officer password." }, { status: 401 });
    }

    const supabase = getSupabase();

    if (action === "delete" && id) {
      const { error } = await supabase.from("desk_notices").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Notice deleted." });
    }

    if (!title?.trim() || !content?.trim()) {
      return NextResponse.json({ error: "Title and message body are required." }, { status: 400 });
    }

    let published = false;
    const target = channel || "none";

    if (target !== "none") {
      const { data: settings } = await supabase
        .from("desk_settings")
        .select("leaders_webhook, members_webhook, shield_webhook")
        .eq("id", 1)
        .single();

      const webhookMap: Record<string, string | undefined> = {
        leaders: settings?.leaders_webhook,
        members: settings?.members_webhook,
        shield: settings?.shield_webhook,
      };

      const webhookUrl = webhookMap[target];
      if (!webhookUrl) {
        return NextResponse.json(
          { error: `No ${target} webhook configured in Alliance Settings.` },
          { status: 400 }
        );
      }

      const discordRes = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `📢 **${title.trim()}**\n\n${content.trim()}`,
        }),
      });

      if (!discordRes.ok) {
        return NextResponse.json(
          { error: `Discord webhook returned ${discordRes.status}` },
          { status: 400 }
        );
      }
      published = true;
    }

    const { error } = await supabase.from("desk_notices").insert({
      title: title.trim(),
      body: content.trim(),
      channel: target,
      published_to_discord: published,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({
      ok: true,
      message: published ? `Notice saved and posted to Discord (${target})!` : "Notice saved.",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save notice" }, { status: 500 });
  }
}

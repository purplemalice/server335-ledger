import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function GET() {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("desk_settings")
    .select(
      "alliance_tag, alliance_name, leaders_webhook, members_webhook, shield_webhook, caravan_webhook, thefts_webhook"
    )
    .eq("alliance_tag", allianceTag)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Alliance settings not found." }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const allianceTag = await getDeskAllianceTag();
  if (!allianceTag) {
    return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
  }

  const body = await req.json();

  // Test a single webhook URL
  if (body.action === "test-webhook") {
    const url = String(body.webhookUrl || "").trim();
    if (!url.startsWith("https://discord.com/api/webhooks/")) {
      return NextResponse.json({ error: "Enter a valid Discord webhook URL first." }, { status: 400 });
    }

    const discordRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            title: `[${allianceTag}] Officers' Desk Connected`,
            description: "Test webhook successful! Your alliance desk can post here.",
            color: 0xf472b6,
          },
        ],
      }),
    });

    if (!discordRes.ok) {
      return NextResponse.json(
        { error: `Discord returned status ${discordRes.status}` },
        { status: 400 }
      );
    }

    return NextResponse.json({ message: "Test message sent!" });
  }

  // Save webhooks + optional new desk password for this alliance
  const updates: Record<string, string | null> = {
    alliance_name: body.alliance_name ? String(body.alliance_name).trim() : allianceTag,
    leaders_webhook: body.leaders_webhook ? String(body.leaders_webhook).trim() : null,
    members_webhook: body.members_webhook ? String(body.members_webhook).trim() : null,
    shield_webhook: body.shield_webhook ? String(body.shield_webhook).trim() : null,
    caravan_webhook: body.caravan_webhook ? String(body.caravan_webhook).trim() : null,
    thefts_webhook: body.thefts_webhook ? String(body.thefts_webhook).trim() : null,
  };

  if (body.newPassword && String(body.newPassword).trim().length >= 4) {
    updates.desk_password = String(body.newPassword).trim();
  }

  const supabase = getSupabase();
  const { error } = await supabase
    .from("desk_settings")
    .update(updates)
    .eq("alliance_tag", allianceTag);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: `Saved settings for [${allianceTag}]!` });
}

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
      .from("desk_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { adminPassword, action, webhookUrl, ...fields } = body;

    if (!process.env.ADMIN_PASSWORD || adminPassword !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Invalid officer password." }, { status: 401 });
    }

    if (action === "test-webhook") {
      if (!webhookUrl) {
        return NextResponse.json({ error: "Enter a Discord webhook URL first." }, { status: 400 });
      }
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          embeds: [
            {
              title: "✅ Server 335 Ledger — Webhook Connected",
              description: "Officers Desk Discord integration is working.",
              color: 0x10b981,
            },
          ],
        }),
      });
      if (!res.ok) {
        return NextResponse.json({ error: `Discord returned ${res.status}` }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from("desk_settings")
      .upsert({
        id: 1,
        alliance_tag: fields.alliance_tag ?? "A335",
        alliance_name: fields.alliance_name ?? "Alliance 335",
        leaders_webhook: fields.leaders_webhook ?? "",
        members_webhook: fields.members_webhook ?? "",
        shield_webhook: fields.shield_webhook ?? "",
        caravan_webhook: fields.caravan_webhook ?? "",
        features: fields.features ?? {},
        updated_at: new Date().toISOString(),
      });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save settings" }, { status: 500 });
  }
}

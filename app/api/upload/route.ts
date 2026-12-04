import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

export async function POST(req: Request) {
  const supabase = createClient(
    cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
  );

  const { adminPassword, eventName, snapshotType, rows } = await req.json();

  if (adminPassword !== (process.env.ADMIN_PASSWORD || "").trim()) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  const { data: event, error: eventErr } = await supabase
    .from("events")
    .upsert({ server_id: 335, name: eventName }, { onConflict: "server_id,name" })
    .select()
    .single();

  if (eventErr) return NextResponse.json({ error: eventErr.message }, { status: 500 });

  const { data: snapshot, error: snapErr } = await supabase
    .from("snapshots")
    .insert({
      event_id: event.id,
      label: snapshotType,
      captured_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (snapErr) return NextResponse.json({ error: snapErr.message }, { status: 500 });

  const formattedRows = rows.map((r: Record<string, string | number>) => ({
    snapshot_id: snapshot.id,
    alliance_id: String(r.alliance_tag || "UNK").trim(),
    alliance_name: String(r.alliance_name || r.alliance_tag || "Unknown").trim(),
    player_id: String(r.player_id || r.player_name).trim(),
    player_name: String(r.player_name).trim(),
    might: Number(r.might) || 0,
    kills: Number(r.kills) || 0,
  }));

  const { error: insertErr } = await supabase.from("member_readings").insert(formattedRows);
  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

  return NextResponse.json({ ok: true, snapshotId: snapshot.id, count: formattedRows.length });
}

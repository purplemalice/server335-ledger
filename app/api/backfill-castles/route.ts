import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

export async function POST(req: Request) {
  try {
    const { adminPassword } = await req.json();

    if (adminPassword !== (process.env.ADMIN_PASSWORD || "").trim()) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }

    const laKey = (process.env.LASTASYLUM_API_KEY || "").trim();
    if (!laKey) {
      return NextResponse.json(
        { error: "LASTASYLUM_API_KEY is missing in Vercel Environment Variables." },
        { status: 500 }
      );
    }

    const supabase = createClient(
      cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
      (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
    );

    // Find all distinct player_ids missing a castle_level
    const { data: rows, error: fetchErr } = await supabase
      .from("member_readings")
      .select("player_id")
      .is("castle_level", null)
      .limit(2000);

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }

    const uniqueIds = Array.from(
      new Set((rows ?? []).map((r) => String(r.player_id)).filter(Boolean))
    );

    if (uniqueIds.length === 0) {
      return NextResponse.json({
        ok: true,
        updatedCount: 0,
        remaining: 0,
        message: "All players already have castle levels!",
      });
    }

    // Process up to 150 players per call in fast parallel batches of 15
    const chunk = uniqueIds.slice(0, 150);
    const batchSize = 15;
    let updatedCount = 0;

    for (let i = 0; i < chunk.length; i += batchSize) {
      const batch = chunk.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (pid) => {
          try {
            const res = await fetch(
              `https://lastasylum.gg/api/v1/players/${encodeURIComponent(pid)}`,
              {
                headers: { "X-API-Key": laKey, Accept: "application/json" },
                cache: "no-store",
              }
            );
            if (!res.ok) return null;
            const data = await res.json();
            const castle = Number(data?.castle ?? data?.level);
            return Number.isFinite(castle) && castle > 0 ? { pid, castle } : null;
          } catch {
            return null;
          }
        })
      );

      for (const item of results) {
        if (!item) continue;
        const { error: updErr } = await supabase
          .from("member_readings")
          .update({ castle_level: item.castle })
          .eq("player_id", item.pid);
        if (!updErr) updatedCount++;
      }
    }

    return NextResponse.json({
      ok: true,
      updatedCount,
      remaining: Math.max(0, uniqueIds.length - chunk.length),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

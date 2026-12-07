import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getLapAlliance } from "@/lib/lapApi";

const SERVER_ID = 335;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      adminPassword,
      eventName = `Server 335 Sync ${new Date().toISOString().slice(0, 10)}`,
      snapshotType = "manual",
      tags: requestedTags,
      fresh = false,
    } = body;

    // Allow either Admin Password or Vercel Cron Secret
    const authHeader = req.headers.get("authorization");
    const isCronAuth =
      Boolean(process.env.CRON_SECRET) && authHeader === `Bearer ${process.env.CRON_SECRET}`;
    const isAdminAuth =
      Boolean(process.env.ADMIN_PASSWORD) && adminPassword === process.env.ADMIN_PASSWORD;

    if (!isCronAuth && !isAdminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = getSupabase();

    // 1. Load previous snapshot to get tracked alliance tags and carry forward kills
    const { data: prevSnap } = await supabase
      .from("snapshots")
      .select("id")
      .order("captured_at", { ascending: false })
      .limit(1)
      .single();

    const prevKillsByPid = new Map<string, number>();
    const prevTags = new Set<string>();

    if (prevSnap?.id) {
      const { data: prevRows } = await supabase
        .from("member_readings")
        .select("alliance_id, player_id, kills")
        .eq("snapshot_id", prevSnap.id);

      for (const row of prevRows || []) {
        if (row.alliance_id) prevTags.add(String(row.alliance_id).trim());
        if (row.player_id && row.kills != null) {
          prevKillsByPid.set(String(row.player_id), Number(row.kills) || 0);
        }
      }
    }

    const tagsToSync: string[] =
      Array.isArray(requestedTags) && requestedTags.length > 0
        ? requestedTags.map((t: string) => String(t).replace(/^\[|\]$/g, "").trim()).filter(Boolean)
        : prevTags.size > 0
          ? Array.from(prevTags)
          : ["NODC"];

    // 2. Fetch alliance rosters from lastasylumtracker.com in batches of 5
    const fetchedRows: Array<{
      alliance_id: string;
      alliance_name: string;
      player_id: string;
      player_name: string;
      might: number;
      kills: number;
      castle_level: number | null;
    }> = [];
    const errors: string[] = [];

    const BATCH_SIZE = 5;
    for (let i = 0; i < tagsToSync.length; i += BATCH_SIZE) {
      const batch = tagsToSync.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((tag) => getLapAlliance(SERVER_ID, tag, Boolean(fresh)))
      );

      results.forEach((res, idx) => {
        const tag = batch[idx];
        if (res.status === "rejected") {
          errors.push(`${tag}: ${res.reason?.message || "fetch failed"}`);
          return;
        }

        const raw = res.value;
        const alliance = raw.alliance || raw.data || raw;
        const members = Array.isArray(alliance.members)
          ? alliance.members
          : Array.isArray(raw.members)
            ? raw.members
            : [];

        const resolvedTag = String(alliance.abbreviation || alliance.tag || tag).trim();
        const resolvedName = String(alliance.name || resolvedTag).trim();

        for (const m of members) {
          const pid = String(m.uid ?? m.id ?? "").trim();
          if (!pid) continue;

          const castleRaw =
            m.sanctuary?.lv ?? m.sanctuary_level ?? m.sanctuary ?? m.castle_level ?? null;

          fetchedRows.push({
            alliance_id: resolvedTag,
            alliance_name: resolvedName,
            player_id: pid,
            player_name: String(m.name || m.nick || pid).trim(),
            might: Number(m.power) || 0,
            kills: m.kills != null ? Number(m.kills) || 0 : prevKillsByPid.get(pid) ?? 0,
            castle_level:
              castleRaw != null && !Number.isNaN(Number(castleRaw)) ? Number(castleRaw) : null,
          });
        }
      });
    }

    if (fetchedRows.length === 0) {
      return NextResponse.json(
        { error: "No member rows returned from lastasylumtracker.com", details: errors },
        { status: 502 }
      );
    }

    // 3. Upsert event and create snapshot
    const { data: event, error: evErr } = await supabase
      .from("events")
      .upsert(
        { server_id: SERVER_ID, name: String(eventName).trim() },
        { onConflict: "server_id,name" }
      )
      .select("id")
      .single();

    if (evErr || !event) {
      return NextResponse.json({ error: evErr?.message || "Failed to upsert event" }, { status: 500 });
    }

    const { data: snapshot, error: snapErr } = await supabase
      .from("snapshots")
      .insert({
        event_id: event.id,
        label: snapshotType,
        captured_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (snapErr || !snapshot) {
      return NextResponse.json(
        { error: snapErr?.message || "Failed to create snapshot" },
        { status: 500 }
      );
    }

    // 4. Insert member_readings in chunks of 500
    const formattedRows = fetchedRows.map((r) => ({
      snapshot_id: snapshot.id,
      ...r,
    }));

    for (let i = 0; i < formattedRows.length; i += 500) {
      const chunk = formattedRows.slice(i, i + 500);
      const { error: insErr } = await supabase.from("member_readings").insert(chunk);
      if (insErr) {
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }
    }

    // 5. Upsert daily 30-day player_might_snapshots (1 point per player_uid per UTC day)
    const snapshotDate = new Date().toISOString().slice(0, 10);
    const dailyMap = new Map<
      string,
      {
        alliance_tag: string;
        player_uid: string;
        player_name: string;
        might: number;
        kills: number;
        snapshot_date: string;
      }
    >();

    for (const r of fetchedRows) {
      dailyMap.set(r.player_id, {
        alliance_tag: r.alliance_id.toUpperCase(),
        player_uid: r.player_id,
        player_name: r.player_name,
        might: r.might,
        kills: r.kills,
        snapshot_date: snapshotDate,
      });
    }

    const dailySnapshots = Array.from(dailyMap.values());
    let dailySnapshotsRecorded = 0;
    let dailySnapshotWarning: string | null = null;

    for (let i = 0; i < dailySnapshots.length; i += 500) {
      const chunk = dailySnapshots.slice(i, i + 500);
      const { error: snapUpsertErr } = await supabase
        .from("player_might_snapshots")
        .upsert(chunk, { onConflict: "player_uid,snapshot_date" });

      if (snapUpsertErr) {
        dailySnapshotWarning = snapUpsertErr.message;
        break;
      }
      dailySnapshotsRecorded += chunk.length;
    }

    return NextResponse.json({
      ok: true,
      snapshot_id: snapshot.id,
      alliances_synced: tagsToSync.length - errors.length,
      members_synced: formattedRows.length,
      daily_snapshots_recorded: dailySnapshotsRecorded,
      ...(dailySnapshotWarning ? { daily_snapshot_warning: dailySnapshotWarning } : {}),
      errors,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Sync failed" }, { status: 500 });
  }
}

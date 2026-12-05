import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

export async function POST(req: Request) {
  try {
    const { adminPassword, eventName, snapshotType, kvkWeek } = await req.json();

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

    const headers = {
      "X-API-Key": laKey,
      Accept: "application/json",
    };

    const weekParam = kvkWeek?.trim()
      ? `&week=${encodeURIComponent(kvkWeek.trim())}`
      : "";

    const [serverAlliancesRes, boardsRes, kvkAlliancesRes, kvkBattleRes] = await Promise.all([
      fetch("https://lastasylum.gg/api/v1/servers/335/alliances?limit=32", {
        headers,
        cache: "no-store",
      }).catch(() => null),
      fetch("https://lastasylum.gg/api/v1/servers/335/boards?limit=32", {
        headers,
        cache: "no-store",
      }),
      fetch(
        `https://lastasylum.gg/api/v1/servers/335/kvk?board=alliances&limit=32${weekParam}`,
        { headers, cache: "no-store" }
      ),
      fetch(
        `https://lastasylum.gg/api/v1/servers/335/kvk?board=battle&limit=32${weekParam}`,
        { headers, cache: "no-store" }
      ),
    ]);

    if (!boardsRes.ok) {
      const errText = await boardsRes.text();
      return NextResponse.json(
        { error: `LastAsylum boards error (${boardsRes.status}): ${errText}` },
        { status: 502 }
      );
    }

    const serverAlliancesData =
      serverAlliancesRes && serverAlliancesRes.ok
        ? await serverAlliancesRes.json()
        : null;
    const boards = await boardsRes.json();
    const kvkAlliancesData = kvkAlliancesRes.ok ? await kvkAlliancesRes.json() : null;
    const kvkBattleData = kvkBattleRes.ok ? await kvkBattleRes.json() : null;

    // Build a lookup of castle levels from server power/kills boards if present
    const boardCastleMap = new Map<string, number>();
    for (const p of [
      ...(boards?.players?.power ?? []),
      ...(boards?.players?.kills ?? []),
    ]) {
      const c = Number(p?.castle ?? p?.castleLevel ?? p?.level);
      if (p?.id && Number.isFinite(c) && c > 0) {
        boardCastleMap.set(String(p.id), c);
      }
    }

    const allianceMap = new Map<string, { id: string; tag: string; name: string }>();

    const directAlliances = Array.isArray(serverAlliancesData)
      ? serverAlliancesData
      : serverAlliancesData?.alliances ?? serverAlliancesData?.rows ?? [];

    for (const a of [
      ...directAlliances,
      ...(boards?.alliances?.power ?? []),
      ...(boards?.alliances?.kills ?? []),
    ]) {
      if (a?.id) {
        allianceMap.set(String(a.id), {
          id: String(a.id),
          tag: String(a.tag || a.name || "UNK"),
          name: String(a.name || a.tag || "Unknown"),
        });
      }
    }

    for (const row of [
      ...(kvkAlliancesData?.rows ?? kvkAlliancesData?.board ?? []),
      ...(kvkBattleData?.rows ?? kvkBattleData?.board ?? []),
    ]) {
      if (row?.id && !allianceMap.has(String(row.id))) {
        allianceMap.set(String(row.id), {
          id: String(row.id),
          tag: String(row.tag || row.name || "UNK"),
          name: String(row.name || "Unknown"),
        });
      }
    }

    const memberRowsMap = new Map<
      string,
      {
        alliance_id: string;
        alliance_name: string;
        player_id: string;
        player_name: string;
        might: number;
        kills: number;
        castle_level: number | null;
      }
    >();

    const allianceIdToTag = new Map<string, string>();
    const allianceList = Array.from(allianceMap.values()).slice(0, 32);
    const batchSize = 5;

    for (let i = 0; i < allianceList.length; i += batchSize) {
      const batch = allianceList.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (alliance) => {
          const res = await fetch(
            `https://lastasylum.gg/api/v1/alliances/${encodeURIComponent(alliance.id)}`,
            { headers, cache: "no-store" }
          );
          if (!res.ok) return null;
          return res.json();
        })
      );

      for (const detail of results) {
        if (!detail) continue;
        const tag = String(detail.tag || detail.name || "UNK").trim();
        const name = String(detail.name || tag).trim();
        if (detail.id) allianceIdToTag.set(String(detail.id), tag);

        if (!Array.isArray(detail.roster)) continue;
        for (const m of detail.roster) {
          if (!m?.id) continue;
          const pid = String(m.id).trim();
          const castleNum = Number(
            m.castle ?? m.castleLevel ?? m.castle_level ?? m.level ?? boardCastleMap.get(pid)
          );
          memberRowsMap.set(pid, {
            alliance_id: tag,
            alliance_name: name,
            player_id: pid,
            player_name: String(m.name || m.id).trim(),
            might: Number(m.power) || 0,
            kills: Number(m.kills) || 0,
            castle_level: Number.isFinite(castleNum) && castleNum > 0 ? castleNum : null,
          });
        }
      }
    }

    const allMembers = Array.from(memberRowsMap.values());
    if (allMembers.length === 0) {
      return NextResponse.json(
        { error: "No alliance members returned from LastAsylum.gg for Server 335." },
        { status: 404 }
      );
    }

    const supabase = createClient(
      cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
      (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
    );

    const { data: event, error: eventErr } = await supabase
      .from("events")
      .upsert(
        { server_id: 335, name: eventName.trim() },
        { onConflict: "server_id,name" }
      )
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

    const formattedRows = allMembers.map((m) => ({
      snapshot_id: snapshot.id,
      ...m,
    }));

    const { error: insertErr } = await supabase
      .from("member_readings")
      .insert(formattedRows);

    if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

    const kvkRows = kvkAlliancesData?.rows ?? kvkAlliancesData?.board ?? [];
    const battleRows = kvkBattleData?.rows ?? kvkBattleData?.board ?? [];
    const battleById = new Map<string, number>();

    for (const b of battleRows) {
      if (b?.id) battleById.set(String(b.id), Number(b.score) || 0);
    }

    if (Array.isArray(kvkRows) && kvkRows.length > 0) {
      const kvkUpserts = kvkRows.map((r: Record<string, unknown>) => {
        const rawId = String(r.id ?? "");
        const resolvedTag =
          allianceIdToTag.get(rawId) ||
          allianceMap.get(rawId)?.tag ||
          String(r.tag || r.name || rawId).trim();
        return {
          event_id: event.id,
          alliance_id: resolvedTag,
          alliance_name: String(r.name || resolvedTag).trim(),
          kvk_rank: Number(r.rank) || null,
          kvk_points: Number(r.score) || 0,
          battle_points: battleById.get(rawId) || 0,
          kvk_week: String(kvkAlliancesData?.week || kvkWeek || ""),
          kvk_stage: String(kvkAlliancesData?.stage || ""),
        };
      });

      await supabase
        .from("kvk_scores")
        .upsert(kvkUpserts, { onConflict: "event_id,alliance_id" });
    }

    return NextResponse.json({
      ok: true,
      alliancesSynced: allianceList.length,
      playersSynced: formattedRows.length,
      kvkAlliancesSynced: Array.isArray(kvkRows) ? kvkRows.length : 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  try {
    const { adminPassword, eventName, snapshotType, kvkWeek, extraAllianceIds } =
      await req.json();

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

    const headers = { "X-API-Key": laKey, Accept: "application/json" };
    const weekParam = kvkWeek?.trim()
      ? `&week=${encodeURIComponent(kvkWeek.trim())}`
      : "";

    const [boardsRes, kvkAlliancesRes, kvkBattleRes] = await Promise.all([
      fetch("https://lastasylum.gg/api/v1/servers/335/boards", {
        headers,
        cache: "no-store",
      }),
      fetch(
        `https://lastasylum.gg/api/v1/servers/335/kvk?board=alliances${weekParam}`,
        { headers, cache: "no-store" }
      ),
      fetch(
        `https://lastasylum.gg/api/v1/servers/335/kvk?board=battle${weekParam}`,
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

    const boards = await boardsRes.json();
    const kvkAlliancesData = kvkAlliancesRes.ok ? await kvkAlliancesRes.json() : null;
    const kvkBattleData = kvkBattleRes.ok ? await kvkBattleRes.json() : null;

    const allianceMap = new Map<string, { id: string; tag: string; name: string }>();

    for (const a of [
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

    for (const p of [
      ...(boards?.players?.power ?? []),
      ...(boards?.players?.kills ?? []),
    ]) {
      const aid = p?.alliance?.id ?? p?.allianceId ?? p?.alliance_id;
      if (aid && !allianceMap.has(String(aid))) {
        allianceMap.set(String(aid), {
          id: String(aid),
          tag: String(p?.alliance?.tag || p?.allianceTag || "UNK"),
          name: String(p?.alliance?.name || p?.allianceName || "Unknown"),
        });
      }
    }

    // Probe LastAsylum search endpoint for additional Server 335 alliances up to 32
    if (allianceMap.size < 32) {
      const searchQueries = ["a", "e", "s", "t", "r", "o"];
      for (const q of searchQueries) {
        if (allianceMap.size >= 32) break;
        try {
          const sRes = await fetch(
            `https://lastasylum.gg/api/v1/search?q=${encodeURIComponent(q)}&type=alliances`,
            { headers, cache: "no-store" }
          );
          if (sRes.ok) {
            const sData = await sRes.json();
            const list = Array.isArray(sData)
              ? sData
              : sData?.alliances ?? sData?.results ?? [];
            for (const item of list) {
              const srv = Number(item?.server ?? item?.serverId ?? item?.server_id);
              if (srv === 335 && item?.id && !allianceMap.has(String(item.id))) {
                allianceMap.set(String(item.id), {
                  id: String(item.id),
                  tag: String(item.tag || item.name || "UNK"),
                  name: String(item.name || "Unknown"),
                });
              }
            }
          }
        } catch {
          // ignore search probe errors
        }
        await sleep(300);
      }
    }

    const combinedRaw = `${process.env.EXTRA_ALLIANCE_IDS || ""},${extraAllianceIds || ""}`;
    for (const s of combinedRaw.split(/[\s,]+/)) {
      const m = s.match(/(\d{4,})/);
      const eid = m ? m[1] : s.trim();
      if (eid && !allianceMap.has(eid)) {
        allianceMap.set(eid, { id: eid, tag: "UNK", name: "Unknown" });
      }
    }

    const supabase = createClient(
      cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
      (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim()
    );

    // Carry forward known castle_level values
    const { data: existingCastles } = await supabase
      .from("member_readings")
      .select("player_id, castle_level")
      .gt("castle_level", 0)
      .limit(10000);

    const knownCastles = new Map<string, number>();
    for (const row of existingCastles ?? []) {
      if (row.player_id && row.castle_level) {
        knownCastles.set(String(row.player_id), Number(row.castle_level));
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

    // Pace requests (3 per second) so LastAsylum's 60 req/min limit is never triggered
    const batchSize = 3;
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
          const rawCastle = Number(m.castle ?? m.castleLevel ?? m.castle_level ?? m.level);
          const resolvedCastle =
            Number.isFinite(rawCastle) && rawCastle > 0
              ? rawCastle
              : knownCastles.get(pid) ?? null;

          memberRowsMap.set(pid, {
            alliance_id: tag,
            alliance_name: name,
            player_id: pid,
            player_name: String(m.name || m.id).trim(),
            might: Number(m.power) || 0,
            kills: Number(m.kills) || 0,
            castle_level: resolvedCastle,
          });
        }
      }
      if (i + batchSize < allianceList.length) await sleep(650);
    }

    const allMembers = Array.from(memberRowsMap.values());
    if (allMembers.length === 0) {
      return NextResponse.json(
        {
          error:
            "LastAsylum.gg returned 0 roster members (likely 60 req/min rate limit or invalid API key). Wait 60 seconds and try again.",
        },
        { status: 429 }
      );
    }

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

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getLapAlliance, getLapPlayer } from "@/lib/lapApi";
import { getDeskAllianceTag } from "@/lib/deskAuth";

export const maxDuration = 60;

const SERVER_ID = 335;
const OFFICER_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
const TIME_BUDGET_MS = 48 * 1000; // Stop fetching players at 48s to save snapshot before 60s timeout
const TIER_ORDER = ["T10", "T9", "T8", "T7", "T6", "T5-"] as const;
type TroopTier = (typeof TIER_ORDER)[number];

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

function resolveDisplayName(obj: any): string {
  const candidates = [
    obj?.nick_name,
    obj?.nickname,
    obj?.player_name,
    obj?.name,
    obj?.nick,
  ];
  for (const c of candidates) {
    if (c !== undefined && c !== null) {
      const s = String(c).trim();
      if (s) return s;
    }
  }
  return "";
}

function normalizeTier(raw: unknown): TroopTier | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const match = String(raw).toUpperCase().match(/T?\s*(\d+)/);
  if (!match) return null;
  const n = Number(match[1]);
  if (n >= 10) return "T10";
  if (n === 9) return "T9";
  if (n === 8) return "T8";
  if (n === 7) return "T7";
  if (n === 6) return "T6";
  if (n >= 1) return "T5-";
  return null;
}

function extractHighestSquadTier(playerPayload: any): TroopTier | null {
  const p = playerPayload?.player || playerPayload?.data || playerPayload;
  const squads = Array.isArray(p?.squads)
    ? p.squads
    : Array.isArray(p?.marches)
      ? p.marches
      : Array.isArray(p?.formations)
        ? p.formations
        : Array.isArray(p?.troops)
          ? p.troops
          : [];

  const found = new Set<TroopTier>();

  for (const sq of squads) {
    const direct =
      normalizeTier(sq?.troop_tier) ??
      normalizeTier(sq?.tier) ??
      normalizeTier(sq?.troop_level) ??
      normalizeTier(sq?.soldier_level) ??
      normalizeTier(sq?.level) ??
      normalizeTier(sq?.grade);
    if (direct) found.add(direct);

    const units = Array.isArray(sq?.units)
      ? sq.units
      : Array.isArray(sq?.troops)
        ? sq.troops
        : Array.isArray(sq?.soldiers)
          ? sq.soldiers
          : [];

    for (const u of units) {
      const unitTier =
        normalizeTier(u?.troop_tier) ??
        normalizeTier(u?.tier) ??
        normalizeTier(u?.level) ??
        normalizeTier(u?.grade) ??
        normalizeTier(u?.name);
      if (unitTier) found.add(unitTier);
    }
  }

  for (const tier of TIER_ORDER) {
    if (found.has(tier)) return tier;
  }
  return null;
}

function cleanTag(raw: unknown): string {
  return String(raw ?? "")
    .replace(/^\[|\]$/g, "")
    .trim();
}

function dedupeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tags) {
    const key = t.toUpperCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

function extractQuotaRemaining(payload: any): number | null {
  const raw =
    payload?.quota?.remaining ??
    payload?.data?.quota?.remaining ??
    payload?.rateLimit?.remaining;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

// Simple daily rotation bucket so non-top players rotate evenly day-to-day
function getUtcDayNumber(): number {
  return Math.floor(Date.now() / (24 * 60 * 60 * 1000));
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  try {
    const body = await req.json().catch(() => ({}));
    const {
      adminPassword,
      eventName = `Server 335 Sync ${new Date().toISOString().slice(0, 10)}`,
      snapshotType = "manual",
      tags: requestedTags,
      fresh = false,
      topCount = 100,
      batchLimit = 650,
      minQuotaBuffer = 150,
    } = body;

    const safeTopCount = Math.max(0, Number(topCount) || 0);
    const safeBatchLimit = Math.max(0, Number(batchLimit) || 0);
    const safeMinQuotaBuffer = Math.max(0, Number(minQuotaBuffer) || 0);

    // 1. Verify Admin Password, Vercel Cron Secret, or unlocked Officers' Desk session
    const authHeader = req.headers.get("authorization");
    const isCronAuth =
      Boolean(process.env.CRON_SECRET) && authHeader === `Bearer ${process.env.CRON_SECRET}`;
    const isAdminAuth =
      Boolean(process.env.ADMIN_PASSWORD) && adminPassword === process.env.ADMIN_PASSWORD;
    const isPrivileged = isCronAuth || isAdminAuth;

    const rawDeskTag = isPrivileged ? null : await getDeskAllianceTag();
    const deskTag = rawDeskTag ? rawDeskTag.replace(/^\[|\]$/g, "").trim() : null;

    if (!isPrivileged && !deskTag) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isOfficerSync = !isPrivileged && Boolean(deskTag);
    const supabase = getSupabase();

    // 2. Enforce 6-hour cooldown for non-admin Officers' Desk syncs
    if (!isPrivileged && deskTag) {
      const { data: recentReading } = await supabase
        .from("member_readings")
        .select("snapshot_id, snapshots!inner(captured_at)")
        .ilike("alliance_id", deskTag)
        .order("snapshots(captured_at)", { ascending: false })
        .limit(1)
        .maybeSingle();

      const capturedAtStr = (recentReading as any)?.snapshots?.captured_at;
      if (capturedAtStr) {
        const lastMs = Date.parse(capturedAtStr);
        const elapsedMs = Date.now() - lastMs;
        if (!Number.isNaN(lastMs) && elapsedMs < OFFICER_COOLDOWN_MS) {
          const remainingMs = OFFICER_COOLDOWN_MS - elapsedMs;
          const hrs = Math.floor(remainingMs / (60 * 60 * 1000));
          const mins = Math.ceil((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
          return NextResponse.json(
            {
              error: `Cooldown active for [${deskTag}]. Officers can sync once every 6 hours (next sync in ${hrs}h ${mins}m), or enter the Admin Password to sync immediately.`,
            },
            { status: 429 }
          );
        }
      }
    }

    // 3. Load previous non-officer snapshot to carry forward names, kills & troop tiers
    const { data: prevSnap } = await supabase
      .from("snapshots")
      .select("id")
      .or("label.is.null,label.not.like.officer:%")
      .order("captured_at", { ascending: false })
      .limit(1)
      .single();

    const prevNameByPid = new Map<string, string>();
    const prevKillsByPid = new Map<string, number>();
    const prevTierByPid = new Map<string, string>();
    const prevTags = new Set<string>();

    const prevRows: Array<{
      alliance_id: string | null;
      alliance_name: string | null;
      player_id: string | null;
      player_name: string | null;
      might: number | null;
      kills: number | null;
      castle_level: number | null;
      troop_tier: string | null;
    }> = [];

    if (prevSnap?.id) {
      for (let from = 0; ; from += 1000) {
        const { data: page } = await supabase
          .from("member_readings")
          .select(
            "alliance_id, alliance_name, player_id, player_name, might, kills, castle_level, troop_tier"
          )
          .eq("snapshot_id", prevSnap.id)
          .range(from, from + 999);

        if (!page || page.length === 0) break;
        prevRows.push(...page);
        if (page.length < 1000) break;
      }

      for (const row of prevRows) {
        if (row.alliance_id) prevTags.add(cleanTag(row.alliance_id));
        const pidStr = row.player_id ? String(row.player_id) : "";
        if (pidStr && row.player_name && String(row.player_name).trim() !== pidStr) {
          prevNameByPid.set(pidStr, String(row.player_name).trim());
        }
        if (pidStr && row.kills != null) {
          prevKillsByPid.set(pidStr, Number(row.kills) || 0);
        }
        if (pidStr && row.troop_tier) {
          prevTierByPid.set(pidStr, String(row.troop_tier));
        }
      }
    }

    const { data: allAlliances, error: alliancesErr } = await supabase
      .from("alliances")
      .select("*");

    console.log("sync-lastasylum alliances lookup:", {
      prevTagsCount: prevTags.size,
      returnedRows: allAlliances?.length ?? 0,
      alliancesErr: alliancesErr?.message ?? null,
    });

    for (const a of allAlliances || []) {
      const tagCandidate =
        (a as any)?.tag ??
        (a as any)?.abbreviation ??
        (a as any)?.alliance_id ??
        (a as any)?.id;
      const cleaned = cleanTag(tagCandidate);
      if (cleaned) prevTags.add(cleaned);
    }

    const tagsToSync: string[] = dedupeTags(
      !isPrivileged && deskTag
        ? [deskTag]
        : Array.isArray(requestedTags) && requestedTags.length > 0
          ? requestedTags.map((t: string) => cleanTag(t)).filter(Boolean)
          : prevTags.size > 0
            ? Array.from(prevTags)
            : ["NODC"]
    );

    console.log("sync-lastasylum tagsToSync:", {
      count: tagsToSync.length,
      tags: tagsToSync,
    });

    // 4. Fetch alliance rosters from lastasylumtracker.com in batches of 5
    const fetchedRows: Array<{
      alliance_id: string;
      alliance_name: string;
      player_id: string;
      player_name: string;
      might: number;
      kills: number;
      castle_level: number | null;
      troop_tier: string | null;
    }> = [];
    const errors: string[] = [];
    let quotaRemaining: number | null = null;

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
        const q = extractQuotaRemaining(raw);
        if (q !== null) quotaRemaining = q;

        const alliance = raw?.data?.alliance || raw?.alliance || raw?.data || raw;
        const members = Array.isArray(alliance?.members)
          ? alliance.members
          : Array.isArray(alliance?.roster)
            ? alliance.roster
            : Array.isArray(raw?.data?.members)
              ? raw.data.members
              : Array.isArray(raw?.members)
                ? raw.members
                : [];

        const resolvedTag = String(alliance?.abbreviation || alliance?.tag || tag).trim();
        const resolvedName = String(alliance?.name || resolvedTag).trim();

        for (const m of members) {
          const pid = String(m.uid ?? m.id ?? m.player_id ?? "").trim();
          if (!pid) continue;

          const castleRaw =
            m.sanctuary?.lv ?? m.sanctuary_level ?? m.sanctuary ?? m.castle_level ?? null;

          const inlineTier = extractHighestSquadTier(m);
          const resolvedPlayerName =
            resolveDisplayName(m) || prevNameByPid.get(pid) || pid;

          fetchedRows.push({
            alliance_id: resolvedTag,
            alliance_name: resolvedName,
            player_id: pid,
            player_name: resolvedPlayerName,
            might: Number(m.power) || 0,
            kills: m.kills != null ? Number(m.kills) || 0 : prevKillsByPid.get(pid) ?? 0,
            castle_level:
              castleRaw != null && !Number.isNaN(Number(castleRaw)) ? Number(castleRaw) : null,
            troop_tier: inlineTier ?? prevTierByPid.get(pid) ?? null,
          });
        }
      });
    }

    if (fetchedRows.length === 0) {
      return NextResponse.json(
        {
          error:
            errors.length > 0
              ? `No member rows returned (${errors.join("; ")})`
              : "No member rows returned from lastasylumtracker.com (unexpected response format)",
          details: errors,
        },
        { status: 502 }
      );
    }

    // 5. Select which players get individual getLapPlayer calls:
    //    - Always top `safeTopCount` by might
    //    - Plus up to `safeBatchLimit` rotating players (missing tier/name first)
    const sortedByMight = [...fetchedRows].sort((a, b) => b.might - a.might);
    const topPlayers = sortedByMight.slice(0, safeTopCount);
    const restPlayers = sortedByMight.slice(safeTopCount);

    const dayNum = getUtcDayNumber();
    const restPrioritized = [...restPlayers].sort((a, b) => {
      const aMissing = !a.troop_tier || a.player_name === a.player_id ? 1 : 0;
      const bMissing = !b.troop_tier || b.player_name === b.player_id ? 1 : 0;
      if (aMissing !== bMissing) return bMissing - aMissing;

      // Rotate evenly day-to-day using player_id + UTC day number
      const aHash = (Number(a.player_id) || a.player_id.length) + dayNum;
      const bHash = (Number(b.player_id) || b.player_id.length) + dayNum;
      return (aHash % 2) - (bHash % 2) || b.might - a.might;
    });

    const playersToEnrich = [
      ...topPlayers,
      ...restPrioritized.slice(0, safeBatchLimit),
    ];

    let playerDetailsFetched = 0;
    let stoppedReason: string | null = null;
    const PLAYER_BATCH_SIZE = 10;

    for (let i = 0; i < playersToEnrich.length; i += PLAYER_BATCH_SIZE) {
      if (Date.now() - startedAt > TIME_BUDGET_MS) {
        stoppedReason = "time_budget";
        break;
      }
      if (quotaRemaining !== null && quotaRemaining <= safeMinQuotaBuffer) {
        stoppedReason = "quota_buffer";
        break;
      }

      const slice = playersToEnrich.slice(i, i + PLAYER_BATCH_SIZE);
      const playerResults = await Promise.allSettled(
        slice.map((row) => getLapPlayer(row.player_id, Boolean(fresh)))
      );

      playerResults.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          playerDetailsFetched++;
          const q = extractQuotaRemaining(res.value);
          if (q !== null) quotaRemaining = q;

          const p = res.value?.player || res.value?.data || res.value;
          const playerObjName = resolveDisplayName(p);
          if (playerObjName) {
            slice[idx].player_name = playerObjName;
          }
          const squadTier = extractHighestSquadTier(res.value);
          if (squadTier) {
            slice[idx].troop_tier = squadTier;
          }
        }
      });
    }

    // 6. Upsert event and create snapshot
    const { data: event, error: evErr } = await supabase
      .from("events")
      .upsert(
        { server_id: SERVER_ID, name: String(eventName).trim() },
        { onConflict: "server_id,name" }
      )
      .select("id")
      .single();

    if (evErr || !event) {
      return NextResponse.json(
        { error: evErr?.message || "Failed to upsert event" },
        { status: 500 }
      );
    }

    const { data: snapshot, error: snapErr } = await supabase
      .from("snapshots")
      .insert({
        event_id: event.id,
        label: isOfficerSync ? `officer:${deskTag}` : snapshotType,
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

    // 7. Insert member_readings in chunks of 500
    const syncedTagSet = new Set(tagsToSync.map((t) => t.toUpperCase()));
    const carriedRows = isOfficerSync
      ? []
      : prevRows
          .filter(
            (r) =>
              r.alliance_id &&
              !syncedTagSet.has(String(r.alliance_id).trim().toUpperCase()) &&
              r.player_id
          )
          .map((r) => ({
            alliance_id: String(r.alliance_id).trim(),
            alliance_name: r.alliance_name
              ? String(r.alliance_name)
              : String(r.alliance_id).trim(),
            player_id: String(r.player_id),
            player_name: r.player_name ? String(r.player_name) : String(r.player_id),
            might: Number(r.might) || 0,
            kills: Number(r.kills) || 0,
            castle_level: r.castle_level ?? null,
            troop_tier: r.troop_tier ? String(r.troop_tier) : null,
          }));

    const allSnapshotRows = [...fetchedRows, ...carriedRows];
    const formattedRows = allSnapshotRows.map((r) => ({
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

    // 8. Build per-alliance troop rank counts from saved squad tiers
    const troopCountsByAlliance: Record<string, Record<string, number>> = {};
    for (const r of allSnapshotRows) {
      if (!troopCountsByAlliance[r.alliance_id]) {
        troopCountsByAlliance[r.alliance_id] = {
          T10: 0,
          T9: 0,
          T8: 0,
          T7: 0,
          T6: 0,
          "T5-": 0,
          Unknown: 0,
        };
      }
      const key = r.troop_tier || "Unknown";
      troopCountsByAlliance[r.alliance_id][key] =
        (troopCountsByAlliance[r.alliance_id][key] || 0) + 1;
    }

    // 9. Upsert daily 30-day player_might_snapshots (1 point per player_uid per UTC day)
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
      player_details_fetched: playerDetailsFetched,
      player_details_targeted: playersToEnrich.length,
      quota_remaining: quotaRemaining,
      stopped_reason: stoppedReason,
      troop_counts_by_alliance: troopCountsByAlliance,
      daily_snapshots_recorded: dailySnapshotsRecorded,
      ...(dailySnapshotWarning ? { daily_snapshot_warning: dailySnapshotWarning } : {}),
      errors,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Sync failed" }, { status: 500 });
  }
}

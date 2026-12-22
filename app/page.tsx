import { createClient } from "@supabase/supabase-js";
import {
  calculateAllianceEventDelta,
  AllianceDelta,
  MemberReading,
} from "@/lib/ledger";
import LedgerClient, {
  KvkScoreInfo,
  SnapshotTimelineItem,
  EventSummaryItem,
} from "./LedgerClient";

export const dynamic = "force-dynamic";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; compare?: string }>;
}) {
  try {
    const supabaseUrl = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

    if (!supabaseUrl || !supabaseKey) {
      return (
        <div className="min-h-screen bg-[#220d1c] text-white p-8 font-sans">
          <div className="max-w-xl mx-auto bg-[#33142b] border border-rose-400 rounded p-6">
            <h1 className="text-lg font-bold text-rose-300 mb-2">
              Missing Vercel Environment Variables
            </h1>
            <p className="text-sm">
              Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel.
            </p>
          </div>
        </div>
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    let eventParam: string | undefined;
    let compareParam: string | undefined;
    try {
      const resolvedParams = await searchParams;
      eventParam = resolvedParams?.event;
      compareParam = resolvedParams?.compare;
    } catch {
      eventParam = undefined;
      compareParam = undefined;
    }

    const { data: events, error: eventsErr } = await supabase
      .from("events")
      .select("id, name")
      .eq("server_id", 335)
      .order("id", { ascending: false });

    if (eventsErr) {
      return (
        <div className="min-h-screen bg-[#220d1c] text-white p-8 font-sans">
          <div className="max-w-xl mx-auto bg-[#33142b] border border-rose-400 rounded p-6">
            <h1 className="text-lg font-bold text-rose-300 mb-2">
              Supabase Query Error
            </h1>
            <pre className="text-xs bg-[#220d1c] p-3 rounded overflow-x-auto">
              {JSON.stringify(eventsErr, null, 2)}
            </pre>
          </div>
        </div>
      );
    }

    const eventList = events ?? [];
    let selectedEventId = eventParam
      ? Number(eventParam)
      : eventList[0]?.id ?? null;

    const compareEventId = compareParam ? Number(compareParam) : null;

    const { data: allSnapshotsRaw } = await supabase
      .from("snapshots")
      .select("id, event_id, label, captured_at").or("label.is.null,label.not.like.officer:%")
      .order("id", { ascending: true });

    const allSnapshots = allSnapshotsRaw ?? [];

    const eventSummaries: EventSummaryItem[] = eventList.map((ev) => {
      const snaps = allSnapshots.filter((s) => s.event_id === ev.id);
      return {
        id: ev.id,
        name: ev.name,
        snapshotCount: snaps.length,
        startAt: snaps[0]?.captured_at ?? null,
        endAt: snaps[snaps.length - 1]?.captured_at ?? null,
      };
    });

    async function loadEventData(evId: number | null) {
      let alliances: AllianceDelta[] = [];
      let kvkByAlliance: Record<string, KvkScoreInfo> = {};
      let timelineSnapshots: SnapshotTimelineItem[] = [];

      if (!evId) {
        return { alliances, kvkByAlliance, timelineSnapshots };
      }

      const { data: kvkRows } = await supabase
        .from("kvk_scores")
        .select("*")
        .eq("event_id", evId);

      for (const k of kvkRows ?? []) {
        kvkByAlliance[String(k.alliance_id)] = {
          kvkRank: k.kvk_rank ?? null,
          kvkPoints: Number(k.kvk_points) || 0,
          battlePoints: Number(k.battle_points) || 0,
          kvkWeek: k.kvk_week || "",
          kvkStage: k.kvk_stage || "",
        };
      }

      const snapshots = allSnapshots.filter((s) => s.event_id === evId);

      if (snapshots.length > 0) {
        const snapIds = snapshots.map((s) => s.id);
        // Paginate past Supabase PostgREST 1,000-row hard cap so top alliances are never truncated
        const allRows: Record<string, unknown>[] = [];
        let pageFrom = 0;
        const pageSize = 1000;
        while (true) {
          const { data: pageData, error: pageErr } = await supabase
            .from("member_readings")
            .select("*")
            .in("snapshot_id", snapIds)
            .order("id", { ascending: true })
            .range(pageFrom, pageFrom + pageSize - 1);
          if (pageErr || !pageData || pageData.length === 0) break;
          allRows.push(...pageData);
          if (pageData.length < pageSize) break;
          pageFrom += pageSize;
        }

        const rowsBySnap = new Map<number, MemberReading[]>();
        for (const r of allRows ?? []) {
          const sid = Number(r.snapshot_id);
          if (!rowsBySnap.has(sid)) rowsBySnap.set(sid, []);
          rowsBySnap.get(sid)!.push({
            playerId: String(r.player_id),
            playerName: String(r.player_name),
            allianceId: String(r.alliance_id),
            allianceName: String(r.alliance_name),
            might: Number(r.might),
            kills: Number(r.kills),
            castleLevel: r.castle_level ? Number(r.castle_level) : null,
          });
        }

        timelineSnapshots = snapshots.map((s) => ({
          id: s.id,
          label: s.label,
          capturedAt: s.captured_at,
          readings: rowsBySnap.get(s.id) ?? [],
        }));

        const startSnap =
          snapshots.find((s) => s.label === "start") || snapshots[0];
        const endSnap =
          [...snapshots].reverse().find((s) => s.label === "end") ||
          snapshots[snapshots.length - 1];

        const startMembers = rowsBySnap.get(startSnap.id) ?? [];
        // Merge the latest valid reading per player across snapshots so top alliances never drop out if one sync misses them
        const latestByPlayer = new Map<string, (typeof startMembers)[number]>();
        for (const s of snapshots) {
          for (const m of rowsBySnap.get(s.id) ?? []) {
            if (m.might > 0) {
              latestByPlayer.set(m.playerId, m);
            }
          }
        }
        const endMembers = Array.from(latestByPlayer.values());

        const allianceIds = new Set([
          ...startMembers.map((m) => m.allianceId),
          ...endMembers.map((m) => m.allianceId),
        ]);

        alliances = Array.from(allianceIds)
          .map((tag) => {
            const sM = startMembers.filter((m) => m.allianceId === tag);
            const eM = endMembers.filter((m) => m.allianceId === tag);
            const name = eM[0]?.allianceName || sM[0]?.allianceName || tag;
            return calculateAllianceEventDelta(
              { allianceId: tag, tag, name },
              sM,
              eM
            );
          })
          .sort((a, b) => {
            if (b.organicKillsDelta !== a.organicKillsDelta) {
              return b.organicKillsDelta - a.organicKillsDelta;
            }
            const kvkA = kvkByAlliance[a.allianceId]?.kvkPoints ?? 0;
            const kvkB = kvkByAlliance[b.allianceId]?.kvkPoints ?? 0;
            if (kvkB !== kvkA) return kvkB - kvkA;
            return b.endMight - a.endMight;
          });
      }

      return { alliances, kvkByAlliance, timelineSnapshots };
    }

    let primaryData = await loadEventData(selectedEventId); if (!eventParam && primaryData.alliances.length <= 1) { for (const ev of eventSummaries) { if (ev.id === selectedEventId || ev.snapshotCount === 0) continue; const candidate = await loadEventData(ev.id); if (candidate.alliances.length > 1) { selectedEventId = ev.id; primaryData = candidate; break; } } }
    const compareData = compareEventId
      ? await loadEventData(compareEventId)
      : null;

    return (
      <LedgerClient
        events={eventList}
        eventSummaries={eventSummaries}
        selectedEventId={selectedEventId}
        compareEventId={compareEventId}
        alliances={primaryData.alliances.slice(0, 30)}
        compareAlliances={compareData?.alliances?.slice(0, 30) ?? null}

        kvkByAlliance={primaryData.kvkByAlliance}
        timelineSnapshots={primaryData.timelineSnapshots}
      />
    );
  } catch (err) {
    return (
      <div className="min-h-screen bg-[#220d1c] text-white p-8 font-sans">
        <div className="max-w-xl mx-auto bg-[#33142b] border border-rose-400 rounded p-6">
          <h1 className="text-lg font-bold text-rose-300 mb-2">
            Caught Server Error
          </h1>
          <pre className="text-xs bg-[#220d1c] p-3 rounded overflow-x-auto whitespace-pre-wrap">
            {err instanceof Error ? `${err.message}\n\n${err.stack}` : String(err)}
          </pre>
        </div>
      </div>
    );
  }
}

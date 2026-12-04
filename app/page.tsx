import { createClient } from "@supabase/supabase-js";
import {
  calculateAllianceEventDelta,
  AllianceDelta,
  MemberReading,
} from "@/lib/ledger";
import LedgerClient, { KvkScoreInfo } from "./LedgerClient";

export const dynamic = "force-dynamic";

function cleanUrl(raw?: string): string {
  if (!raw) return "";
  const match = raw.match(/https:\/\/[a-zA-Z0-9.-]+\.supabase\.co/);
  return match ? match[0] : raw.trim();
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  try {
    const supabaseUrl = cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

    if (!supabaseUrl || !supabaseKey) {
      return (
        <div className="min-h-screen bg-[#f4efe6] text-[#2c2520] p-8 font-sans">
          <div className="max-w-xl mx-auto bg-white border border-red-300 rounded p-6">
            <h1 className="text-lg font-bold text-red-700 mb-2">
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
    try {
      const resolvedParams = await searchParams;
      eventParam = resolvedParams?.event;
    } catch {
      eventParam = undefined;
    }

    const { data: events, error: eventsErr } = await supabase
      .from("events")
      .select("id, name")
      .eq("server_id", 335)
      .order("id", { ascending: false });

    if (eventsErr) {
      return (
        <div className="min-h-screen bg-[#f4efe6] text-[#2c2520] p-8 font-sans">
          <div className="max-w-xl mx-auto bg-white border border-red-300 rounded p-6">
            <h1 className="text-lg font-bold text-red-700 mb-2">
              Supabase Query Error
            </h1>
            <pre className="text-xs bg-red-50 p-3 rounded overflow-x-auto">
              {JSON.stringify(eventsErr, null, 2)}
            </pre>
          </div>
        </div>
      );
    }

    const eventList = events ?? [];
    const selectedEventId = eventParam
      ? Number(eventParam)
      : eventList[0]?.id ?? null;

    let alliances: AllianceDelta[] = [];
    let kvkByAlliance: Record<string, KvkScoreInfo> = {};

    if (selectedEventId) {
      const { data: kvkRows } = await supabase
        .from("kvk_scores")
        .select("*")
        .eq("event_id", selectedEventId);

      for (const k of kvkRows ?? []) {
        kvkByAlliance[String(k.alliance_id)] = {
          kvkRank: k.kvk_rank ?? null,
          kvkPoints: Number(k.kvk_points) || 0,
          battlePoints: Number(k.battle_points) || 0,
          kvkWeek: k.kvk_week || "",
          kvkStage: k.kvk_stage || "",
        };
      }

      const { data: snapshots } = await supabase
        .from("snapshots")
        .select("id, label, captured_at")
        .eq("event_id", selectedEventId)
        .order("id", { ascending: true });

      if (snapshots && snapshots.length > 0) {
        const startSnap =
          snapshots.find((s) => s.label === "start") || snapshots[0];
        const endSnap =
          [...snapshots].reverse().find((s) => s.label === "end") ||
          snapshots[snapshots.length - 1];

        const { data: startRows } = await supabase
          .from("member_readings")
          .select("*")
          .eq("snapshot_id", startSnap.id);

        const { data: endRows } = await supabase
          .from("member_readings")
          .select("*")
          .eq("snapshot_id", endSnap.id);

        const mapRow = (r: Record<string, unknown>): MemberReading => ({
          playerId: String(r.player_id),
          playerName: String(r.player_name),
          allianceId: String(r.alliance_id),
          allianceName: String(r.alliance_name),
          might: Number(r.might),
          kills: Number(r.kills),
        });

        const startMembers = (startRows ?? []).map(mapRow);
        const endMembers = (endRows ?? []).map(mapRow);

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
            const kvkA = kvkByAlliance[a.allianceId]?.kvkPoints ?? 0;
            const kvkB = kvkByAlliance[b.allianceId]?.kvkPoints ?? 0;
            if (b.organicKillsDelta !== a.organicKillsDelta) {
              return b.organicKillsDelta - a.organicKillsDelta;
            }
            return kvkB - kvkA;
          });
      }
    }

    return (
      <LedgerClient
        events={eventList}
        selectedEventId={selectedEventId}
        alliances={alliances}
        kvkByAlliance={kvkByAlliance}
      />
    );
  } catch (err) {
    return (
      <div className="min-h-screen bg-[#f4efe6] text-[#2c2520] p-8 font-sans">
        <div className="max-w-xl mx-auto bg-white border border-red-300 rounded p-6">
          <h1 className="text-lg font-bold text-red-700 mb-2">
            Caught Server Error
          </h1>
          <pre className="text-xs bg-red-50 p-3 rounded overflow-x-auto whitespace-pre-wrap">
            {err instanceof Error ? `${err.message}\n\n${err.stack}` : String(err)}
          </pre>
        </div>
      </div>
    );
  }
}

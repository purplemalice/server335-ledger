import { createClient } from "@supabase/supabase-js";
import {
  calculateAllianceEventDelta,
  AllianceDelta,
  MemberReading,
} from "@/lib/ledger";
import LedgerClient from "./LedgerClient";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const resolvedParams = await searchParams;
  const { data: events } = await supabase
    .from("events")
    .select("id, name")
    .eq("server_id", 335)
    .order("id", { ascending: false });

  const eventList = events ?? [];
  const selectedEventId = resolvedParams.event
    ? Number(resolvedParams.event)
    : eventList[0]?.id ?? null;

  let alliances: AllianceDelta[] = [];

  if (selectedEventId) {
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
        .sort((a, b) => b.organicKillsDelta - a.organicKillsDelta);
    }
  }

  return (
    <LedgerClient
      events={eventList}
      selectedEventId={selectedEventId}
      alliances={alliances}
    />
  );
}

import { createClient } from "@supabase/supabase-js";
import {
  AllianceDelta,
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

    const eventList = (events || []) as { id: number; name: string }[];
    const selectedEvent =
      eventList.find((e) => String(e.id) === eventParam) || eventList[0] || null;
    const compareEvent = compareParam
      ? eventList.find((e) => String(e.id) === compareParam) || null
      : null;

    if (!selectedEvent) {
      return (
        <div className="min-h-screen bg-[#220d1c] text-white p-8 font-sans">
          <div className="max-w-xl mx-auto bg-[#33142b] border border-[#5c274e] rounded p-6">
            <h1 className="text-lg font-bold text-[#f9a8d4] mb-2">
              No Events Found
            </h1>
            <p className="text-sm text-[#e4c7dc]">
              No Server 335 events have been logged yet.
            </p>
          </div>
        </div>
      );
    }

    const { data: snapshots } = await supabase
      .from("snapshots")
      .select("id, event_id, captured_at, label")
      .eq("event_id", selectedEvent.id)
      .order("captured_at", { ascending: true });

    const timelineSnapshots: SnapshotTimelineItem[] = (snapshots || []).map(
      (s: any) => ({
        ...s,
        capturedAt: s.captured_at,
        readings: [],
      })
    );

    return (
      <LedgerClient
        events={eventList}
        eventSummaries={[] as EventSummaryItem[]}
        selectedEventId={selectedEvent.id}
        compareEventId={compareEvent ? compareEvent.id : null}
        alliances={[] as AllianceDelta[]}
        compareAlliances={null}
        kvkByAlliance={{} as Record<string, KvkScoreInfo>}
        timelineSnapshots={timelineSnapshots}
      />
    );
  } catch (err: any) {
    return (
      <div className="min-h-screen bg-[#220d1c] text-white p-8 font-sans">
        <div className="max-w-xl mx-auto bg-[#33142b] border border-rose-400 rounded p-6">
          <h1 className="text-lg font-bold text-rose-300 mb-2">
            Unexpected Server Error
          </h1>
          <pre className="text-xs bg-[#220d1c] p-3 rounded overflow-x-auto">
            {String(err?.message || err)}
          </pre>
        </div>
      </div>
    );
  }
}

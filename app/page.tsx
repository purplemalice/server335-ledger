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

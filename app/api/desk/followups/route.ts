import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

function parseDateMs(val: unknown): number | null {
  if (!val) return null;
  if (typeof val === "number" && Number.isFinite(val)) {
    return val < 1e12 ? val * 1000 : val;
  }
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export async function GET() {
  try {
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const supabase = getSupabase();
    const { data, error } = await supabase
      .from("desk_followups")
      .select("*")
      .eq("alliance_tag", allianceTag)
      .order("updated_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ followups: data || [] });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to load follow-ups" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const allianceTag = await getDeskAllianceTag();
    if (!allianceTag) {
      return NextResponse.json({ error: "Desk is locked" }, { status: 401 });
    }

    const body = await req.json();
    const { action, id, player_id, player_name, reason, status, officer_note } = body;
    const supabase = getSupabase();

    // Auto-scan live alliance roster from Last Asylum Tracker API
    if (action === "auto-scan") {
      const cleanTag = allianceTag.replace(/^\[|\]$/g, "").trim();
      const apiKey =
        process.env.LAP_API_KEY ||
        process.env.LASTASYLUM_API_KEY ||
        process.env.LAST_ASYLUM_API_KEY ||
        "";

      const apiRes = await fetch(
        `https://api.lastasylumtracker.com/v1/alliances/335/${encodeURIComponent(cleanTag)}`,
        {
          headers: apiKey ? { "x-api-key": apiKey } : {},
          cache: "no-store",
        }
      );

      if (!apiRes.ok) {
        return NextResponse.json(
          { error: `Tracker API returned ${apiRes.status}` },
          { status: 502 }
        );
      }

      const apiData = await apiRes.json();
      const members = Array.isArray(apiData?.members)
        ? apiData.members
        : Array.isArray(apiData?.data)
        ? apiData.data
        : [];

      const { data: existing } = await supabase
        .from("desk_followups")
        .select("player_id, status")
        .eq("alliance_tag", allianceTag)
        .neq("status", "resolved");

      const activeIds = new Set((existing || []).map((e) => String(e.player_id)));
      const toInsert: any[] = [];
      const nowMs = Date.now();
      const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

      for (const m of members) {
        const pid = String(m.id ?? m.player_id ?? m.uid ?? "");
        const pname = String(m.name ?? m.player_name ?? m.nickname ?? "").trim();
        if (!pid || !pname || activeIds.has(pid)) continue;

        const reasons: string[] = [];

        // 1. Did not reach 1,000 donations for over 3 days
        const donationRaw =
          m.donations_3d ??
          m.donation_3d ??
          m.weekly_donations ??
          m.donations ??
          m.donation ??
          m.daily_donation ??
          m.daily_tech;
        const daysUnderDonation =
          Number(
            m.days_under_1000_donation ??
              m.low_donation_days ??
              m.days_without_donation ??
              0
          ) ||
          (() => {
            const lastDonMs = parseDateMs(m.last_donation_at ?? m.last_donated_at);
            return lastDonMs && nowMs - lastDonMs > THREE_DAYS_MS
              ? Math.floor((nowMs - lastDonMs) / (24 * 60 * 60 * 1000))
              : 0;
          })();

        if (
          donationRaw !== undefined &&
          donationRaw !== null &&
          Number(donationRaw) < 1000 &&
          (daysUnderDonation > 3 || m.below_donation_3d === true)
        ) {
          reasons.push(
            `Following up because ${pname} has not reached 1,000 donations for over 3 days (recorded: ${Number(donationRaw).toLocaleString()}).`
          );
        }

        // 2. Not been active
        const isInactive =
          m.active === false ||
          m.is_active === false ||
          String(m.status || "").toLowerCase() === "inactive";
        if (isInactive) {
          reasons.push(
            `Following up because ${pname} has not been active in the alliance.`
          );
        }

        // 3. Not been online
        const lastSeenMs = parseDateMs(
          m.last_online ?? m.last_seen ?? m.last_active_at ?? m.last_login
        );
        const offlineDays =
          Number(m.days_offline ?? m.offline_days ?? m.days_inactive ?? 0) ||
          (lastSeenMs ? (nowMs - lastSeenMs) / (24 * 60 * 60 * 1000) : 0);

        if (m.online === false || offlineDays > 1) {
          const dayText =
            offlineDays >= 1 ? `${Math.floor(offlineDays)} day(s) offline` : "currently offline";
          reasons.push(
            `Following up because ${pname} has not been online (${dayText}).`
          );
        }

        // 4. New member needing a quick check-in
        const joinedMs = parseDateMs(m.joined_at ?? m.join_date ?? m.created_at);
        const daysInAlliance =
          Number(m.days_in_alliance ?? m.tenure_days ?? 0) ||
          (joinedMs ? (nowMs - joinedMs) / (24 * 60 * 60 * 1000) : 0);

        if (m.is_new === true || (daysInAlliance > 0 && daysInAlliance <= 7)) {
          reasons.push(
            `Following up with ${pname} for a quick new-member check-in to make sure they are settling in and have what they need.`
          );
        }

        if (reasons.length > 0) {
          toInsert.push({
            alliance_tag: allianceTag,
            player_id: pid,
            player_name: pname,
            reason: reasons.join(" "),
            status: "open",
            officer_note: "",
            updated_at: new Date().toISOString(),
          });
        }
      }

      if (toInsert.length > 0) {
        const { error: insErr } = await supabase.from("desk_followups").insert(toInsert);
        if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message:
          toInsert.length > 0
            ? `Added ${toInsert.length} member(s) to [${allianceTag}] follow-up queue.`
            : "All members active & donating — 0 new flags!",
      });
    }

    if (id) {
      const { error } = await supabase
        .from("desk_followups")
        .update({
          status: status ?? "open",
          officer_note: officer_note ?? "",
          reason: reason ?? "",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("alliance_tag", allianceTag);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, message: "Follow-up updated." });
    }

    if (!player_id || !player_name) {
      return NextResponse.json({ error: "Player ID and name are required." }, { status: 400 });
    }

    const { error } = await supabase.from("desk_followups").insert({
      alliance_tag: allianceTag,
      player_id: String(player_id),
      player_name,
      reason: reason || "Activity check",
      status: status || "open",
      officer_note: officer_note || "",
      updated_at: new Date().toISOString(),
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: `Flagged ${player_name} for follow-up.` });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

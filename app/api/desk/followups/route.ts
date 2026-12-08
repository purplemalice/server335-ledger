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
      const members = Array.isArray(apiData?.members) ? apiData.members : [];

      const { data: existing } = await supabase
        .from("desk_followups")
        .select("player_id, status")
        .eq("alliance_tag", allianceTag)
        .neq("status", "resolved");

      const activeIds = new Set((existing || []).map((e) => String(e.player_id)));

      // Load optional watch history if alliance_roster_watch exists
      const watchMap = new Map<
        string,
        { first_seen_at: string; low_donation_since: string | null; last_daily_tech: number; last_active_score: number }
      >();
      const { data: watchRows, error: watchErr } = await supabase
        .from("alliance_roster_watch")
        .select("player_id, first_seen_at, low_donation_since, last_daily_tech, last_active_score")
        .eq("alliance_tag", allianceTag);

      if (!watchErr && Array.isArray(watchRows)) {
        for (const w of watchRows) {
          watchMap.set(String(w.player_id), {
            first_seen_at: String(w.first_seen_at),
            low_donation_since: w.low_donation_since ? String(w.low_donation_since) : null,
            last_daily_tech: Number(w.last_daily_tech ?? 0),
            last_active_score: Number(w.last_active_score ?? 0),
          });
        }
      }

      const toInsert: any[] = [];
      const watchUpserts: any[] = [];
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

      for (const m of members) {
        const pid = String(m.uid ?? m.id ?? m.player_id ?? "");
        const pname = String(m.nick_name ?? m.name ?? m.player_name ?? "").trim();
        if (!pid || !pname) continue;

        const activityScore = Number(m.active ?? 0);
        const dailyTech = Number(m.daily_tech ?? 0);
        const dailyHonor = Number(m.daily_honor ?? 0);
        const prevWatch = watchMap.get(pid);

        const firstSeenMs =
          parseDateMs(m.joined_at) ??
          parseDateMs(prevWatch?.first_seen_at) ??
          nowMs;

        const lowDonationSinceMs =
          dailyTech < 1000
            ? parseDateMs(prevWatch?.low_donation_since) ?? nowMs
            : null;

        watchUpserts.push({
          alliance_tag: allianceTag,
          player_id: pid,
          player_name: pname,
          first_seen_at: new Date(firstSeenMs).toISOString(),
          low_donation_since: lowDonationSinceMs ? new Date(lowDonationSinceMs).toISOString() : null,
          last_daily_tech: dailyTech,
          last_active_score: activityScore,
          updated_at: nowIso,
        });

        if (activeIds.has(pid)) continue;

        const reasons: string[] = [];

        // 1. Did not reach 1,000 donations for over 3 days
        const daysUnder1000 = lowDonationSinceMs
          ? (nowMs - lowDonationSinceMs) / (24 * 60 * 60 * 1000)
          : 0;
        if (dailyTech < 1000 && daysUnder1000 > 3) {
          reasons.push(
            `Following up because ${pname} has not reached 1,000 donations for over 3 days (${Math.floor(
              daysUnder1000
            )}d under 1,000; current daily tech: ${dailyTech.toLocaleString()}).`
          );
        }

        // 2. Inactive / zero activity or zero donations
        if (activityScore === 0 || (dailyTech === 0 && dailyHonor === 0)) {
          reasons.push(
            `Following up because ${pname} shows low or zero activity/donations (activity: ${activityScore}, daily tech: ${dailyTech.toLocaleString()}, daily honor: ${dailyHonor.toLocaleString()}).`
          );
        }

        // 3. Not been online (only when last_online_at timestamp is present and > 3 days ago)
        const lastOnlineMs = parseDateMs(m.last_online_at);
        if (lastOnlineMs && nowMs - lastOnlineMs > THREE_DAYS_MS) {
          const daysOffline = Math.floor((nowMs - lastOnlineMs) / (24 * 60 * 60 * 1000));
          reasons.push(
            `Following up because ${pname} has not been online for over 3 days (${daysOffline} day(s) since last online).`
          );
        }

        // 4. New member needing a quick check-in (within first 7 days of joining/first seen)
        const daysSinceJoin = (nowMs - firstSeenMs) / (24 * 60 * 60 * 1000);
        if (prevWatch && daysSinceJoin > 0 && daysSinceJoin <= 7) {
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
            updated_at: nowIso,
          });
        }
      }

      if (!watchErr && watchUpserts.length > 0) {
        await supabase
          .from("alliance_roster_watch")
          .upsert(watchUpserts, { onConflict: "alliance_tag,player_id" });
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
            : "No new follow-up flags found on this scan.",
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

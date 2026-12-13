import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDeskAllianceTag } from "@/lib/deskAuth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY!;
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

function readNum(obj: any, keys: string[]): number {
  for (const k of keys) {
    const raw = obj?.[k];
    if (raw !== undefined && raw !== null && raw !== "") {
      const n = Number(raw);
      if (Number.isFinite(n)) return n;
    }
  }
  return 0;
}

function readDateVal(obj: any, keys: string[]): unknown {
  for (const k of keys) {
    if (obj?.[k] !== undefined && obj?.[k] !== null && obj?.[k] !== "") {
      return obj[k];
    }
  }
  return null;
}

function formatMillions(pts: number): string {
  return `${(pts / 1_000_000).toFixed(2)}M`;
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
    const {
      action,
      id,
      player_id,
      player_name,
      reason,
      status,
      officer_note,
      snooze_until,
      week_start_date,
    } = body;
    const supabase = getSupabase();

    // Scan weekly alliance duel contributions against a customizable daily or weekly baseline
    if (action === "scan-duel-18m") {
      const mode = body.threshold_mode === "daily" ? "daily" : "weekly";
      const rawMillions = Number(body.threshold_millions);
      const cleanMillions =
        Number.isFinite(rawMillions) && rawMillions > 0
          ? rawMillions
          : mode === "daily"
          ? 3
          : 18;

      // 6 scoring days in an Alliance Duel week
      const weeklyBaselinePts =
        mode === "daily"
          ? Math.round(cleanMillions * 6 * 1_000_000)
          : Math.round(cleanMillions * 1_000_000);

      const dailyBaselinePts = Math.round(weeklyBaselinePts / 6);

      let targetWeek = String(week_start_date || "").trim();

      if (!targetWeek) {
        const { data: latestWeekRow } = await supabase
          .from("alliance_duel_contributions")
          .select("week_start_date")
          .eq("alliance_tag", allianceTag)
          .order("week_start_date", { ascending: false })
          .limit(1)
          .maybeSingle();

        targetWeek = String(latestWeekRow?.week_start_date || "").trim();
      }

      if (!targetWeek) {
        return NextResponse.json(
          { error: "No Alliance Duel weeks logged yet to scan." },
          { status: 400 }
        );
      }

      const [{ data: duelRows, error: duelErr }, { data: existing }] =
        await Promise.all([
          supabase
            .from("alliance_duel_contributions")
            .select("player_uid, player_name, points")
            .eq("alliance_tag", allianceTag)
            .eq("week_start_date", targetWeek),
          supabase
            .from("desk_followups")
            .select("player_id, player_name, status")
            .eq("alliance_tag", allianceTag)
            .neq("status", "resolved"),
        ]);

      if (duelErr) {
        return NextResponse.json({ error: duelErr.message }, { status: 500 });
      }

      const activeNames = new Set(
        (existing || []).map((e) => String(e.player_name || "").trim().toLowerCase())
      );
      const activeIds = new Set(
        (existing || [])
          .map((e) => String(e.player_id || "").trim())
          .filter(Boolean)
      );

      const nowIso = new Date().toISOString();
      const toInsert: any[] = [];

      for (const row of duelRows || []) {
        const pname = String(row.player_name || "").trim();
        const pid = String(row.player_uid || "").trim();
        const pts = Number(row.points) || 0;
        if (!pname || pts >= weeklyBaselinePts) continue;

        if (activeNames.has(pname.toLowerCase())) continue;
        if (pid && activeIds.has(pid)) continue;

        const dailyAvg = formatMillions(pts / 6);
        const ruleSummary =
          mode === "daily"
            ? `${cleanMillions}M/day (${formatMillions(weeklyBaselinePts)} weekly)`
            : `${formatMillions(weeklyBaselinePts)} weekly (${formatMillions(
                dailyBaselinePts
              )}/day)`;

        toInsert.push({
          alliance_tag: allianceTag,
          player_id: pid || pname,
          player_name: pname,
          reason: `Weekly Alliance Duel points under ${ruleSummary} baseline for week of ${targetWeek}: scored ${formatMillions(
            pts
          )} (~${dailyAvg}/day).`,
          status: "open",
          officer_note: "",
          updated_at: nowIso,
        });
      }

      if (toInsert.length > 0) {
        const { error: insErr } = await supabase
          .from("desk_followups")
          .insert(toInsert);
        if (insErr) {
          return NextResponse.json({ error: insErr.message }, { status: 500 });
        }
      }

      return NextResponse.json({
        ok: true,
        message:
          toInsert.length > 0
            ? `Flagged ${toInsert.length} member(s) under ${formatMillions(
                weeklyBaselinePts
              )} (${formatMillions(dailyBaselinePts)}/day) for week of ${targetWeek}.`
            : `All tracked members for week of ${targetWeek} met ${formatMillions(
                weeklyBaselinePts
              )} or are already in the queue.`,
      });
    }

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

      const watchMap = new Map<
        string,
        {
          first_seen_at: string;
          low_donation_since: string | null;
          last_daily_tech: number;
          last_active_score: number;
        }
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

        const activityScore = readNum(m, ["active", "activity", "active_score", "activity_score"]);
        const dailyTech = readNum(m, ["daily_tech", "tech_donation", "tech_donations", "donations"]);
        const dailyHonor = readNum(m, ["daily_honor", "honor_donation", "honor_donations", "honor"]);
        const prevWatch = watchMap.get(pid);

        const explicitJoinMs = parseDateMs(
          readDateVal(m, ["joined_at", "join_time", "joined_date", "created_at"])
        );
        const firstSeenMs =
          explicitJoinMs ?? parseDateMs(prevWatch?.first_seen_at) ?? nowMs;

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

        const daysUnder1000 =
          prevWatch?.low_donation_since && lowDonationSinceMs
            ? (nowMs - lowDonationSinceMs) / (24 * 60 * 60 * 1000)
            : 0;
        if (dailyTech < 1000 && daysUnder1000 > 3) {
          reasons.push(
            `Following up because ${pname} has not reached 1,000 donations for over 3 days (${Math.floor(
              daysUnder1000
            )}d under 1,000; current daily tech: ${dailyTech.toLocaleString()}).`
          );
        }

        if (activityScore === 0 && dailyTech === 0 && dailyHonor === 0) {
          reasons.push(
            `Following up because ${pname} shows zero activity/donations (activity: ${activityScore}, daily tech: ${dailyTech.toLocaleString()}, daily honor: ${dailyHonor.toLocaleString()}).`
          );
        }

        const lastOnlineMs = parseDateMs(
          readDateVal(m, ["last_online_at", "last_seen_at", "last_active_at", "online_at"])
        );
        if (lastOnlineMs && nowMs - lastOnlineMs > THREE_DAYS_MS) {
          const daysOffline = Math.floor((nowMs - lastOnlineMs) / (24 * 60 * 60 * 1000));
          reasons.push(
            `Following up because ${pname} has not been online for over 3 days (${daysOffline} day(s) since last online).`
          );
        }

        if (explicitJoinMs) {
          const daysSinceJoin = (nowMs - explicitJoinMs) / (24 * 60 * 60 * 1000);
          if (daysSinceJoin >= 0 && daysSinceJoin <= 7) {
            reasons.push(
              `Following up with ${pname} for a quick new-member check-in to make sure they are settling in and have what they need.`
            );
          }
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
          snooze_until: snooze_until ?? null,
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
      snooze_until: snooze_until ?? null,
      updated_at: new Date().toISOString(),
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, message: `Flagged ${player_name} for follow-up.` });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Save failed" }, { status: 500 });
  }
}

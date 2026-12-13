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

      // 6 scoring days in a duel week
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

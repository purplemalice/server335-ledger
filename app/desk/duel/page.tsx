"use client";
import { PlayerLink } from "@/components/PlayerProfileModal";

import React, { useEffect, useMemo, useState } from "react";
import {
  matchExtractedDuelRows,
  type MatchedDuelRow as ParsedDraftRow,
  type RawDuelRow,
} from "@/lib/duelRosterMatcher";

type DuelEntry = {
  id?: number;
  player_name: string;
  points: number;
  week_start_date: string;
};

type DailyDuelEntry = {
  player_name: string;
  day_index: number; // 0 = Mon ... 5 = Sat
  points: number;
  week_start_date: string;
};

type WeekSummary = {
  week_start_date: string;
  total_points: number;
  member_count: number;
  met_baseline_count: number;
  under_baseline_count: number;
};

const DAYS = [
  { index: 0, short: "Mon", label: "Monday" },
  { index: 1, short: "Tue", label: "Tuesday" },
  { index: 2, short: "Wed", label: "Wednesday" },
  { index: 3, short: "Thu", label: "Thursday" },
  { index: 4, short: "Fri", label: "Friday" },
  { index: 5, short: "Sat", label: "Saturday" },
];

function getCurrentWeekMondayUtc() {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday)
  );
  return monday.toISOString().slice(0, 10);
}

function formatWeekRangeLabel(mondayIso: string) {
  try {
    const start = new Date(`${mondayIso}T00:00:00Z`);
    const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
    return `${fmt(start)} – ${fmt(end)}`;
  } catch {
    return mondayIso;
  }
}

function parsePointsToken(raw: string): number {
  const clean = raw.replace(/,/g, "").trim();
  const match = clean.match(/^([0-9]+(?:\.[0-9]+)?)\s*([kKmMbB])?$/);
  if (!match) return 0;
  const base = Number(match[1]);
  if (Number.isNaN(base)) return 0;
  const suffix = (match[2] || "").toUpperCase();
  if (suffix === "B") return Math.round(base * 1_000_000_000);
  if (suffix === "M") return Math.round(base * 1_000_000);
  if (suffix === "K") return Math.round(base * 1_000);
  return Math.round(base);
}

function parseQuickPasteLines(rawText: string): RawDuelRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: RawDuelRow[] = [];
  for (const line of lines) {
    const tokenMatch = line.match(/([0-9][0-9,\.]*\s*[kKmMbB]?)\s*$/);
    if (!tokenMatch) continue;
    const points = parsePointsToken(tokenMatch[1]);
    if (points < 0) continue;

    const namePart = line
      .slice(0, tokenMatch.index)
      .replace(/^[#\-•*\d.\s]+/, "")
      .replace(/[,\t|]+/g, " ")
      .trim();

    if (namePart.length >= 1) {
      rows.push({ player_name: namePart, points });
    }
  }
  return rows;
}

function formatPts(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function AllianceDuelPage() {
  const currentMonday = useMemo(() => getCurrentWeekMondayUtc(), []);
  const [weekStart, setWeekStart] = useState(currentMonday);
  const [uploadMode, setUploadMode] = useState<"weekly" | "daily">("weekly");
  const [selectedDay, setSelectedDay] = useState<number>(0); // 0 = Mon
  const [pingScope, setPingScope] = useState<"weekly" | number>(0); // "weekly" or 0=Mon..5=Sat
  const [pingRule, setPingRule] = useState<"zero" | "under">("under");
  const [saveMode, setSaveMode] = useState<"set" | "add">("set");
  const [viewMode, setViewMode] = useState<"weekly" | "daily">("weekly");

  const [knownRoster, setKnownRoster] = useState<string[]>([]);
  const [currentRoster, setCurrentRoster] = useState<string[]>([]);
  const [aliasMap, setAliasMap] = useState<Record<string, string>>({});
  const [memberStatuses, setMemberStatuses] = useState<
    Record<string, { status: string; note: string }>
  >({});
  const [prevWeekTotals, setPrevWeekTotals] = useState<Record<string, number>>({});
  const [streaks, setStreaks] = useState<Record<string, number>>({});
  const [showAliasManager, setShowAliasManager] = useState(false);
  const [postingDiscord, setPostingDiscord] = useState(false);

  const [availableWeeks, setAvailableWeeks] = useState<WeekSummary[]>([]);
  const [draftRows, setDraftRows] = useState<ParsedDraftRow[]>([]);
  const [savedRows, setSavedRows] = useState<DuelEntry[]>([]);
  const [dailyRows, setDailyRows] = useState<DailyDuelEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [quickPasteText, setQuickPasteText] = useState("");
  const [autoFillZero, setAutoFillZero] = useState(true);
  const [showEntryForm, setShowEntryForm] = useState(false);

  // Customizable daily or weekly baseline
  const [baselineMode, setBaselineMode] = useState<"daily" | "weekly">("daily");
  const [baselineMillions, setBaselineMillions] = useState<number>(3);

  const activeBaselinePts = useMemo(() => {
    const clean = baselineMillions > 0 ? baselineMillions : 3;
    return baselineMode === "daily"
      ? Math.round(clean * 6 * 1_000_000)
      : Math.round(clean * 1_000_000);
  }, [baselineMode, baselineMillions]);

  const dailyMinPts = useMemo(
    () => Math.round(activeBaselinePts / 6),
    [activeBaselinePts]
  );

  async function loadWeek(targetWeek: string) {
    const res = await fetch(
      `/api/desk/duel-points?week=${encodeURIComponent(targetWeek)}`
    );
    if (res.ok) {
      const data = await res.json();
      const contribs: DuelEntry[] = Array.isArray(data.contributions)
        ? data.contributions
        : [];
      setSavedRows(contribs);

      const dailies: DailyDuelEntry[] = Array.isArray(data.dailyContributions)
        ? data.dailyContributions
        : [];
      setDailyRows(dailies);

      if (Array.isArray(data.availableWeeks)) {
        setAvailableWeeks(data.availableWeeks);
      }

      if (data.aliases && typeof data.aliases === "object") {
        setAliasMap(data.aliases);
      }
      if (data.memberStatuses) setMemberStatuses(data.memberStatuses);
      if (data.prevWeekTotals) setPrevWeekTotals(data.prevWeekTotals);
      if (data.streaks) setStreaks(data.streaks);

      const rosterFromApi: string[] = Array.isArray(data.rosterNames)
        ? data.rosterNames
        : Array.isArray(data.roster)
        ? data.roster
        : [];

      // Replace roster strictly with the logged-in alliance's members (no pure numeric IDs)
      setKnownRoster(
        Array.from(
          new Set([
            ...rosterFromApi,
            ...contribs.map((c) => c.player_name).filter(Boolean),
          ])
        )
          .map((name) => name.trim())
          .filter((name) => name.length > 0 && !/^\d+$/.test(name))
          .sort((a, b) => a.localeCompare(b))
      );

      const currentFromApi: string[] = Array.isArray(data.currentRosterNames)
        ? data.currentRosterNames
        : rosterFromApi;
      setCurrentRoster(
        currentFromApi
          .map((name) => name.trim())
          .filter((name) => name.length > 0 && !/^\d+$/.test(name))
          .sort((a, b) => a.localeCompare(b))
      );
    }
  }

  useEffect(() => {
    loadWeek(weekStart).catch(() => {});
  }, [weekStart]);

  const unreviewedCount = useMemo(
    () => draftRows.filter((r) => r.match_status === "needs-review").length,
    [draftRows]
  );

  // Detect duplicate player names in the current draft to prevent Postgres ON CONFLICT errors
  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of draftRows) {
      const key = r.player_name.trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return new Set(
      Array.from(counts.entries())
        .filter(([, count]) => count > 1)
        .map(([name]) => name)
    );
  }, [draftRows]);

  function handleApplyQuickPaste() {
    const parsed = parseQuickPasteLines(quickPasteText);
    if (parsed.length === 0) {
      setStatus("No valid lines found. Format each line as: PlayerName 12,345,678");
      return;
    }

    // Apply saved alliance aliases before running fuzzy roster matching
    const resolvedExtracted = parsed.map((row) => {
      const key = row.player_name.trim().toLowerCase();
      const mapped = aliasMap[key];
      return mapped ? { ...row, player_name: mapped } : row;
    });

    const existingPoints = new Set<number>([
      ...draftRows.map((r) => Number(r.points) || 0),
    ]);
    const activeRoster = currentRoster.length > 0 ? currentRoster : knownRoster;
    const matched = matchExtractedDuelRows(
      resolvedExtracted,
      activeRoster,
      existingPoints,
      0.7 // stricter threshold so unrelated names go to review instead of auto-matching
    );

    // Optional: auto-fill missing current roster members with 0 pts
    let missingZeroRows: ParsedDraftRow[] = [];
    if (autoFillZero) {
      const coveredNames = new Set<string>([
        ...draftRows.map((r) => r.player_name.trim().toLowerCase()),
        ...matched.map((m) => m.player_name.trim().toLowerCase()),
      ]);

      const baseRoster = currentRoster.length > 0 ? currentRoster : knownRoster;
      missingZeroRows = baseRoster
        .filter((name) => !coveredNames.has(name.trim().toLowerCase()))
        .map((name) => ({
          player_name: name,
          points: 0,
          match_status: "confirmed" as const,
          candidates: [],
        }));
    }

    setDraftRows((prev) => [...prev, ...matched, ...missingZeroRows]);

    const needsReview = matched.filter(
      (m) => m.match_status === "needs-review"
    ).length;

    const modeLabel =
      uploadMode === "daily" ? `${DAYS[selectedDay].label}` : "Weekly Total";

    setStatus(
      `Quick-pasted ${matched.length} ${modeLabel} row(s)` +
        (missingZeroRows.length > 0
          ? `, auto-added ${missingZeroRows.length} missing current member(s) with 0 pts`
          : "") +
        (needsReview > 0
          ? `, and flagged ${needsReview} unknown/unclear name(s) below.`
          : ".")
    );
    setQuickPasteText("");
  }

  async function handleSaveDraft() {
    if (draftRows.length === 0) return;
    setSaving(true);
    setStatus(null);

    // Deduplicate entries by lowercase player_name before sending to Postgres
    const dedupMap = new Map<string, { player_name: string; points: number }>();
    for (const row of draftRows) {
      const cleanName = row.player_name.trim();
      if (!cleanName) continue;
      const key = cleanName.toLowerCase();
      const pts = Number(row.points) || 0;
      const existing = dedupMap.get(key);
      if (existing) {
        dedupMap.set(key, {
          player_name: existing.player_name,
          points: saveMode === "add" ? existing.points + pts : pts,
        });
      } else {
        dedupMap.set(key, { player_name: cleanName, points: pts });
      }
    }

    const payloadEntries = Array.from(dedupMap.values());

    // Capture any confirmed rename mappings to persist for this alliance
    const confirmedAliases = draftRows
      .filter(
        (r) =>
          r.raw_extracted_name &&
          r.player_name.trim() &&
          r.raw_extracted_name.trim().toLowerCase() !==
            r.player_name.trim().toLowerCase()
      )
      .map((r) => ({
        alias_name: r.raw_extracted_name!.trim(),
        canonical_name: r.player_name.trim(),
      }));

    try {
      const res = await fetch("/api/desk/duel-points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week_start_date: weekStart,
          mode: saveMode,
          upload_mode: uploadMode,
          day_index: uploadMode === "daily" ? selectedDay : undefined,
          entries: payloadEntries,
          aliases: confirmedAliases,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error || "Save failed"}`);
      } else {
        setDraftRows([]);
        setStatus(data.message);
        await loadWeek(weekStart);
      }
    } catch {
      setStatus("Network error saving duel points.");
    } finally {
      setSaving(false);
    }
  }

  async function handleFlagUnderBaseline() {
    setFlagging(true);
    setStatus(null);
    try {
      const res = await fetch("/api/desk/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "scan-duel-18m",
          week_start_date: weekStart,
          threshold_mode: baselineMode,
          threshold_millions: baselineMillions,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus(`✅ ${data.message}`);
      } else {
        setStatus(`❌ ${data.error}`);
      }
    } catch {
      setStatus("❌ Network error sending under-target members to Follow-up Queue.");
    } finally {
      setFlagging(false);
    }
  }

  const weekStats = useMemo(() => {
    const total = savedRows.reduce((sum, r) => sum + Number(r.points || 0), 0);
    const metCount = savedRows.filter(
      (r) => Number(r.points || 0) >= activeBaselinePts
    ).length;
    const underCount = savedRows.filter((r) => {
      const st = memberStatuses[r.player_name.toLowerCase()]?.status;
      return (
        Number(r.points || 0) < activeBaselinePts &&
        st !== "excused" &&
        st !== "alt"
      );
    }).length;
    const topPlayer = savedRows[0] || null;
    return { total, metCount, underCount, topPlayer };
  }, [savedRows, activeBaselinePts, memberStatuses]);

  const biggestJump = useMemo(() => {
    let bestName = "";
    let bestDelta = 0;
    for (const r of savedRows) {
      const prev = prevWeekTotals[r.player_name.toLowerCase()];
      if (prev === undefined) continue;
      const delta = Number(r.points || 0) - prev;
      if (delta > bestDelta) {
        bestDelta = delta;
        bestName = r.player_name;
      }
    }
    return bestDelta > 0 ? { name: bestName, delta: bestDelta } : null;
  }, [savedRows, prevWeekTotals]);

  // Matrix rows for Daily Breakdown view
  const dailyMatrix = useMemo(() => {
    const map = new Map<
      string,
      { player_name: string; days: number[]; total: number }
    >();
    for (const r of savedRows) {
      map.set(r.player_name.toLowerCase(), {
        player_name: r.player_name,
        days: [0, 0, 0, 0, 0, 0],
        total: Number(r.points) || 0,
      });
    }
    for (const d of dailyRows) {
      const key = d.player_name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          player_name: d.player_name,
          days: [0, 0, 0, 0, 0, 0],
          total: 0,
        });
      }
      const entry = map.get(key)!;
      if (d.day_index >= 0 && d.day_index <= 5) {
        entry.days[d.day_index] = Number(d.points) || 0;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [savedRows, dailyRows]);

  const weekOptions = useMemo(() => {
    const map = new Map<string, WeekSummary>();
    map.set(currentMonday, {
      week_start_date: currentMonday,
      total_points: 0,
      member_count: 0,
      met_baseline_count: 0,
      under_baseline_count: 0,
    });
    for (const w of availableWeeks) {
      map.set(w.week_start_date, w);
    }
    return Array.from(map.values()).sort((a, b) =>
      b.week_start_date.localeCompare(a.week_start_date)
    );
  }, [availableWeeks, currentMonday]);

  function handleExportCsv() {
    if (dailyMatrix.length === 0 && savedRows.length === 0) return;

    const header = [
      "Rank",
      "Member",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Total",
    ];

    const rows = dailyMatrix.map((row, idx) => {
      const safeName = `"${row.player_name.replace(/"/g, '""')}"`;
      return [idx + 1, safeName, ...row.days, row.total].join(",");
    });

    const csvContent = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `duel-breakdown-${weekStart}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAlias(aliasKey: string) {
    const res = await fetch(
      `/api/desk/duel-points?alias=${encodeURIComponent(aliasKey)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setStatus(`Removed alias "${aliasKey}".`);
      await loadWeek(weekStart);
    }
  }

  async function handleDeletePlayerRow(playerName: string) {
    if (!window.confirm(`Delete all ${weekStart} duel entries for "${playerName}"?`)) {
      return;
    }
    const res = await fetch(
      `/api/desk/duel-points?player=${encodeURIComponent(playerName)}&week=${encodeURIComponent(weekStart)}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (res.ok) {
      setStatus(`✅ ${data.message}`);
      await loadWeek(weekStart);
    } else {
      setStatus(`❌ ${data.error || "Failed to delete row."}`);
    }
  }

  async function handleClearWeek() {
    if (
      !window.confirm(
        `Clear ALL ${savedRows.length} duel entries (weekly & daily) for ${formatWeekRangeLabel(weekStart)} (${weekStart})? This cannot be undone.`
      )
    ) {
      return;
    }
    const res = await fetch(
      `/api/desk/duel-points?clearWeek=1&week=${encodeURIComponent(weekStart)}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (res.ok) {
      setStatus(`✅ ${data.message}`);
      await loadWeek(weekStart);
    } else {
      setStatus(`❌ ${data.error || "Failed to clear week."}`);
    }
  }

  async function handleUpdateMemberStatus(playerName: string, nextStatus: string) {
    const res = await fetch("/api/desk/duel-points", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update-status",
        player_name: playerName,
        status: nextStatus,
      }),
    });
    if (res.ok) {
      setMemberStatuses((prev) => ({
        ...prev,
        [playerName.toLowerCase()]: {
          status: nextStatus,
          note: prev[playerName.toLowerCase()]?.note || "",
        },
      }));
      setStatus(`Set ${playerName} status to ${nextStatus}.`);
    }
  }

  async function handlePostDiscordRecap() {
    setPostingDiscord(true);
    setStatus(null);
    const top5 = savedRows
      .slice(0, 5)
      .map(
        (r, i) =>
          `${i + 1}. **${r.player_name}** — ${formatPts(Number(r.points))}`
      )
      .join("\n");
    const content = [
      `📊 **Weekly Alliance Duel Recap (${formatWeekRangeLabel(weekStart)})**`,
      `• Total: **${formatPts(weekStats.total)}**`,
      `• Met ${formatPts(activeBaselinePts)}+: **${weekStats.metCount}** | Under (active): **${weekStats.underCount}**`,
      biggestJump
        ? `• Biggest Jump: **${biggestJump.name}** (+${formatPts(biggestJump.delta)})`
        : "",
      "",
      "**Top 5 Scorers:**",
      top5,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const res = await fetch("/api/desk/duel-points", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "discord-recap", content }),
      });
      const data = await res.json();
      setStatus(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`);
    } catch {
      setStatus("❌ Network error posting Discord recap.");
    } finally {
      setPostingDiscord(false);
    }
  }

  function handleCopyMissingPings() {
    const baseRoster = currentRoster.length > 0 ? currentRoster : knownRoster;
    const isWeekly = pingScope === "weekly";
    const threshold = isWeekly ? activeBaselinePts : dailyMinPts;
    const scopeLabel = isWeekly ? "Weekly" : DAYS[pingScope].label;

    const pointsMap = new Map<string, number>();
    if (isWeekly) {
      for (const r of savedRows) {
        pointsMap.set(r.player_name.toLowerCase(), Number(r.points) || 0);
      }
    } else {
      for (const d of dailyRows) {
        if (d.day_index === pingScope) {
          const key = d.player_name.toLowerCase();
          pointsMap.set(key, (pointsMap.get(key) || 0) + (Number(d.points) || 0));
        }
      }
    }

    const flagged = baseRoster.filter((name) => {
      const lower = name.toLowerCase();
      const st = memberStatuses[lower]?.status;
      if (st === "excused" || st === "alt") return false;

      const pts = pointsMap.get(lower) || 0;
      return pingRule === "zero" ? pts <= 0 : pts < threshold;
    });

    if (flagged.length === 0) {
      const ruleText =
        pingRule === "zero"
          ? "has 0 points"
          : `is under ${formatPts(threshold)}`;
      setStatus(`No active current members matched (${scopeLabel} · ${ruleText}).`);
      return;
    }

    const heading =
      pingRule === "zero"
        ? `Friendly reminder for ${scopeLabel} Duel points (0 logged):`
        : `Friendly reminder for ${scopeLabel} Duel points (under ${formatPts(threshold)}):`;

    const text = `${heading}\n${flagged.join(", ")}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setStatus(
      `Copied ${flagged.length} member(s) for ${scopeLabel} (${
        pingRule === "zero" ? "0 pts" : `< ${formatPts(threshold)}`
      }).`
    );
  }

  return (
    <div className="space-y-6 text-xs text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">
            Weekly Alliance Duel Tracker
          </h1>
          <p className="text-[#e4c7dc] mt-1">
            Current baseline goal:{" "}
            <strong className="text-white">
              {formatPts(activeBaselinePts)} / week
            </strong>{" "}
            ({formatPts(dailyMinPts)} / day). Click any week below to inspect
            standings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowEntryForm((prev) => !prev)}
          className="px-3.5 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] shrink-0"
        >
          {showEntryForm ? "Hide Points Uploader ▲" : "+ Log / Paste Duel Points"}
        </button>
      </div>

      {/* Clickable Weekly Calendar / History Strip */}
      <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold uppercase text-[#f9a8d4]">
            Duel Weeks Calendar ({weekOptions.length})
          </span>
          <label className="flex items-center gap-2 text-[11px] text-[#e4c7dc]">
            <span>Jump to Monday:</span>
            <input
              type="date"
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value)}
              className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-2.5 py-1 text-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
          {weekOptions.map((wk) => {
            const isSelected = wk.week_start_date === weekStart;
            const isCurrent = wk.week_start_date === currentMonday;
            return (
              <button
                key={wk.week_start_date}
                type="button"
                onClick={() => setWeekStart(wk.week_start_date)}
                className={`p-3 rounded-xl border text-left transition ${
                  isSelected
                    ? "bg-[#f472b6] text-[#180713] border-[#f472b6] shadow-md"
                    : "bg-[#220d1c] text-white border-[#5c274e] hover:border-[#f472b6]"
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold text-xs">
                  <span>{formatWeekRangeLabel(wk.week_start_date)}</span>
                  {isCurrent && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] uppercase ${
                        isSelected
                          ? "bg-[#180713] text-[#f9a8d4]"
                          : "bg-[#471d3c] text-[#f9a8d4]"
                      }`}
                    >
                      Current
                    </span>
                  )}
                </div>
                <div
                  className={`text-[11px] mt-1 font-semibold ${
                    isSelected ? "text-[#180713]" : "text-emerald-300"
                  }`}
                >
                  {wk.member_count > 0
                    ? `${formatPts(wk.total_points)} pts · ${wk.member_count} players`
                    : "No scores logged yet"}
                </div>
                {wk.member_count > 0 && (
                  <div
                    className={`text-[10px] mt-0.5 ${
                      isSelected ? "text-[#180713]/80" : "text-[#e4c7dc]"
                    }`}
                  >
                    ✓ {wk.met_baseline_count} met 18M · ⚠{" "}
                    {wk.under_baseline_count} under
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Quick Paste / Points Entry Drawer */}
      {showEntryForm && (
        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1">
              <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
                Target Week (Monday UTC)
              </span>
              <input
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
              />
            </label>

            {/* Upload Mode Switcher: Weekly vs Day-by-Day */}
            <div className="space-y-1">
              <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
                Upload Mode
              </span>
              <div className="flex rounded-lg overflow-hidden border border-[#6b305b] bg-[#220d1c]">
                <button
                  type="button"
                  onClick={() => setUploadMode("weekly")}
                  className={`px-3 py-1.5 text-xs font-bold transition ${
                    uploadMode === "weekly"
                      ? "bg-[#f472b6] text-[#180713]"
                      : "text-[#e4c7dc] hover:bg-[#33142b]"
                  }`}
                >
                  Weekly Total
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode("daily")}
                  className={`px-3 py-1.5 text-xs font-bold transition ${
                    uploadMode === "daily"
                      ? "bg-[#f472b6] text-[#180713]"
                      : "text-[#e4c7dc] hover:bg-[#33142b]"
                  }`}
                >
                  Day-by-Day
                </button>
              </div>
            </div>

            <label className="space-y-1">
              <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
                On Save Mode
              </span>
              <select
                value={saveMode}
                onChange={(e) => setSaveMode(e.target.value as "set" | "add")}
                className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
              >
                <option value="set">
                  {uploadMode === "daily"
                    ? `Set / Overwrite ${DAYS[selectedDay].label}`
                    : "Set / Overwrite Week Total"}
                </option>
                <option value="add">
                  {uploadMode === "daily"
                    ? `Add Points to ${DAYS[selectedDay].label}`
                    : "Add Points to Existing Week Total"}
                </option>
              </select>
            </label>
          </div>

          {/* Day Selector Pills (only visible in Day-by-Day mode) */}
          {uploadMode === "daily" && (
            <div className="space-y-1.5">
              <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
                Select Day to Upload
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => {
                  const isActive = selectedDay === d.index;
                  return (
                    <button
                      key={d.index}
                      type="button"
                      onClick={() => setSelectedDay(d.index)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition ${
                        isActive
                          ? "bg-[#10b981] text-[#062419] border-[#10b981]"
                          : "bg-[#220d1c] text-[#e4c7dc] border-[#6b305b] hover:border-[#f472b6]"
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-3 rounded-lg bg-[#220d1c] border border-[#6b305b] space-y-2">
            <label className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Quick Paste{" "}
              {uploadMode === "daily"
                ? `${DAYS[selectedDay].label} Points`
                : "Weekly Duel Points"}{" "}
              (One Player &amp; Points Per Line)
            </label>
            <div className="text-[11px] text-[#e4c7dc]">
              Supports commas, decimals, or suffixes like{" "}
              <code className="text-[#f9a8d4]">M</code> /{" "}
              <code className="text-[#f9a8d4]">K</code> (e.g.{" "}
              <code className="text-[#f9a8d4]">Msdubs 62,829,784</code>):
            </div>
            <textarea
              rows={6}
              value={quickPasteText}
              onChange={(e) => setQuickPasteText(e.target.value)}
              placeholder={"Msdubs 62,829,784\nKsenie 49,449,763"}
              className="w-full rounded-lg border border-[#6b305b] bg-[#190814] p-2.5 font-mono text-xs text-white placeholder-[#9d6e8f]"
            />
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleApplyQuickPaste}
                  className="px-3 py-1.5 rounded-lg bg-[#10b981] text-[#062419] font-bold hover:bg-[#34d399]"
                >
                  Parse &amp; Match Lines
                </button>
                <button
                  type="button"
                  onClick={() => setQuickPasteText("")}
                  className="px-3 py-1.5 rounded-lg bg-[#33142b] border border-[#6b305b] text-[#e4c7dc]"
                >
                  Clear
                </button>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-[#e4c7dc] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoFillZero}
                  onChange={(e) => setAutoFillZero(e.target.checked)}
                  className="rounded border-[#6b305b] bg-[#190814] accent-[#f472b6]"
                />
                <span>Auto-fill missing roster with 0</span>
              </label>
            </div>
          </div>

          {draftRows.length > 0 && (
            <div className="space-y-3 pt-3 border-t border-[#5c274e]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold uppercase text-[#f9a8d4]">
                  Review Entries ({draftRows.length})
                  {unreviewedCount > 0 ? ` · ${unreviewedCount} need name check` : ""}
                  {duplicateNames.size > 0
                    ? ` · ${duplicateNames.size} duplicate(s) will merge on save`
                    : ""}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraftRows((prev) => [
                      ...prev,
                      {
                        player_name: "",
                        points: 0,
                        match_status: "confirmed",
                        candidates: [],
                      },
                    ])
                  }
                  className="px-2.5 py-1 rounded bg-[#471d3c] hover:bg-[#5c274e] font-semibold"
                >
                  + Add Row
                </button>
              </div>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {draftRows.map((row, idx) => {
                  const isUnknown = row.match_status === "needs-review";
                  const isDuplicate = duplicateNames.has(
                    row.player_name.trim().toLowerCase()
                  );
                  const topCandidates =
                    row.candidates && row.candidates.length > 0
                      ? row.candidates
                      : [];
                  const remainingRoster = knownRoster.filter(
                    (name) => !topCandidates.includes(name)
                  );

                  return (
                    <div
                      key={idx}
                      className={`p-2 rounded-lg border space-y-1.5 ${
                        isDuplicate
                          ? "bg-rose-950/30 border-rose-400/70"
                          : isUnknown
                          ? "bg-[#2b1024] border-amber-400/70"
                          : "bg-[#220d1c] border-[#6b305b]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Player name"
                          value={row.player_name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      player_name: val,
                                      match_status: "confirmed",
                                    }
                                  : r
                              )
                            );
                          }}
                          className="flex-1 min-w-[140px] rounded-lg border border-[#6b305b] bg-[#190814] px-2.5 py-1.5 text-white"
                        />

                        {/* Always-available full roster dropdown */}
                        {knownRoster.length > 0 && (
                          <select
                            value={
                              knownRoster.includes(row.player_name)
                                ? row.player_name
                                : ""
                            }
                            onChange={(e) => {
                              if (!e.target.value) return;
                              setDraftRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? {
                                        ...r,
                                        player_name: e.target.value,
                                        match_status: "confirmed",
                                      }
                                    : r
                                )
                              );
                            }}
                            className="max-w-[180px] rounded-lg border border-[#6b305b] bg-[#190814] px-2 py-1.5 text-[11px] text-white"
                          >
                            <option value="">Change / pick member...</option>
                            {topCandidates.length > 0 && (
                              <optgroup label="Closest matches">
                                {topCandidates.map((name) => (
                                  <option key={`cand-${name}`} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <optgroup label="All alliance members">
                              {remainingRoster.map((name) => (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ))}
                            </optgroup>
                          </select>
                        )}

                        <input
                          type="number"
                          placeholder="Points"
                          value={row.points}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setDraftRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, points: val } : r
                              )
                            );
                          }}
                          className="w-32 rounded-lg border border-[#6b305b] bg-[#190814] px-2.5 py-1.5 text-white text-right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftRows((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="px-2 py-1.5 rounded bg-[#190814] border border-[#6b305b] text-rose-300"
                        >
                          ✕
                        </button>
                      </div>

                      {isDuplicate && (
                        <div className="text-[10px] text-rose-300">
                          Duplicate name in draft — will be deduplicated automatically before saving.
                        </div>
                      )}

                      {isUnknown ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
                          <span>
                            Unmatched name:{" "}
                            <strong>
                              &ldquo;{row.raw_extracted_name || row.player_name}&rdquo;
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, match_status: "confirmed" }
                                    : r
                                )
                              )
                            }
                            className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold"
                          >
                            Keep as New Name
                          </button>
                        </div>
                      ) : (
                        row.raw_extracted_name &&
                        row.raw_extracted_name !== row.player_name && (
                          <div className="text-[10px] text-[#c79bbd]">
                            Matched &ldquo;{row.raw_extracted_name}&rdquo; to{" "}
                            <strong className="text-white">
                              {row.player_name}
                            </strong>{" "}
                            (will remember this alias on save)
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveDraft}
                  className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4] disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : `Save ${draftRows.length} ${
                        uploadMode === "daily" ? `${DAYS[selectedDay].short} ` : ""
                      }Contributions`}
                </button>
                <button
                  type="button"
                  onClick={() => setDraftRows([])}
                  className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-[#e4c7dc]"
                >
                  Clear Draft
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {status && (
        <div className="p-2.5 rounded-lg bg-[#33142b] border border-[#6b305b] text-[#f9a8d4]">
          {status}
        </div>
      )}

      {/* Customizable Baseline Control Bar */}
      <div className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold uppercase text-[#f9a8d4]">
            Custom Duel Minimum:
          </span>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={baselineMillions}
            onChange={(e) => setBaselineMillions(Number(e.target.value) || 0)}
            className="w-16 rounded-lg bg-[#220d1c] border border-[#6b305b] px-2 py-1 text-center font-bold text-white"
          />
          <span className="font-bold text-[#f9a8d4]">M</span>
          <select
            value={baselineMode}
            onChange={(e) => {
              const next = e.target.value as "daily" | "weekly";
              setBaselineMode(next);
              setBaselineMillions(next === "daily" ? 3 : 18);
            }}
            className="rounded-lg bg-[#220d1c] border border-[#6b305b] px-2.5 py-1 text-white"
          >
            <option value="daily">Per Day (×6 days)</option>
            <option value="weekly">Per Week Total</option>
          </select>
          <span className="text-[#e4c7dc]">
            = <strong className="text-white">{formatPts(activeBaselinePts)}</strong>{" "}
            weekly target
          </span>
        </div>

        {weekStats.underCount > 0 && (
          <button
            type="button"
            disabled={flagging}
            onClick={handleFlagUnderBaseline}
            className="px-3 py-1.5 rounded-lg bg-amber-400 text-[#180713] font-bold text-[11px] hover:bg-amber-300 disabled:opacity-50"
          >
            {flagging
              ? "Sending to Follow-Ups..."
              : `Send ${weekStats.underCount} Under-${formatPts(
                  activeBaselinePts
                )} to Follow-Ups`}
          </button>
        )}
      </div>

      {/* Selected Week Overall Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e]">
          <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
            Alliance Weekly Total
          </div>
          <div className="text-lg font-bold text-emerald-300 mt-1">
            {formatPts(weekStats.total)}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e]">
          <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
            Met {formatPts(activeBaselinePts)}+ Target
          </div>
          <div className="text-lg font-bold text-emerald-300 mt-1">
            {weekStats.metCount} member{weekStats.metCount === 1 ? "" : "s"}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e]">
          <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
            Under {formatPts(activeBaselinePts)} Target (Active)
          </div>
          <div className="text-lg font-bold text-amber-300 mt-1">
            {weekStats.underCount} member{weekStats.underCount === 1 ? "" : "s"}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e]">
          <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
            Weekly MVP
          </div>
          <div className="text-sm font-bold text-white mt-1 truncate">
            {weekStats.topPlayer
              ? `${weekStats.topPlayer.player_name} (${formatPts(
                  Number(weekStats.topPlayer.points)
                )})`
              : "—"}
          </div>
          {biggestJump && (
            <div className="text-[10px] text-sky-300 mt-0.5 truncate">
              ↑ Jump: {biggestJump.name} (+{formatPts(biggestJump.delta)})
            </div>
          )}
        </div>
      </div>

      {/* Leaderboard Table for Selected Week */}
      <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold uppercase text-[#f9a8d4]">
            Week of {formatWeekRangeLabel(weekStart)} ({weekStart}) ·{" "}
            {savedRows.length} members
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1 rounded-lg bg-[#10b981] text-[#062419] font-bold text-[11px] hover:bg-[#34d399]"
            >
              ⬇ Export CSV (Excel)
            </button>
            <button
              type="button"
              onClick={() => setShowAliasManager((prev) => !prev)}
              className="px-2.5 py-1 rounded-lg bg-[#471d3c] border border-[#6b305b] text-[#f9a8d4] font-bold text-[11px] hover:bg-[#5c274e]"
            >
              Aliases ({Object.keys(aliasMap).length})
            </button>
            {savedRows.length > 0 && (
              <button
                type="button"
                onClick={handleClearWeek}
                className="px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-400/60 text-rose-200 font-bold text-[11px] hover:bg-rose-900/70"
              >
                Clear Week
              </button>
            )}

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#220d1c] border border-[#6b305b] p-0.5">
              <select
                value={pingScope}
                onChange={(e) => {
                  const val = e.target.value;
                  setPingScope(val === "weekly" ? "weekly" : Number(val));
                }}
                className="rounded bg-[#190814] px-2 py-1 text-[11px] text-white"
              >
                <option value="weekly">Weekly</option>
                {DAYS.map((d) => (
                  <option key={d.index} value={d.index}>
                    {d.short}
                  </option>
                ))}
              </select>

              <select
                value={pingRule}
                onChange={(e) => setPingRule(e.target.value as "zero" | "under")}
                className="rounded bg-[#190814] px-2 py-1 text-[11px] text-white"
              >
                <option value="zero">0 pts</option>
                <option value="under">
                  Under{" "}
                  {formatPts(
                    pingScope === "weekly" ? activeBaselinePts : dailyMinPts
                  )}
                </option>
              </select>

              <button
                type="button"
                onClick={handleCopyMissingPings}
                className="px-2.5 py-1 rounded bg-[#471d3c] text-[#f9a8d4] font-bold text-[11px] hover:bg-[#5c274e]"
              >
                Copy List
              </button>
            </div>

            <button
              type="button"
              disabled={postingDiscord || savedRows.length === 0}
              onClick={handlePostDiscordRecap}
              className="px-2.5 py-1 rounded-lg bg-[#5865F2] text-white font-bold text-[11px] hover:bg-[#4752C4] disabled:opacity-50"
            >
              {postingDiscord ? "Posting..." : "Post Discord Recap"}
            </button>

            <div className="flex rounded-lg overflow-hidden border border-[#6b305b] bg-[#220d1c]">
              <button
                type="button"
                onClick={() => setViewMode("weekly")}
                className={`px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "weekly"
                    ? "bg-[#f472b6] text-[#180713]"
                    : "text-[#e4c7dc] hover:bg-[#33142b]"
                }`}
              >
                Weekly Standings
              </button>
              <button
                type="button"
                onClick={() => setViewMode("daily")}
                className={`px-2.5 py-1 text-[11px] font-bold transition ${
                  viewMode === "daily"
                    ? "bg-[#f472b6] text-[#180713]"
                    : "text-[#e4c7dc] hover:bg-[#33142b]"
                }`}
              >
                Daily Breakdown
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Saved Aliases Manager */}
        {showAliasManager && (
          <div className="p-3 rounded-lg bg-[#220d1c] border border-[#6b305b] space-y-2">
            <div className="font-bold text-[#f9a8d4] uppercase text-[11px]">
              Saved Player Aliases
            </div>
            {Object.keys(aliasMap).length === 0 ? (
              <div className="text-[#e4c7dc]">No saved aliases yet.</div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {Object.entries(aliasMap).map(([alias, canonical]) => (
                  <div
                    key={alias}
                    className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#33142b] border border-[#5c274e] text-[11px]"
                  >
                    <span>
                      <strong className="text-amber-300">{alias}</strong> →{" "}
                      <strong className="text-emerald-300">{canonical}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAlias(alias)}
                      className="text-rose-300 hover:text-rose-200 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto -mx-2 px-2">
          {viewMode === "weekly" ? (
            <table className="w-full min-w-[640px] border-collapse text-left border border-[#5c274e]">
              <thead>
                <tr className="border-b border-[#5c274e] text-[#f9a8d4] uppercase text-[11px] bg-[#220d1c]">
                  <th className="py-2 px-2.5 border-r border-[#471d3c] whitespace-nowrap sticky left-0 z-20 bg-[#220d1c] w-9">
                    #
                  </th>
                  <th className="py-2 px-2.5 border-r border-[#471d3c] whitespace-nowrap sticky left-9 z-20 bg-[#220d1c]">
                    Member
                  </th>
                  <th className="py-2 px-2.5 border-r border-[#471d3c] text-right whitespace-nowrap">
                    Weekly Points
                  </th>
                  <th className="py-2 px-2.5 border-r border-[#471d3c] text-right whitespace-nowrap">
                    Daily Avg (6d)
                  </th>
                  <th className="py-2 px-2.5 border-r border-[#471d3c] text-right whitespace-nowrap">
                    Target Status
                  </th>
                  <th className="py-2 px-2.5 text-right whitespace-nowrap">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#471d3c]">
                {savedRows.map((row, idx) => {
                  const pts = Number(row.points || 0);
                  const dailyAvg = Math.round(pts / 6);
                  const metTarget = pts >= activeBaselinePts;
                  const share =
                    weekStats.total > 0
                      ? ((pts / weekStats.total) * 100).toFixed(1)
                      : "0.0";
                  const lowerName = row.player_name.toLowerCase();
                  const prevPts = prevWeekTotals[lowerName];
                  const delta = prevPts !== undefined ? pts - prevPts : null;
                  const streak = streaks[lowerName] || 0;
                  const rowBg = !metTarget
                    ? "bg-[#3d1c2e]"
                    : idx % 2 === 0
                    ? "bg-[#2b1024]"
                    : "bg-[#33142b]";

                  return (
                    <tr key={`${row.player_name}-${idx}`} className={rowBg}>
                      <td
                        className={`py-2 px-2.5 border-r border-[#471d3c] text-[#f9a8d4] whitespace-nowrap tabular-nums sticky left-0 z-10 w-9 ${rowBg}`}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className={`py-2 px-2.5 border-r border-[#471d3c] font-semibold whitespace-nowrap sticky left-9 z-10 ${rowBg}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <PlayerLink playerName={row.player_name} />
                          {idx === 0 && (
                            <span className="px-1 py-0.5 rounded bg-yellow-400/20 text-yellow-300 text-[9px] font-bold">
                              MVP
                            </span>
                          )}
                          {biggestJump?.name === row.player_name && (
                            <span className="px-1 py-0.5 rounded bg-sky-400/20 text-sky-300 text-[9px] font-bold">
                              ↑ JUMP
                            </span>
                          )}
                          {streak >= 2 && (
                            <span className="px-1 py-0.5 rounded bg-emerald-400/20 text-emerald-300 text-[9px] font-bold">
                              🔥{streak}w
                            </span>
                          )}
                          <select
                            value={memberStatuses[lowerName]?.status || "active"}
                            onChange={(e) =>
                              handleUpdateMemberStatus(
                                row.player_name,
                                e.target.value
                              )
                            }
                            className="ml-1 rounded bg-[#190814] border border-[#5c274e] px-1 py-0.5 text-[9px] text-[#e4c7dc]"
                          >
                            <option value="active">Active</option>
                            <option value="excused">Excused</option>
                            <option value="alt">Alt</option>
                            <option value="warning">Warning</option>
                          </select>
                          <button
                            type="button"
                            title={`Delete ${row.player_name} from this week`}
                            onClick={() => handleDeletePlayerRow(row.player_name)}
                            className="ml-1 px-1.5 py-0.5 rounded bg-[#190814] border border-[#5c274e] text-rose-300 hover:bg-rose-950/50 hover:border-rose-400 text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                      <td
                        className={`py-2 px-2.5 border-r border-[#471d3c] text-right font-bold whitespace-nowrap tabular-nums ${
                          metTarget ? "text-emerald-300" : "text-amber-300"
                        }`}
                      >
                        {formatPts(pts)}
                        {delta !== null && delta !== 0 && (
                          <span
                            className={`ml-1 text-[10px] ${
                              delta > 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {delta > 0 ? "▲" : "▼"}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 border-r border-[#471d3c] text-right text-[#e4c7dc] whitespace-nowrap tabular-nums">
                        {formatPts(dailyAvg)}/d
                      </td>
                      <td className="py-2 px-2.5 border-r border-[#471d3c] text-right whitespace-nowrap">
                        {metTarget ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                            ✓ Met
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                            −{formatPts(activeBaselinePts - pts)}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-right text-[#e4c7dc] whitespace-nowrap tabular-nums">
                        {share}%
                      </td>
                    </tr>
                  );
                })}
                {savedRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-[#e4c7dc]">
                      No Alliance Duel points logged for {weekStart} yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[700px] border-collapse text-left border border-[#5c274e]">
              <thead>
                <tr className="border-b border-[#5c274e] text-[#f9a8d4] uppercase text-[11px] bg-[#220d1c]">
                  <th className="py-2 px-2.5 border-r border-[#471d3c] whitespace-nowrap sticky left-0 z-20 bg-[#220d1c] w-9">
                    #
                  </th>
                  <th className="py-2 px-2.5 border-r border-[#471d3c] whitespace-nowrap sticky left-9 z-20 bg-[#220d1c]">
                    Member
                  </th>
                  {DAYS.map((d) => (
                    <th
                      key={d.index}
                      className="py-2 px-2.5 border-r border-[#471d3c] text-right whitespace-nowrap"
                    >
                      {d.short}
                    </th>
                  ))}
                  <th className="py-2 px-2.5 text-right whitespace-nowrap">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#471d3c]">
                {dailyMatrix.map((row, idx) => {
                  const rowBg = idx % 2 === 0 ? "bg-[#2b1024]" : "bg-[#33142b]";
                  return (
                    <tr key={row.player_name} className={rowBg}>
                      <td
                        className={`py-2 px-2.5 border-r border-[#471d3c] text-[#f9a8d4] whitespace-nowrap tabular-nums sticky left-0 z-10 w-9 ${rowBg}`}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className={`py-2 px-2.5 border-r border-[#471d3c] font-semibold whitespace-nowrap sticky left-9 z-10 ${rowBg}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <PlayerLink playerName={row.player_name} />
                          <button
                            type="button"
                            title={`Delete ${row.player_name} from this week`}
                            onClick={() => handleDeletePlayerRow(row.player_name)}
                            className="px-1.5 py-0.5 rounded bg-[#190814] border border-[#5c274e] text-rose-300 hover:bg-rose-950/50 hover:border-rose-400 text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                      {row.days.map((pts, i) => (
                        <td
                          key={i}
                          className={`py-2 px-2.5 border-r border-[#471d3c] text-right whitespace-nowrap tabular-nums ${
                            pts >= dailyMinPts
                              ? "text-emerald-300"
                              : pts > 0
                              ? "text-amber-300"
                              : "text-rose-400/70"
                          }`}
                        >
                          {pts > 0 ? formatPts(pts) : "—"}
                        </td>
                      ))}
                      <td className="py-2 px-2.5 text-right font-bold text-white whitespace-nowrap tabular-nums">
                        {formatPts(row.total)}
                      </td>
                    </tr>
                  );
                })}
                {dailyMatrix.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-4 text-center text-[#e4c7dc]">
                      No daily or weekly points logged for {weekStart} yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

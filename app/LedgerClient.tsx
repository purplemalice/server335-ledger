"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AllianceDelta, MemberReading } from "@/lib/ledger";

export interface KvkScoreInfo {
  kvkRank: number | null;
  kvkPoints: number;
  battlePoints: number;
  kvkWeek: string;
  kvkStage: string;
}

export interface SnapshotTimelineItem {
  id: number;
  label: string;
  capturedAt: string;
  readings: MemberReading[];
}

export interface EventSummaryItem {
  id: number;
  name: string;
  snapshotCount: number;
  startAt: string | null;
  endAt: string | null;
}

type ActiveTab = "ledger" | "events" | "alliances" | "players" | "fight-clock";
type ChangeTab = "might-up" | "might-down" | "kills-up";

function formatCompact(num: number, exact = false): string {
  if (exact) return Math.round(num).toLocaleString();
  const abs = Math.abs(num);
  const sign = num < 0 ? "−" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${Math.round(abs)}`;
}

function formatServerTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}

export default function LedgerClient({
  events,
  eventSummaries,
  selectedEventId,
  compareEventId,
  alliances,
  compareAlliances,
  kvkByAlliance = {},
  timelineSnapshots = [],
}: {
  events: Array<{ id: number; name: string }>;
  eventSummaries: EventSummaryItem[];
  selectedEventId: number | null;
  compareEventId: number | null;
  alliances: AllianceDelta[];
  compareAlliances: AllianceDelta[] | null;
  kvkByAlliance?: Record<string, KvkScoreInfo>;
  timelineSnapshots?: SnapshotTimelineItem[];
}) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("ledger");
  const [exactNumbers, setExactNumbers] = useState(false);
  const [expandedAlliance, setExpandedAlliance] = useState<string | null>(null);
  const [splitPopover, setSplitPopover] = useState<string | null>(null);
  const [showComparePicker, setShowComparePicker] = useState(Boolean(compareEventId));
  const [changeTab, setChangeTab] = useState<ChangeTab>("kills-up");

  const [fromSnapIdx, setFromSnapIdx] = useState(0);
  const [toSnapIdx, setToSnapIdx] = useState(Math.max(0, timelineSnapshots.length - 1));
  const [timeMemberSearch, setTimeMemberSearch] = useState("");
  const [timePage, setTimePage] = useState(1);

  const [playerSearch, setPlayerSearch] = useState("");
  const [playerAllianceFilter, setPlayerAllianceFilter] = useState("ALL");
  const [playerSort, setPlayerSort] = useState<"might" | "kills" | "killsDelta">("might");
  const [directoryExpandedAlliance, setDirectoryExpandedAlliance] = useState<string | null>(null);

  const [officerMode, setOfficerMode] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [eventName, setEventName] = useState(
    events.find((e) => e.id === selectedEventId)?.name || "KvK · Round 1"
  );
  const [snapshotType, setSnapshotType] = useState("start");
  const [kvkWeek, setKvkWeek] = useState("");
  const [csvText, setCsvText] = useState("");
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncingApi, setSyncingApi] = useState(false);

  useEffect(() => {
    setToSnapIdx(Math.max(0, timelineSnapshots.length - 1));
    setFromSnapIdx(0);
  }, [timelineSnapshots.length]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("officer") === "1") {
      setOfficerMode(true);
      setShowUpload(true);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        setOfficerMode((prev) => !prev);
        setShowUpload((prev) => !prev);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleLastAsylumSync() {
    if (!adminPassword.trim()) {
      setUploadStatus("Error: Enter your Admin Password first.");
      return;
    }
    if (!eventName.trim()) {
      setUploadStatus("Error: Enter an Event Name first.");
      return;
    }

    setSyncingApi(true);
    setUploadStatus("Pulling all Server 335 alliances, rosters, and KvK results from LastAsylum.gg...");

    try {
      const res = await fetch("/api/sync-lastasylum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword, eventName, snapshotType, kvkWeek }),
      });
      const data = await res.json();

      if (!res.ok) {
        setUploadStatus(`Error: ${data.error || "LastAsylum sync failed"}`);
      } else {
        setUploadStatus(
          `Synced ${data.alliancesSynced} alliances, ${data.playersSynced} players, and ${data.kvkAlliancesSynced} KvK rankings! Refreshing...`
        );
        setTimeout(() => window.location.reload(), 1100);
      }
    } catch (err) {
      setUploadStatus(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setSyncingApi(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setUploadStatus(null);

    try {
      const lines = csvText.trim().split(/\r?\n/).filter((line) => line.trim().length > 0);
      if (lines.length < 2) {
        setUploadStatus("Error: Paste CSV with a header row plus at least 1 player row.");
        setSubmitting(false);
        return;
      }

      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(",").map((c) => c.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] ?? "";
        });
        return obj;
      });

      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword, eventName, snapshotType, rows }),
      });
      const data = await res.json();

      if (!res.ok) {
        setUploadStatus(`Error: ${data.error || "Upload failed"}`);
      } else {
        setUploadStatus(`Uploaded ${data.count} player rows! Refreshing...`);
        setTimeout(() => window.location.reload(), 1000);
      }
    } catch (err) {
      setUploadStatus(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setSubmitting(false);
    }
  }

  const allMembersFlat = useMemo(() => {
    const list: Array<{
      playerId: string;
      playerName: string;
      allianceTag: string;
      allianceName: string;
      startMight: number;
      endMight: number;
      mightDelta: number;
      startKills: number;
      endKills: number;
      killsDelta: number;
      status: "stayed" | "joined" | "left";
    }> = [];

    for (const a of alliances) {
      for (const m of a.memberBreakdown) {
        list.push({
          playerId: m.playerId,
          playerName: m.playerName,
          allianceTag: a.tag,
          allianceName: a.name,
          startMight: m.startMight,
          endMight: m.endMight,
          mightDelta: m.mightDelta,
          startKills: m.startKills,
          endKills: m.endKills,
          killsDelta: m.killsDelta,
          status: m.status,
        });
      }
    }
    return list;
  }, [alliances]);

  const biggestChanges = useMemo(() => {
    const stayedMembers = allMembersFlat.filter((m) => m.status === "stayed");

    if (changeTab === "might-up") {
      return {
        topAlliances: [...alliances].sort((a, b) => b.organicMightDelta - a.organicMightDelta).slice(0, 5),
        topMembers: [...stayedMembers].sort((a, b) => b.mightDelta - a.mightDelta).slice(0, 5),
      };
    }
    if (changeTab === "might-down") {
      return {
        topAlliances: [...alliances].sort((a, b) => a.organicMightDelta - b.organicMightDelta).slice(0, 5),
        topMembers: [...stayedMembers].sort((a, b) => a.mightDelta - b.mightDelta).slice(0, 5),
      };
    }
    return {
      topAlliances: [...alliances].sort((a, b) => b.organicKillsDelta - a.organicKillsDelta).slice(0, 5),
      topMembers: [...stayedMembers].sort((a, b) => b.killsDelta - a.killsDelta).slice(0, 5),
    };
  }, [alliances, allMembersFlat, changeTab]);

  const killsByTimeData = useMemo(() => {
    if (timelineSnapshots.length === 0) {
      return { totalKills: 0, membersCounted: 0, alliancesCounted: 0, rows: [] };
    }

    const safeFrom = Math.min(fromSnapIdx, timelineSnapshots.length - 1);
    const safeTo = Math.min(toSnapIdx, timelineSnapshots.length - 1);
    const fromSnap = timelineSnapshots[safeFrom];
    const toSnap = timelineSnapshots[safeTo];

    const fromMap = new Map(fromSnap.readings.map((r) => [r.playerId, r]));
    const alliancesSet = new Set<string>();
    let totalKills = 0;

    const rows: Array<{
      playerId: string;
      playerName: string;
      allianceTag: string;
      killsGained: number;
      mightEnd: number;
      totalKillsEnd: number;
    }> = [];

    for (const r of toSnap.readings) {
      alliancesSet.add(r.allianceId);
      const prev = fromMap.get(r.playerId);
      const gained = prev ? Math.max(0, r.kills - prev.kills) : 0;
      totalKills += gained;
      rows.push({
        playerId: r.playerId,
        playerName: r.playerName,
        allianceTag: r.allianceId,
        killsGained: gained,
        mightEnd: r.might,
        totalKillsEnd: r.kills,
      });
    }

    rows.sort((a, b) => b.killsGained - a.killsGained || b.mightEnd - a.mightEnd);

    return {
      totalKills,
      membersCounted: toSnap.readings.length,
      alliancesCounted: alliancesSet.size,
      rows,
    };
  }, [timelineSnapshots, fromSnapIdx, toSnapIdx]);

  const filteredTimeRows = useMemo(() => {
    if (!timeMemberSearch.trim()) return killsByTimeData.rows;
    const q = timeMemberSearch.toLowerCase();
    return killsByTimeData.rows.filter(
      (r) => r.playerName.toLowerCase().includes(q) || r.allianceTag.toLowerCase().includes(q)
    );
  }, [killsByTimeData.rows, timeMemberSearch]);

  const pageSize = 50;
  const totalTimePages = Math.max(1, Math.ceil(filteredTimeRows.length / pageSize));
  const pagedTimeRows = filteredTimeRows.slice((timePage - 1) * pageSize, timePage * pageSize);

  const serverPulseIntervals = useMemo(() => {
    if (timelineSnapshots.length < 2) return [];
    const intervals: Array<{ label: string; killsGained: number; alliancesRead: number }> = [];

    for (let i = 1; i < timelineSnapshots.length; i++) {
      const prev = timelineSnapshots[i - 1];
      const curr = timelineSnapshots[i];
      const prevMap = new Map(prev.readings.map((r) => [r.playerId, r]));
      const alliancesSet = new Set<string>();
      let gained = 0;

      for (const r of curr.readings) {
        alliancesSet.add(r.allianceId);
        const p = prevMap.get(r.playerId);
        if (p && r.kills > p.kills) gained += r.kills - p.kills;
      }

      intervals.push({
        label: `${formatServerTime(prev.capturedAt)} → ${formatServerTime(curr.capturedAt)}`,
        killsGained: gained,
        alliancesRead: alliancesSet.size,
      });
    }
    return intervals;
  }, [timelineSnapshots]);

  const maxPulseKills = Math.max(1, ...serverPulseIntervals.map((iv) => iv.killsGained));

  const directoryPlayers = useMemo(() => {
    const active = allMembersFlat.filter((m) => m.status !== "left");
    const filtered = active.filter((m) => {
      if (playerAllianceFilter !== "ALL" && m.allianceTag !== playerAllianceFilter) return false;
      if (playerSearch.trim()) {
        const q = playerSearch.toLowerCase();
        return (
          m.playerName.toLowerCase().includes(q) ||
          m.allianceTag.toLowerCase().includes(q) ||
          m.allianceName.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (playerSort === "kills") return b.endKills - a.endKills;
      if (playerSort === "killsDelta") return b.killsDelta - a.killsDelta;
      return b.endMight - a.endMight;
    });
  }, [allMembersFlat, playerAllianceFilter, playerSearch, playerSort]);

  const currentEventObj = events.find((e) => e.id === selectedEventId);
  const startSnap = timelineSnapshots[0];
  const endSnap = timelineSnapshots[timelineSnapshots.length - 1];

  return (
    <div className="min-h-screen bg-[#f4efe6] text-[#2c2520] font-serif flex flex-col">
      <header className="bg-[#3b1c26] text-[#f4efe6] px-4 sm:px-6 py-2.5 flex flex-wrap justify-between items-center gap-3">
        <div
          onDoubleClick={() => {
            setOfficerMode((prev) => !prev);
            setShowUpload((prev) => !prev);
          }}
          className="flex items-center gap-2 font-bold tracking-wide text-base sm:text-lg select-none cursor-pointer"
        >
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#f4efe6] text-[#3b1c26] text-xs font-black">
            335
          </span>
          <span>Event Ledger</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-sans text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("players")}
            className="px-2.5 py-1.5 rounded bg-[#4e2633] hover:bg-[#5f2f3f] text-[#f4efe6] border border-[#6e3a4b] flex items-center gap-1.5"
          >
            <span>🔍 Players</span>
          </button>

          {events.length > 0 && (
            <select
              value={selectedEventId ?? ""}
              onChange={(e) => {
                const suffix = officerMode ? "&officer=1" : "";
                window.location.href = `/?event=${e.target.value}${suffix}`;
              }}
              className="px-2.5 py-1.5 rounded bg-[#4e2633] text-[#f4efe6] border border-[#6e3a4b] font-medium"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}

          {officerMode && (
            <button
              type="button"
              onClick={() => setShowUpload(!showUpload)}
              className="px-2.5 py-1.5 rounded bg-[#f4efe6] text-[#3b1c26] font-semibold hover:bg-[#e6dec8]"
            >
              {showUpload ? "Close Sync" : "+ Sync Data"}
            </button>
          )}
        </div>
      </header>

      <div
        className="h-2.5 w-full bg-[#3b1c26]"
        style={{
          backgroundImage: "radial-gradient(circle at 10px 10px, #f4efe6 8px, transparent 8.5px)",
          backgroundSize: "20px 10px",
        }}
      />

      <nav className="border-b border-[#d6cbb8] bg-[#f4efe6] px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex items-center gap-5 sm:gap-7 font-sans text-sm overflow-x-auto">
          {(
            [
              { id: "ledger", label: "Ledger" },
              { id: "events", label: "Events" },
              { id: "alliances", label: "Alliances" },
              { id: "players", label: "Players" },
              { id: "fight-clock", label: "Fight clock" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 border-b-2 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "border-[#3b1c26] font-bold text-[#2c2520]"
                  : "border-transparent text-[#6e6257] hover:text-[#2c2520]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {officerMode && showUpload && (
        <section className="max-w-5xl w-full mx-auto mt-5 px-4 sm:px-6">
          <div className="p-5 bg-[#faf6ee] border border-[#b8aa96] rounded shadow-sm font-sans text-sm space-y-5">
            <div>
              <h2 className="font-bold text-base mb-1 text-[#5a2338]">
                1. One-Click Sync from LastAsylum.gg (All Server 335 + KvK)
              </h2>
              <p className="text-xs text-[#6e6257] mb-3">
                Pulls all Server 335 alliances, full member rosters (Might &amp; Kills), and KvK alliance &amp; battle rankings.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-3">
                <input
                  type="password"
                  placeholder="Admin Password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
                />
                <input
                  type="text"
                  placeholder="Event Name (e.g. KvK 12/06)"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
                />
                <select
                  value={snapshotType}
                  onChange={(e) => setSnapshotType(e.target.value)}
                  className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="start">START Snapshot</option>
                  <option value="reading">MID-EVENT Reading</option>
                  <option value="end">END Snapshot</option>
                </select>
                <input
                  type="text"
                  placeholder="KvK Week (optional YYYY-MM-DD)"
                  value={kvkWeek}
                  onChange={(e) => setKvkWeek(e.target.value)}
                  className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleLastAsylumSync}
                disabled={syncingApi || submitting}
                className="px-4 py-2 bg-[#234d38] text-white rounded font-semibold hover:bg-[#1a3a2a] disabled:opacity-50"
              >
                {syncingApi
                  ? "Syncing Server 335 & KvK..."
                  : `Sync All Server 335 + KvK (${snapshotType.toUpperCase()})`}
              </button>
            </div>

            {uploadStatus && (
              <div className="p-2.5 rounded bg-[#efe8da] border border-[#d6cbb8] text-xs font-medium text-[#5a2338]">
                {uploadStatus}
              </div>
            )}

            <div className="border-t border-[#d6cbb8] pt-4">
              <h3 className="font-bold text-sm mb-1 text-[#5a2338]">
                2. Manual CSV Backup Upload
              </h3>
              <form onSubmit={handleUpload} className="space-y-2.5">
                <textarea
                  rows={3}
                  required
                  placeholder={`alliance_tag,alliance_name,player_id,player_name,might,kills\nNODC,No Discord,101,HamPanties,125000000,4500000`}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full border border-[#b8aa96] rounded p-2 font-mono text-xs bg-white"
                />
                <button
                  type="submit"
                  disabled={submitting || syncingApi}
                  className="px-4 py-1.5 bg-[#5a2338] text-white rounded font-semibold hover:bg-[#471b2c] disabled:opacity-50"
                >
                  {submitting ? "Uploading..." : "Save Manual CSV Snapshot"}
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        <div className="mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#2c2520]">
            Server 335 · Event Ledger
          </h1>
          <p className="text-sm text-[#6e6257] font-sans mt-0.5">
            kept by NODC &amp; Server 335 Officers · synced via LastAsylum.gg
          </p>
        </div>

        {activeTab === "ledger" && (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#d6cbb8]">
              <div>
                <h2 className="text-2xl font-bold">
                  {currentEventObj?.name || "No Events Recorded Yet"}
                </h2>
                <p className="text-xs font-sans text-[#6e6257] mt-1">
                  Server 335 · {alliances.length} alliances ·{" "}
                  {allMembersFlat.filter((m) => m.status !== "left").length} tracked members
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 font-sans text-xs">
                <button
                  type="button"
                  onClick={() => setShowComparePicker(!showComparePicker)}
                  className={`px-3 py-1.5 border rounded font-medium flex items-center gap-1.5 ${
                    compareEventId
                      ? "bg-[#3b1c26] text-white border-[#3b1c26]"
                      : "bg-[#faf6ee] border-[#b8aa96] hover:bg-[#ebe3d5]"
                  }`}
                >
                  <span>⇄ Compare</span>
                </button>

                <label className="px-3 py-1.5 border border-[#b8aa96] bg-[#faf6ee] rounded flex items-center gap-2 cursor-pointer hover:bg-[#ebe3d5]">
                  <input
                    type="checkbox"
                    checked={exactNumbers}
                    onChange={(e) => setExactNumbers(e.target.checked)}
                  />
                  <span>Exact numbers</span>
                </label>
              </div>
            </div>

            {showComparePicker && (
              <div className="mt-3 p-3 bg-[#faf6ee] border border-[#b8aa96] rounded font-sans text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Compare against:</span>
                  <select
                    value={compareEventId ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const suffix = officerMode ? "&officer=1" : "";
                      window.location.href = val
                        ? `/?event=${selectedEventId}&compare=${val}${suffix}`
                        : `/?event=${selectedEventId}${suffix}`;
                    }}
                    className="border border-[#b8aa96] rounded px-2.5 py-1 bg-white"
                  >
                    <option value="">-- Select another event --</option>
                    {events
                      .filter((ev) => ev.id !== selectedEventId)
                      .map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.name}
                        </option>
                      ))}
                  </select>
                </div>
                {compareEventId && (
                  <button
                    type="button"
                    onClick={() => {
                      const suffix = officerMode ? "&officer=1" : "";
                      window.location.href = `/?event=${selectedEventId}${suffix}`;
                    }}
                    className="text-[#5a2338] underline"
                  >
                    Clear comparison
                  </button>
                )}
              </div>
            )}

            <div className="py-4 space-y-3 border-b border-[#d6cbb8] font-sans text-xs">
              <div className="font-serif italic text-sm text-[#4a4038]">
                KvK results &amp; event breakdown
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="#biggest-changes" className="px-3 py-1.5 bg-[#faf6ee] border border-[#b8aa96] rounded hover:bg-[#ebe3d5]">
                  Biggest changes ↓
                </a>
                <a href="#kills-by-time" className="px-3 py-1.5 bg-[#faf6ee] border border-[#b8aa96] rounded hover:bg-[#ebe3d5]">
                  Kills by time ↓
                </a>
                <a href="#server-pulse" className="px-3 py-1.5 bg-[#faf6ee] border border-[#b8aa96] rounded hover:bg-[#ebe3d5]">
                  Server pulse ↓
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[#6e6257] pt-1">
                {endSnap && (
                  <span className="px-2.5 py-1 bg-[#faf6ee] border border-[#d6cbb8] rounded">
                    ✓ Last updated at {formatServerTime(endSnap.capturedAt)} UTC
                  </span>
                )}
                {startSnap && endSnap && (
                  <span>
                    <strong>START</strong> {formatServerTime(startSnap.capturedAt)} →{" "}
                    <strong>END</strong> {formatServerTime(endSnap.capturedAt)} UTC (
                    {timelineSnapshots.length} reading{timelineSnapshots.length === 1 ? "" : "s"})
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-4 text-[11px] text-[#7a6e63]">
                <span>▲ Up</span>
                <span>▼ Down</span>
                <span>= Same</span>
                <span># Rank</span>
                <span>* Includes member changes: tap <strong>*</strong> for the split</span>
              </div>
            </div>

            {alliances.length === 0 ? (
              <div className="my-6 p-8 text-center bg-[#faf6ee] border border-[#d6cbb8] rounded text-[#6e6257]">
                No snapshot data found for Server 335 yet.
              </div>
            ) : (
              <div className="mt-4 bg-[#faf6ee] border border-[#d6cbb8] rounded shadow-sm overflow-hidden">
                <div className="grid grid-cols-12 px-4 py-2.5 bg-[#efe8da] border-b border-[#d6cbb8] font-sans text-[11px] font-bold uppercase tracking-wider text-[#6e6257]">
                  <div className="col-span-5">Alliance</div>
                  <div className="col-span-3 text-right">Might</div>
                  <div className="col-span-2 text-right">Kills</div>
                  <div className="col-span-2 text-right">Members</div>
                </div>

                <div className="divide-y divide-[#d6cbb8]">
                  {alliances.map((a, idx) => {
                    const hasRosterChange = a.membersJoined > 0 || a.membersLeft > 0;
                    const memberNetDelta = a.membersJoined - a.membersLeft;
                    const memberPct =
                      a.startMembersCount > 0
                        ? ((memberNetDelta / a.startMembersCount) * 100).toFixed(1)
                        : "0.0";
                    const mightPct =
                      a.startMight > 0
                        ? ((a.totalMightDelta / a.startMight) * 100).toFixed(1)
                        : "0.0";
                    const kvk = kvkByAlliance[a.allianceId];
                    const comp = compareAlliances?.find((c) => c.allianceId === a.allianceId);

                    return (
                      <div key={a.allianceId} className="p-4">
                        <div className="grid grid-cols-12 items-start gap-2">
                          <div className="col-span-5">
                            <div className="font-bold text-base leading-snug">
                              <span className="text-[#7a6e63] font-sans text-xs mr-2">
                                #{idx + 1} =
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setDirectoryExpandedAlliance(a.allianceId);
                                  setActiveTab("alliances");
                                }}
                                className="underline decoration-[#b8aa96] hover:text-[#5a2338] text-left"
                              >
                                [{a.tag}] {a.name}
                              </button>
                            </div>

                            {kvk && (kvk.kvkPoints > 0 || kvk.battlePoints > 0) && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5 font-sans text-[11px] text-[#5a2338]">
                                {kvk.kvkPoints > 0 && (
                                  <span className="bg-[#efe8da] border border-[#d6cbb8] px-2 py-0.5 rounded">
                                    KvK{kvk.kvkRank ? ` #${kvk.kvkRank}` : ""}:{" "}
                                    <strong>{formatCompact(kvk.kvkPoints, exactNumbers)}</strong> pts
                                  </span>
                                )}
                                {kvk.battlePoints > 0 && (
                                  <span className="bg-[#efe8da] border border-[#d6cbb8] px-2 py-0.5 rounded">
                                    Battle:{" "}
                                    <strong>{formatCompact(kvk.battlePoints, exactNumbers)}</strong>
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="mt-1.5 font-sans text-xs text-[#6e6257]">
                              {a.activeKillersCount} of {a.endMembersCount} members gained kills ·{" "}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedAlliance(
                                    expandedAlliance === a.allianceId ? null : a.allianceId
                                  )
                                }
                                className="underline hover:text-[#2c2520]"
                              >
                                {expandedAlliance === a.allianceId
                                  ? "Hide members ▲"
                                  : "Per-member kills →"}
                              </button>
                            </div>
                          </div>

                          <div className="col-span-3 text-right font-sans">
                            <div className="font-bold text-sm">
                              {formatCompact(a.endMight, exactNumbers)}
                            </div>
                            <div
                              className={`text-xs ${
                                a.totalMightDelta < 0
                                  ? "text-red-700"
                                  : a.totalMightDelta > 0
                                  ? "text-emerald-700"
                                  : "text-[#6e6257]"
                              }`}
                            >
                              {a.totalMightDelta > 0 ? "▲ +" : a.totalMightDelta < 0 ? "▼ " : "= "}
                              {formatCompact(a.totalMightDelta, exactNumbers)} ({mightPct}%)
                              {hasRosterChange && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSplitPopover(
                                      splitPopover === a.allianceId ? null : a.allianceId
                                    )
                                  }
                                  className="ml-1 px-1 bg-[#e6dec8] rounded font-bold text-[#3b1c26]"
                                >
                                  *
                                </button>
                              )}
                            </div>
                            {comp && (
                              <div className="text-[11px] text-[#7a6e63] mt-0.5">
                                vs {formatCompact(comp.totalMightDelta, exactNumbers)}
                              </div>
                            )}
                          </div>

                          <div className="col-span-2 text-right font-sans">
                            <div className="font-bold text-sm">
                              {formatCompact(a.endKills, exactNumbers)}
                            </div>
                            <div
                              className={`text-xs ${
                                a.organicKillsDelta > 0 ? "text-emerald-700" : "text-[#6e6257]"
                              }`}
                            >
                              {a.organicKillsDelta > 0 ? "▲ +" : "= "}
                              {formatCompact(a.organicKillsDelta, exactNumbers)}
                              {hasRosterChange && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSplitPopover(
                                      splitPopover === a.allianceId ? null : a.allianceId
                                    )
                                  }
                                  className="ml-1 px-1 bg-[#e6dec8] rounded font-bold text-[#3b1c26]"
                                >
                                  *
                                </button>
                              )}
                            </div>
                            {comp && (
                              <div className="text-[11px] text-[#7a6e63] mt-0.5">
                                vs +{formatCompact(comp.organicKillsDelta, exactNumbers)}
                              </div>
                            )}
                          </div>

                          <div className="col-span-2 text-right font-sans">
                            <div className="font-bold text-sm">{a.endMembersCount}</div>
                            <div
                              className={`text-xs ${
                                memberNetDelta > 0
                                  ? "text-emerald-700"
                                  : memberNetDelta < 0
                                  ? "text-red-700"
                                  : "text-[#6e6257]"
                              }`}
                            >
                              {memberNetDelta > 0
                                ? `▲ +${memberNetDelta} (${memberPct}%)`
                                : memberNetDelta < 0
                                ? `▼ ${memberNetDelta} (${memberPct}%)`
                                : "= 0"}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAlliance(
                                  expandedAlliance === a.allianceId ? null : a.allianceId
                                )
                              }
                              className="mt-1.5 px-2.5 py-1 text-xs border border-[#b8aa96] rounded bg-white hover:bg-[#ebe3d5]"
                            >
                              {expandedAlliance === a.allianceId ? "Details ▲" : "Details ▾"}
                            </button>
                          </div>
                        </div>

                        {hasRosterChange && splitPopover === a.allianceId && (
                          <div className="mt-3 p-3 bg-[#efe8da] border border-[#c8bba6] rounded font-sans text-xs grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <div className="font-bold text-[#3b1c26] mb-1">Might split</div>
                              <div className="flex justify-between">
                                <span>Total change:</span>
                                <span>{formatCompact(a.totalMightDelta, exactNumbers)}</span>
                              </div>
                              {a.membersJoined > 0 && (
                                <div className="flex justify-between text-emerald-800">
                                  <span>Came in with {a.membersJoined} who joined:</span>
                                  <span>+{formatCompact(a.joinedMightDelta, exactNumbers)}</span>
                                </div>
                              )}
                              {a.membersLeft > 0 && (
                                <div className="flex justify-between text-red-800">
                                  <span>Went with {a.membersLeft} who left:</span>
                                  <span>{formatCompact(a.leftMightDelta, exactNumbers)}</span>
                                </div>
                              )}
                              <div className="flex justify-between font-bold border-t border-[#d6cbb8] mt-1 pt-1">
                                <span>Without them (organic):</span>
                                <span>{formatCompact(a.organicMightDelta, exactNumbers)}</span>
                              </div>
                            </div>

                            <div>
                              <div className="font-bold text-[#3b1c26] mb-1">Kills split</div>
                              <div className="flex justify-between font-bold">
                                <span>Gained by members in both readings:</span>
                                <span className="text-emerald-800">
                                  +{formatCompact(a.organicKillsDelta, exactNumbers)}
                                </span>
                              </div>
                              {a.membersJoined > 0 && (
                                <div className="flex justify-between text-[#6e6257]">
                                  <span>Came in with {a.membersJoined} who joined:</span>
                                  <span>+{formatCompact(a.joinedKillsDelta, exactNumbers)}</span>
                                </div>
                              )}
                              {a.membersLeft > 0 && (
                                <div className="flex justify-between text-[#6e6257]">
                                  <span>Went with {a.membersLeft} who left:</span>
                                  <span>{formatCompact(a.leftKillsDelta, exactNumbers)}</span>
                                </div>
                              )}
                              <div className="flex justify-between border-t border-[#d6cbb8] mt-1 pt-1">
                                <span>Change in Total kills:</span>
                                <span>{formatCompact(a.totalKillsDelta, exactNumbers)}</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {expandedAlliance === a.allianceId && (
                          <div className="mt-3 pt-3 border-t border-[#e0d6c5] max-h-80 overflow-y-auto font-sans text-xs">
                            <table className="w-full text-left">
                              <thead>
                                <tr className="text-[#7a6e63] border-b border-[#e0d6c5]">
                                  <th className="py-1.5">Member</th>
                                  <th className="py-1.5">Status</th>
                                  <th className="py-1.5 text-right">Might</th>
                                  <th className="py-1.5 text-right">Might Δ</th>
                                  <th className="py-1.5 text-right">Kills</th>
                                  <th className="py-1.5 text-right">Kills Δ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#ece3d5]">
                                {a.memberBreakdown.map((m) => (
                                  <tr key={m.playerId}>
                                    <td className="py-1.5 font-medium">{m.playerName}</td>
                                    <td className="py-1.5 capitalize text-[#7a6e63]">{m.status}</td>
                                    <td className="py-1.5 text-right">
                                      {formatCompact(m.endMight, exactNumbers)}
                                    </td>
                                    <td
                                      className={`py-1.5 text-right ${
                                        m.mightDelta < 0
                                          ? "text-red-700"
                                          : m.mightDelta > 0
                                          ? "text-emerald-700"
                                          : "text-[#7a6e63]"
                                      }`}
                                    >
                                      {m.mightDelta >= 0 ? "+" : ""}
                                      {formatCompact(m.mightDelta, exactNumbers)}
                                    </td>
                                    <td className="py-1.5 text-right">
                                      {formatCompact(m.endKills, exactNumbers)}
                                    </td>
                                    <td className="py-1.5 text-right font-semibold text-emerald-800">
                                      +{formatCompact(m.killsDelta, exactNumbers)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {alliances.length > 0 && (
              <section id="biggest-changes" className="mt-10 pt-6 border-t border-[#d6cbb8]">
                <h2 className="text-xl font-bold mb-3">Biggest changes in this event</h2>

                <div className="flex flex-wrap gap-2 font-sans text-xs mb-4">
                  {(
                    [
                      { id: "might-up", label: "MIGHT ▲ Up" },
                      { id: "might-down", label: "MIGHT ▼ Down" },
                      { id: "kills-up", label: "KILLS ▲ Up" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setChangeTab(t.id)}
                      className={`px-3 py-1.5 rounded border font-semibold ${
                        changeTab === t.id
                          ? "bg-[#3b1c26] text-white border-[#3b1c26]"
                          : "bg-[#faf6ee] border-[#b8aa96] hover:bg-[#ebe3d5]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-[#faf6ee] border border-[#d6cbb8] rounded p-4">
                    <h3 className="font-bold text-base mb-2 border-b border-[#e0d6c5] pb-1.5">
                      Alliances
                    </h3>
                    <ol className="space-y-2 font-sans text-xs">
                      {biggestChanges.topAlliances.map((a, i) => {
                        const val =
                          changeTab === "kills-up" ? a.organicKillsDelta : a.organicMightDelta;
                        return (
                          <li key={a.allianceId} className="flex items-center justify-between">
                            <span>
                              <strong className="text-[#7a6e63] mr-2">{i + 1}.</strong>
                              <span className="font-semibold">
                                [{a.tag}] {a.name}
                              </span>
                            </span>
                            <span
                              className={`font-bold ${
                                val < 0 ? "text-red-700" : "text-emerald-700"
                              }`}
                            >
                              {val >= 0 ? "▲ +" : "▼ "}
                              {formatCompact(val, exactNumbers)}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  <div className="bg-[#faf6ee] border border-[#d6cbb8] rounded p-4">
                    <h3 className="font-bold text-base mb-2 border-b border-[#e0d6c5] pb-1.5">
                      Members
                    </h3>
                    <ol className="space-y-2 font-sans text-xs">
                      {biggestChanges.topMembers.map((m, i) => {
                        const val = changeTab === "kills-up" ? m.killsDelta : m.mightDelta;
                        return (
                          <li key={m.playerId} className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className="text-[#7a6e63] mr-2">{i + 1}.</strong>
                              <span className="font-semibold">{m.playerName}</span>{" "}
                              <span className="text-[#7a6e63]">[{m.allianceTag}]</span>
                            </span>
                            <span
                              className={`font-bold whitespace-nowrap ${
                                val < 0 ? "text-red-700" : "text-emerald-700"
                              }`}
                            >
                              {val >= 0 ? "▲ +" : "▼ "}
                              {formatCompact(val, exactNumbers)}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                </div>
              </section>
            )}

            {timelineSnapshots.length > 0 && (
              <section id="kills-by-time" className="mt-10 pt-6 border-t border-[#d6cbb8]">
                <h2 className="text-xl font-bold">Server kills by time</h2>
                <p className="text-xs font-sans text-[#6e6257] mt-1 mb-3">
                  Pick two readings of this event to see the kills gained between them.
                </p>

                <div className="flex flex-wrap gap-2 font-sans text-xs mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFromSnapIdx(0);
                      setToSnapIdx(timelineSnapshots.length - 1);
                      setTimePage(1);
                    }}
                    className="px-2.5 py-1 bg-[#faf6ee] border border-[#b8aa96] rounded hover:bg-[#ebe3d5]"
                  >
                    Whole Event (Start → End)
                  </button>
                  {timelineSnapshots.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFromSnapIdx(timelineSnapshots.length - 2);
                        setToSnapIdx(timelineSnapshots.length - 1);
                        setTimePage(1);
                      }}
                      className="px-2.5 py-1 bg-[#faf6ee] border border-[#b8aa96] rounded hover:bg-[#ebe3d5]"
                    >
                      Latest Interval
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 font-sans text-xs mb-4">
                  <label className="flex items-center gap-1.5">
                    <span className="font-bold text-[#6e6257]">FROM</span>
                    <select
                      value={fromSnapIdx}
                      onChange={(e) => {
                        setFromSnapIdx(Number(e.target.value));
                        setTimePage(1);
                      }}
                      className="border border-[#b8aa96] bg-[#faf6ee] rounded px-2.5 py-1.5"
                    >
                      {timelineSnapshots.map((s, idx) => (
                        <option key={s.id} value={idx}>
                          {formatServerTime(s.capturedAt)} · {s.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-1.5">
                    <span className="font-bold text-[#6e6257]">TO</span>
                    <select
                      value={toSnapIdx}
                      onChange={(e) => {
                        setToSnapIdx(Number(e.target.value));
                        setTimePage(1);
                      }}
                      className="border border-[#b8aa96] bg-[#faf6ee] rounded px-2.5 py-1.5"
                    >
                      {timelineSnapshots.map((s, idx) => (
                        <option key={s.id} value={idx}>
                          {formatServerTime(s.capturedAt)} · {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-4 font-sans">
                  <div className="p-3 bg-[#faf6ee] border border-[#d6cbb8] rounded">
                    <div className="text-[10px] font-bold uppercase text-[#7a6e63]">
                      Kills Gained
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-emerald-800 mt-0.5">
                      {formatCompact(killsByTimeData.totalKills, exactNumbers)}
                    </div>
                  </div>
                  <div className="p-3 bg-[#faf6ee] border border-[#d6cbb8] rounded">
                    <div className="text-[10px] font-bold uppercase text-[#7a6e63]">
                      Members Counted
                    </div>
                    <div className="text-lg sm:text-xl font-bold mt-0.5">
                      {killsByTimeData.membersCounted.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 bg-[#faf6ee] border border-[#d6cbb8] rounded">
                    <div className="text-[10px] font-bold uppercase text-[#7a6e63]">
                      Alliances Counted
                    </div>
                    <div className="text-lg sm:text-xl font-bold mt-0.5">
                      {killsByTimeData.alliancesCounted}
                    </div>
                  </div>
                </div>

                <div className="bg-[#faf6ee] border border-[#d6cbb8] rounded p-4 font-sans text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <input
                      type="text"
                      placeholder="Search members or alliance tag..."
                      value={timeMemberSearch}
                      onChange={(e) => {
                        setTimeMemberSearch(e.target.value);
                        setTimePage(1);
                      }}
                      className="border border-[#b8aa96] rounded px-3 py-1.5 bg-white w-full sm:w-72"
                    />
                    <span className="text-[#7a6e63]">
                      Showing {pagedTimeRows.length} of {filteredTimeRows.length} players
                    </span>
                  </div>

                  <div className="divide-y divide-[#ece3d5]">
                    {pagedTimeRows.map((row, idx) => {
                      const rank = (timePage - 1) * pageSize + idx + 1;
                      return (
                        <div
                          key={row.playerId}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div className="truncate">
                            <span className="text-[#7a6e63] font-bold mr-2.5">{rank}</span>
                            <span className="font-semibold text-[#2c2520]">
                              {row.playerName}
                            </span>{" "}
                            <span className="text-[#6e6257]">[{row.allianceTag}]</span>
                          </div>
                          <div className="whitespace-nowrap text-right">
                            <span className="font-bold text-emerald-800 mr-2">
                              +{formatCompact(row.killsGained, exactNumbers)}
                            </span>
                            <span className="text-[#7a6e63]">
                              Might − {formatCompact(row.mightEnd, exactNumbers)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {totalTimePages > 1 && (
                    <div className="mt-3 pt-3 border-t border-[#e0d6c5] flex items-center justify-between">
                      <button
                        type="button"
                        disabled={timePage <= 1}
                        onClick={() => setTimePage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 border border-[#b8aa96] rounded disabled:opacity-40"
                      >
                        ‹ Previous
                      </button>
                      <span>
                        Page {timePage} of {totalTimePages}
                      </span>
                      <button
                        type="button"
                        disabled={timePage >= totalTimePages}
                        onClick={() => setTimePage((p) => Math.min(totalTimePages, p + 1))}
                        className="px-2.5 py-1 border border-[#b8aa96] rounded disabled:opacity-40"
                      >
                        Next ›
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            <section id="server-pulse" className="mt-10 pt-6 border-t border-[#d6cbb8]">
              <h2 className="text-xl font-bold">Server pulse</h2>
              <p className="text-xs font-sans text-[#6e6257] mt-1 mb-4">
                Kills gained across Server 335 in each captured snapshot interval.
              </p>

              {serverPulseIntervals.length === 0 ? (
                <div className="p-4 bg-[#faf6ee] border border-[#d6cbb8] rounded font-sans text-xs text-[#6e6257]">
                  Capture at least 2 readings (e.g. START and MID-EVENT / END) to display interval kill activity bars here.
                </div>
              ) : (
                <div className="bg-[#faf6ee] border border-[#d6cbb8] rounded p-4 space-y-2.5 font-sans text-xs">
                  {serverPulseIntervals.map((iv, i) => {
                    const widthPct = Math.max(
                      3,
                      Math.round((iv.killsGained / maxPulseKills) * 100)
                    );
                    return (
                      <div key={i}>
                        <div className="flex justify-between mb-1">
                          <span className="font-medium">{iv.label}</span>
                          <span className="font-bold text-emerald-800">
                            +{formatCompact(iv.killsGained, exactNumbers)} kills ({iv.alliancesRead} alliances)
                          </span>
                        </div>
                        <div className="w-full h-3 bg-[#ebe3d5] rounded overflow-hidden">
                          <div className="h-full bg-[#5a2338]" style={{ width: `${widthPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "events" && (
          <div className="bg-[#faf6ee] border border-[#d6cbb8] rounded shadow-sm overflow-hidden font-sans text-sm">
            <div className="px-4 py-3 bg-[#efe8da] border-b border-[#d6cbb8] font-bold">
              Recorded Server 335 Events ({eventSummaries.length})
            </div>
            <div className="divide-y divide-[#d6cbb8]">
              {eventSummaries.map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f5efe2]"
                >
                  <div>
                    <div className="font-bold text-base font-serif">{ev.name}</div>
                    <div className="text-xs text-[#6e6257] mt-0.5">
                      START: {formatServerTime(ev.startAt)} · END: {formatServerTime(ev.endAt)} ·{" "}
                      {ev.snapshotCount} reading{ev.snapshotCount === 1 ? "" : "s"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const suffix = officerMode ? "&officer=1" : "";
                      window.location.href = `/?event=${ev.id}${suffix}`;
                    }}
                    className="px-3 py-1.5 text-xs bg-[#3b1c26] text-white rounded font-semibold hover:bg-[#522735]"
                  >
                    Open Ledger →
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "alliances" && (
          <div className="space-y-3 font-sans">
            <div className="text-xs text-[#6e6257]">
              Showing all {alliances.length} tracked alliances on Server 335
            </div>
            <div className="divide-y divide-[#d6cbb8] border border-[#d6cbb8] bg-[#faf6ee] rounded shadow-sm">
              {alliances.map((a, idx) => {
                const kvk = kvkByAlliance[a.allianceId];
                const isOpen = directoryExpandedAlliance === a.allianceId;

                return (
                  <div key={a.allianceId} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-serif font-bold text-lg">
                          <span className="text-[#7a6e63] font-sans text-xs mr-2">
                            #{idx + 1}
                          </span>
                          [{a.tag}] {a.name}
                        </div>
                        <div className="text-xs text-[#6e6257] mt-0.5">
                          Might: <strong>{formatCompact(a.endMight, exactNumbers)}</strong> · Kills:{" "}
                          <strong>{formatCompact(a.endKills, exactNumbers)}</strong> · Members:{" "}
                          <strong>{a.endMembersCount}</strong>
                          {kvk && kvk.kvkPoints > 0 && (
                            <>
                              {" "}
                              · KvK Score:{" "}
                              <strong className="text-[#5a2338]">
                                {formatCompact(kvk.kvkPoints, exactNumbers)}
                              </strong>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setDirectoryExpandedAlliance(isOpen ? null : a.allianceId)
                        }
                        className="px-3 py-1.5 text-xs border border-[#b8aa96] bg-white rounded hover:bg-[#ebe3d5]"
                      >
                        {isOpen ? "Hide Roster ▲" : `View Full Roster (${a.endMembersCount}) ▾`}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="mt-3 pt-3 border-t border-[#e0d6c5] max-h-96 overflow-y-auto text-xs">
                        <table className="w-full text-left">
                          <thead>
                            <tr className="text-[#7a6e63] border-b border-[#e0d6c5]">
                              <th className="py-1.5">#</th>
                              <th className="py-1.5">Player</th>
                              <th className="py-1.5 text-right">Might</th>
                              <th className="py-1.5 text-right">Kills</th>
                              <th className="py-1.5 text-right">Event Kills Δ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#ece3d5]">
                            {[...a.memberBreakdown]
                              .filter((m) => m.status !== "left")
                              .sort((x, y) => y.endMight - x.endMight)
                              .map((m, mIdx) => (
                                <tr key={m.playerId}>
                                  <td className="py-1.5 text-[#7a6e63]">{mIdx + 1}</td>
                                  <td className="py-1.5 font-semibold">{m.playerName}</td>
                                  <td className="py-1.5 text-right">
                                    {formatCompact(m.endMight, exactNumbers)}
                                  </td>
                                  <td className="py-1.5 text-right">
                                    {formatCompact(m.endKills, exactNumbers)}
                                  </td>
                                  <td className="py-1.5 text-right font-semibold text-emerald-800">
                                    +{formatCompact(m.killsDelta, exactNumbers)}
                                  </td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === "players" && (
          <div className="space-y-4 font-sans text-xs">
            <div className="p-4 bg-[#faf6ee] border border-[#d6cbb8] rounded flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                placeholder="Search player name or alliance tag..."
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                className="border border-[#b8aa96] rounded px-3 py-1.5 bg-white w-full sm:w-64"
              />

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={playerAllianceFilter}
                  onChange={(e) => setPlayerAllianceFilter(e.target.value)}
                  className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="ALL">All Alliances ({alliances.length})</option>
                  {alliances.map((a) => (
                    <option key={a.allianceId} value={a.tag}>
                      [{a.tag}] {a.name}
                    </option>
                  ))}
                </select>

                <select
                  value={playerSort}
                  onChange={(e) =>
                    setPlayerSort(e.target.value as "might" | "kills" | "killsDelta")
                  }
                  className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
                >
                  <option value="might">Sort by Might</option>
                  <option value="kills">Sort by Total Kills</option>
                  <option value="killsDelta">Sort by Event Kills Δ</option>
                </select>
              </div>
            </div>

            <div className="text-[#6e6257]">
              Showing {directoryPlayers.length.toLocaleString()} Server 335 players
            </div>

            <div className="bg-[#faf6ee] border border-[#d6cbb8] rounded shadow-sm overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-[#efe8da] border-b border-[#d6cbb8] text-[11px] uppercase text-[#6e6257]">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-3">Alliance</th>
                    <th className="py-2.5 px-3 text-right">Might</th>
                    <th className="py-2.5 px-3 text-right">Kills</th>
                    <th className="py-2.5 px-3 text-right">Event Kills Δ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ece3d5]">
                  {directoryPlayers.slice(0, 250).map((p, idx) => (
                    <tr key={p.playerId} className="hover:bg-[#f5efe2]">
                      <td className="py-2 px-3 text-[#7a6e63]">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold">{p.playerName}</td>
                      <td className="py-2 px-3 text-[#5a2338] font-medium">
                        [{p.allianceTag}]
                      </td>
                      <td className="py-2 px-3 text-right">
                        {formatCompact(p.endMight, exactNumbers)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {formatCompact(p.endKills, exactNumbers)}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-emerald-800">
                        +{formatCompact(p.killsDelta, exactNumbers)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {directoryPlayers.length > 250 && (
                <div className="p-3 text-center text-[#6e6257] border-t border-[#d6cbb8]">
                  Showing top 250 matches — use search or alliance filter above to narrow down further.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "fight-clock" && (
          <div className="space-y-4 font-sans text-sm">
            <div className="p-4 bg-[#faf6ee] border border-[#d6cbb8] rounded">
              <h2 className="font-serif font-bold text-xl mb-1">Server 335 Fight Clock</h2>
              <p className="text-xs text-[#6e6257]">
                Compare snapshot windows and fight activity across all recorded Server 335 events.
              </p>
            </div>

            <div className="divide-y divide-[#d6cbb8] border border-[#d6cbb8] bg-[#faf6ee] rounded">
              {eventSummaries.map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-serif font-bold text-base">{ev.name}</div>
                    <div className="text-xs text-[#6e6257] mt-0.5">
                      Window: {formatServerTime(ev.startAt)} → {formatServerTime(ev.endAt)} UTC (
                      {ev.snapshotCount} readings)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const suffix = officerMode ? "&officer=1" : "";
                      window.location.href = `/?event=${ev.id}${suffix}`;
                    }}
                    className="px-3 py-1.5 text-xs border border-[#b8aa96] bg-white rounded hover:bg-[#ebe3d5]"
                  >
                    View Pulse &amp; Timeline →
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-[#d6cbb8] text-xs font-sans text-[#6e6257] flex flex-wrap justify-between items-center gap-3">
        <div>
          Server 335 · Event Ledger · Fan-made community tracker for Last Asylum: Plague.
        </div>
        <button
          type="button"
          onClick={() => {
            setOfficerMode((prev) => !prev);
            setShowUpload((prev) => !prev);
          }}
          className="opacity-25 hover:opacity-80 transition-opacity"
          title="Officer controls"
        >
          •
        </button>
      </footer>
    </div>
  );
}

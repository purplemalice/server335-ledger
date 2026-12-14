"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { AllianceDelta, MemberReading } from "@/lib/ledger";
import { PlayerMightGraph30d, type MightSnapshotPoint } from "@/components/PlayerMightGraph30d";
import {
  CuteLighthouse,
  PlagueDoctorMask,
  PlagueDoctorDuo,
} from "@/components/CuteIcons";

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

type ScalarOrRankObj =
  | string
  | number
  | boolean
  | null
  | undefined
  | {
      rank?: string | number | null;
      score?: string | number | null;
      value?: string | number | null;
      name?: string | null;
      label?: string | null;
    };

function toText(val: ScalarOrRankObj): string | null {
  if (val == null || val === false) return null;
  if (typeof val === "string" || typeof val === "number") {
    const str = String(val).trim();
    return str.length > 0 ? str : null;
  }
  if (typeof val === "boolean") return val ? "Yes" : null;
  if (typeof val === "object") {
    const rec = val as Record<string, unknown>;
    const rankPart =
      rec.rank != null && String(rec.rank).trim() !== "" ? `#${String(rec.rank).trim()}` : "";
    const scorePart =
      rec.score != null &&
      typeof rec.score !== "object" &&
      String(rec.score).trim() !== ""
        ? formatCompact(Number(rec.score))
        : "";
    if (rankPart && scorePart) return `${rankPart} (${scorePart})`;
    if (rankPart) return rankPart;
    if (scorePart) return scorePart;
    for (const k of ["label", "name", "value", "title", "text"]) {
      const inner = rec[k];
      if (inner != null && typeof inner !== "object" && String(inner).trim() !== "") {
        return String(inner).trim();
      }
    }
    return null;
  }
  return null;
}

function toNumberOrNull(val: unknown): number | null {
  if (val == null || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "object") {
    const rec = val as Record<string, unknown>;
    for (const k of ["value", "score", "power", "count", "level", "lv", "rank"]) {
      if (typeof rec[k] === "number" && Number.isFinite(rec[k] as number)) {
        return rec[k] as number;
      }
    }
    return null;
  }
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

interface LivePlayerDetail {
  id: string;
  avatar?: string | null;
  name: string;
  server: number;
  power: number;
  kills: number;
  damage?: number | null;
  castle?: number | null;
  level?: number | null;
  skin?: ScalarOrRankObj;
  vip?: number | null;
  gender?: ScalarOrRankObj;
  language?: ScalarOrRankObj;
  likes?: number | null;
  status?: ScalarOrRankObj;
  ranks?: {
    power?: ScalarOrRankObj;
    kills?: ScalarOrRankObj;
    heroPower?: ScalarOrRankObj;
  } | null;
  topHero?: any;
  squadsRefreshed?: ScalarOrRankObj;
  city?: { server?: number; x?: number; y?: number } | null;
  alliance?: {
    tag?: string;
    name?: string;
    rank?: number;
    activity?: number;
    memberCount?: number;
  } | null;
  squads?: Array<{
    team: number;
    label?: string;
    power: number;
    raven?: number;
    troopCount?: number | null;
    troopCapacity?: number | null;
    troopTier?: ScalarOrRankObj;
    lastFound?: ScalarOrRankObj;
    heroes?: Array<{
      id: number;
      level: number;
      star: number;
      quality?: number;
      awaken?: number;
      exclusiveStar?: number;
    }>;
    troops?: Array<{ count?: number; amount?: number; tier?: string | number }>;
  }>;
  arenaLineup?: {
    power: number;
    lastRefreshed?: ScalarOrRankObj;
    teams: Array<{
      team: number;
      label?: string;
      power: number;
      heroPower?: number | null;
      troops?: number | null;
      heroes?: any[];
    }>;
  } | null;
  raven?: {
    power: number;
    stars?: number | null;
    level?: ScalarOrRankObj;
    skinUrl?: string | null;
    skillIcon?: string | null;
    skillName?: ScalarOrRankObj;
    skillLevel?: ScalarOrRankObj;
    skillSummary?: ScalarOrRankObj;
    skillTiers?: Array<string | { label?: string; description?: string }>;
    gears?: Array<
      | string
      | {
          name?: string;
          level?: ScalarOrRankObj;
          icon?: string | null;
          frame?: string | null;
        }
    >;
  } | null;
  growth?: {
    snapshots?: Array<{
      recorded_at?: string;
      capturedAt?: string;
      power?: number;
      might?: number;
      kills?: number;
      sanctuary_level?: number | null;
    }>;
  } | null;
}

type ActiveTab = "ledger" | "events" | "alliances" | "players" | "fight-clock";
type ChangeTab = "might-up" | "might-down" | "kills-up";

function formatCompact(num: number, exact = false): string {
  if (!Number.isFinite(num)) return "—";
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

function formatYourTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function CastleBadge({
  castleLevel,
  size = "sm",
}: {
  castleLevel?: number | null;
  size?: "sm" | "lg";
}) {
  const lv = castleLevel ?? null;
  const dim = size === "lg" ? "w-14 h-14 text-lg" : "w-7 h-7 text-[11px]";

  // Tiered colored castle badges matching laptracker-inky.vercel.app
  let frameStyle = "border-[#f472b6] bg-gradient-to-br from-[#701a45] to-[#2e091c] text-[#fbcfe8]";
  if (lv && lv >= 30) {
    frameStyle = "border-[#fbbf24] bg-gradient-to-br from-[#b45309] via-[#78350f] to-[#291002] text-[#fef08a]";
  } else if (lv && lv === 29) {
    frameStyle = "border-[#c084fc] bg-gradient-to-br from-[#6b21a8] to-[#24073d] text-[#f3e8ff]";
  } else if (lv && lv === 28) {
    frameStyle = "border-[#38bdf8] bg-gradient-to-br from-[#0369a1] to-[#082032] text-[#e0f2fe]";
  } else if (lv && lv >= 25) {
    frameStyle = "border-[#34d399] bg-gradient-to-br from-[#047857] to-[#042419] text-[#d1fae5]";
  } else if (lv && lv > 0) {
    frameStyle = "border-[#fb7185] bg-gradient-to-br from-[#9f1239] to-[#2b0611] text-[#ffe4e6]";
  }

  return (
    <div
      className={`${dim} rounded-md border-2 ${frameStyle} flex flex-col items-center justify-center shrink-0 shadow-sm font-black leading-none`}
      title={lv ? `Castle Lv.${lv}` : "Castle Level"}
    >
      {lv ? (
        <>
          <span className="text-[7px] uppercase tracking-tighter opacity-80">LV</span>
          <span>{lv}</span>
        </>
      ) : (
        <span className="text-[12px]" aria-hidden="true">🏰</span>
      )}
    </div>
  );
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
  const [activeTab, setActiveTab] = useState<ActiveTab>("alliances");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [livePlayerDetail, setLivePlayerDetail] = useState<LivePlayerDetail | null>(null);
  const [loadingPlayerDetail, setLoadingPlayerDetail] = useState(false);
  const [growthWindow, setGrowthWindow] = useState<"1d" | "7d" | "30d">("7d");

  const [exactNumbers, setExactNumbers] = useState(false);
  const [heroUploadId, setHeroUploadId] = useState("");
  const [heroUploadFile, setHeroUploadFile] = useState<File | null>(null);
  const [heroUploading, setHeroUploading] = useState(false);
  const [heroUploadMsg, setHeroUploadMsg] = useState<string | null>(null);
  const [heroImgBust, setHeroImgBust] = useState<number>(0);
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
  const [backfillingCastles, setBackfillingCastles] = useState(false);

  async function handleBackfillCastles() {
    if (!adminPassword.trim()) {
      setUploadStatus("Error: Enter your Admin Password first.");
      return;
    }
    setBackfillingCastles(true);
    let totalUpdated = 0;
    try {
      while (true) {
        setUploadStatus(`Fetching player castle levels from LastAsylum.gg (${totalUpdated} updated so far)...`);
        const res = await fetch("/api/backfill-castles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adminPassword }),
        });
        const data = await res.json();
        if (!res.ok) {
          setUploadStatus(`Error: ${data.error || "Castle backfill failed"}`);
          break;
        }
        totalUpdated += data.updatedCount || 0;
        if (!data.remaining || data.remaining <= 0 || data.updatedCount === 0) {
          setUploadStatus(`Done! Updated castle levels for ${totalUpdated} players. Refreshing...`);
          setTimeout(() => window.location.reload(), 1000);
          break;
        }
      }
    } catch (err) {
      setUploadStatus(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setBackfillingCastles(false);
    }
  }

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
    const pParam = params.get("player");
    if (pParam) {
      setSelectedPlayerId(pParam);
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

  // Fetch live LastAsylum player details (Castle, VIP, Damage, Coordinates, Squads, Arena, Raven, Growth) whenever a player is opened
  useEffect(() => {
    if (!selectedPlayerId) {
      setLivePlayerDetail(null);
      return;
    }

    let cancelled = false;
    setLoadingPlayerDetail(true);
    setLivePlayerDetail(null);

    fetch(`/api/player-detail?id=${encodeURIComponent(selectedPlayerId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.id) {
          setLivePlayerDetail(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPlayerDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPlayerId]);

  const [mightHistory30d, setMightHistory30d] = useState<MightSnapshotPoint[]>([]);

  useEffect(() => {
    if (!selectedPlayerId) {
      setMightHistory30d([]);
      return;
    }

    let cancelled = false;
    fetch(`/api/player-might-history?id=${encodeURIComponent(selectedPlayerId)}`)
      .then((res) => (res.ok ? res.json() : { points: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data.points)) {
          setMightHistory30d(data.points);
        }
      })
      .catch(() => {
        if (!cancelled) setMightHistory30d([]);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPlayerId]);

  function openPlayerPage(playerId: string) {
    setSelectedPlayerId(playerId);
    const url = new URL(window.location.href);
    url.searchParams.set("player", playerId);
    window.history.pushState({}, "", url.toString());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closePlayerPage() {
    setSelectedPlayerId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("player");
    window.history.pushState({}, "", url.toString());
  }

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
    setUploadStatus("Pulling all Server 335 alliances, rosters, castle levels, and KvK results from LastAsylum.gg...");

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

  const alliancesByMight = useMemo(() => {
    return [...alliances].sort((a, b) => b.endMight - a.endMight);
  }, [alliances]);

  const allMembersFlat = useMemo(() => {
    const list: Array<{
      playerId: string;
      playerName: string;
      castleLevel?: number | null;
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
          castleLevel: m.castleLevel ?? null,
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

  const selectedPlayerProfile = useMemo(() => {
    if (!selectedPlayerId) return null;
    const member = allMembersFlat.find((m) => m.playerId === selectedPlayerId);
    if (!member) return null;

    const activeSortedByMight = allMembersFlat
      .filter((m) => m.status !== "left")
      .sort((a, b) => b.endMight - a.endMight);
    const serverMightRank =
      activeSortedByMight.findIndex((m) => m.playerId === selectedPlayerId) + 1;

    const activeSortedByKills = allMembersFlat
      .filter((m) => m.status !== "left")
      .sort((a, b) => b.endKills - a.endKills);
    const serverKillsRank =
      activeSortedByKills.findIndex((m) => m.playerId === selectedPlayerId) + 1;

    const allianceMembersSorted = activeSortedByMight.filter(
      (m) => m.allianceTag === member.allianceTag
    );
    const allianceRank =
      allianceMembersSorted.findIndex((m) => m.playerId === selectedPlayerId) + 1;

    const history = timelineSnapshots.map((snap, idx) => {
      const r = snap.readings.find((item) => item.playerId === selectedPlayerId);
      const prevSnap = idx > 0 ? timelineSnapshots[idx - 1] : null;
      const prevR = prevSnap?.readings.find((item) => item.playerId === selectedPlayerId);
      return {
        snapId: snap.id,
        label: snap.label,
        capturedAt: snap.capturedAt,
        might: r?.might ?? null,
        kills: r?.kills ?? null,
        mightStepDelta: r && prevR ? r.might - prevR.might : 0,
        killsStepDelta: r && prevR ? r.kills - prevR.kills : 0,
      };
    });

    return {
      ...member,
      serverMightRank,
      serverKillsRank,
      allianceRank,
      allianceTotalMembers: allianceMembersSorted.length,
      history,
    };
  }, [selectedPlayerId, allMembersFlat, timelineSnapshots]);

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
      castleLevel?: number | null;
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
        castleLevel: r.castleLevel ?? prev?.castleLevel ?? null,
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

  const rankPowerText = toText(livePlayerDetail?.ranks?.power);
  const rankKillsText = toText(livePlayerDetail?.ranks?.kills);
  const rankHeroText = toText(livePlayerDetail?.ranks?.heroPower);
  const skinText = toText(livePlayerDetail?.skin);
  const genderText = toText(livePlayerDetail?.gender);
  const languageText = toText(livePlayerDetail?.language);
  const statusText = toText(livePlayerDetail?.status);
  const squadsRefreshedText = toText(livePlayerDetail?.squadsRefreshed);

  return (
    <div className="min-h-screen bg-[#220d1c] text-white font-serif flex flex-col">
      {/* Top Deep Plum Header with Cute Lighthouse Emblem */}
      <header className="bg-[#160612] text-white px-4 sm:px-6 py-2.5 flex flex-wrap justify-between items-center gap-3">
        <div
          onDoubleClick={() => {
            setOfficerMode((prev) => !prev);
            setShowUpload((prev) => !prev);
          }}
          onClick={() => {
            if (selectedPlayerId) closePlayerPage();
          }}
          className="flex items-center gap-2.5 font-bold tracking-wide text-base sm:text-lg select-none cursor-pointer"
        >
          <CuteLighthouse className="w-9 h-9 shrink-0" />
          <div>
            <div className="leading-none">Nevermore&apos;s 335 Watch</div>
            <div className="text-[11px] font-sans font-normal text-[#e4c7dc]">
              Event Ledger
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-sans text-xs">
          <button
            type="button"
            onClick={() => {
              closePlayerPage();
              setActiveTab("players");
            }}
            className="px-3 py-1.5 rounded-lg bg-[#33142b] hover:bg-[#471d3c] text-white border border-[#6b305b] flex items-center gap-1.5 transition"
          >
            <span>🔍 Players</span>
          </button>
          <Link
            href="/desk"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] transition shrink-0"
          >
            <span>Officers&apos; Desk</span>
            <span aria-hidden="true">→</span>
          </Link>
          {events.length > 0 && (
            <select
              value={selectedEventId ?? ""}
              onChange={(e) => {
                const suffix = officerMode ? "&officer=1" : "";
                window.location.href = `/?event=${e.target.value}${suffix}`;
              }}
              className="px-3 py-1.5 rounded-lg bg-[#33142b] text-white border border-[#6b305b] font-medium"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id} className="bg-[#220d1c] text-white">
                  {ev.name}
                </option>
              ))}
            </select>
          )}

          {officerMode && (
            <button
              type="button"
              onClick={() => setShowUpload(!showUpload)}
              className="px-3 py-1.5 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4] transition"
            >
              {showUpload ? "Close Sync" : "+ Sync Data"}
            </button>
          )}
        </div>
      </header>

      {/* Scalloped Decorative Trim */}
      <div
        className="h-3 w-full bg-[#160612]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 10px 11px, #220d1c 8.5px, transparent 9px)",
          backgroundSize: "20px 11px",
        }}
      />

      {/* Sub-Navigation Bar */}
      <nav className="border-b border-[#5c274e] bg-[#220d1c] px-4 sm:px-6">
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
              onClick={() => {
                closePlayerPage();
                setActiveTab(tab.id);
              }}
              className={`py-3 border-b-2 whitespace-nowrap transition-colors ${
                !selectedPlayerId && activeTab === tab.id
                  ? "border-[#f472b6] font-bold text-white"
                  : "border-transparent text-[#e4c7dc] hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Hidden Officer Sync / Upload Drawer */}
      {officerMode && showUpload && (
        <section className="max-w-5xl w-full mx-auto mt-5 px-4 sm:px-6">
          <div className="p-5 bg-[#33142b] border border-[#6b305b] rounded-xl shadow-lg font-sans text-sm space-y-5 text-white">
            <div>
              <h2 className="font-bold text-base mb-1 text-[#f9a8d4]">
                1. One-Click Sync from LastAsylum.gg (All Server 335 + KvK)
              </h2>
              <p className="text-xs text-[#e4c7dc] mb-3">
                Pulls all Server 335 alliances, full member rosters (Might, Kills &amp; Castle Levels), and KvK alliance &amp; battle rankings.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-3">
                <input
                  type="password"
                  placeholder="Admin Password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="border border-[#6b305b] rounded-lg px-3 py-1.5 bg-[#220d1c] text-white placeholder-[#b789ab]"
                />
                <input
                  type="text"
                  placeholder="Event Name (e.g. KvK 12/06)"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  className="border border-[#6b305b] rounded-lg px-3 py-1.5 bg-[#220d1c] text-white placeholder-[#b789ab]"
                />
                <select
                  value={snapshotType}
                  onChange={(e) => setSnapshotType(e.target.value)}
                  className="border border-[#6b305b] rounded-lg px-3 py-1.5 bg-[#220d1c] text-white"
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
                  className="border border-[#6b305b] rounded-lg px-3 py-1.5 bg-[#220d1c] text-white placeholder-[#b789ab] text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleLastAsylumSync}
                  disabled={syncingApi || submitting || backfillingCastles}
                  className="px-4 py-2 bg-[#10b981] text-[#062419] rounded-lg font-bold hover:bg-[#34d399] disabled:opacity-50 transition"
                >
                  {syncingApi
                    ? "Syncing Server 335 & KvK..."
                    : `Sync All Server 335 + KvK (${snapshotType.toUpperCase()})`}
                </button>
                <button
                  type="button"
                  onClick={handleBackfillCastles}
                  disabled={syncingApi || submitting || backfillingCastles}
                  className="px-4 py-2 bg-[#fbbf24] text-[#291002] rounded-lg font-bold hover:bg-[#fcd34d] disabled:opacity-50 transition"
                >
                  {backfillingCastles
                    ? "Fetching Castle Numbers..."
                    : "🏰 Populate Numbered Castle Pics"}
                </button>
              </div>
              {/* Officer Hero Portrait Uploader (Supabase Storage) */}
              <div className="mt-3 pt-3 border-t border-[#5c274e] flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[#f9a8d4] uppercase tracking-wider text-[10px]">
                  Hero Portrait Uploader:
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Hero ID (e.g. 30006)"
                  value={heroUploadId}
                  onChange={(e) => setHeroUploadId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a0815] border border-[#6b305b] text-white placeholder-[#b889aa] w-36"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setHeroUploadFile(e.target.files?.[0] || null)}
                  className="text-[11px] text-[#e4c7dc] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-[#5c274e] file:text-white file:font-semibold hover:file:bg-[#743263]"
                />
                <button
                  type="button"
                  disabled={heroUploading || !heroUploadId || !heroUploadFile}
                  onClick={async () => {
                    if (!heroUploadId || !heroUploadFile) return;
                    setHeroUploading(true);
                    setHeroUploadMsg(null);
                    try {
                      const fd = new FormData();
                      fd.append("heroId", heroUploadId);
                      fd.append("file", heroUploadFile);
                      const res = await fetch("/api/upload-hero", {
                        method: "POST",
                        body: fd,
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error || "Upload failed");
                      setHeroUploadMsg(`Saved portrait for #${json.heroId}`);
                      setHeroImgBust(Date.now());
                      setHeroUploadId("");
                      setHeroUploadFile(null);
                    } catch (err: any) {
                      setHeroUploadMsg(err?.message || "Upload error");
                    } finally {
                      setHeroUploading(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 disabled:opacity-40 text-white font-semibold"
                >
                  {heroUploading ? "Uploading..." : "Upload Portrait"}
                </button>
                {heroUploadMsg && (
                  <span className="text-emerald-300 text-[11px]">{heroUploadMsg}</span>
                )}
              </div>
            </div>

            {uploadStatus && (
              <div className="p-2.5 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs font-medium text-[#f9a8d4]">
                {uploadStatus}
              </div>
            )}

            <div className="border-t border-[#5c274e] pt-4">
              <h3 className="font-bold text-sm mb-1 text-[#f9a8d4]">
                2. Manual CSV Backup Upload
              </h3>
              <form onSubmit={handleUpload} className="space-y-2.5">
                <textarea
                  rows={3}
                  required
                  placeholder={`alliance_tag,alliance_name,player_id,player_name,might,kills\nNODC,No Discord,101,HamPanties,125000000,4500000`}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full border border-[#6b305b] rounded-lg p-2 font-mono text-xs bg-[#220d1c] text-white placeholder-[#b789ab]"
                />
                <button
                  type="submit"
                  disabled={submitting || syncingApi}
                  className="px-4 py-1.5 bg-[#f472b6] text-[#180713] rounded-lg font-bold hover:bg-[#f9a8d4] disabled:opacity-50 transition"
                >
                  {submitting ? "Uploading..." : "Save Manual CSV Snapshot"}
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      {/* Main Content Container */}
      <main className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex-1">
        {/* Title Banner with Plague Doctor Mask Mascots */}
        <div className="mb-6 p-5 rounded-2xl bg-[#33142b] border border-[#5c274e] shadow-md flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <PlagueDoctorMask className="w-14 h-14 shrink-0" />
            <div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
                Nevermore&apos;s 335 Watch
              </h1>
              <p className="text-xs sm:text-sm text-[#e4c7dc] font-sans mt-1">
                kept by NODC HamPanties 
              </p>
            </div>
          </div>

          <PlagueDoctorDuo className="w-28 h-14 shrink-0" />
        </div>

        {/* ==================== DEDICATED PLAYER PROFILE PAGE ==================== */}
        {selectedPlayerProfile ? (
          <div className="space-y-6 font-sans text-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={closePlayerPage}
                className="px-3.5 py-1.5 rounded-lg bg-[#33142b] border border-[#6b305b] text-xs font-semibold hover:bg-[#411a37] flex items-center gap-1.5"
              >
                <span>← Back to {activeTab === "ledger" ? "Ledger" : activeTab}</span>
              </button>

              <label className="px-3 py-1.5 border border-[#6b305b] bg-[#33142b] text-white rounded-lg flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={exactNumbers}
                  onChange={(e) => setExactNumbers(e.target.checked)}
                  className="accent-[#f472b6]"
                />
                <span>Exact numbers</span>
              </label>
            </div>

            {/* Player Hero Card with Castle Badge & Individual Live LastAsylum Data */}
            <div className="p-6 bg-[#33142b] border border-[#5c274e] rounded-2xl shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <CastleBadge
                    castleLevel={
                      livePlayerDetail?.castle ?? selectedPlayerProfile.castleLevel
                    }
                    size="lg"
                  />
                  <div>
                    <div className="text-xs uppercase tracking-wider text-[#f9a8d4] font-bold">
                      Server 335 Player Profile · ID {selectedPlayerProfile.playerId}
                    </div>
                    <h2 className="text-3xl font-serif font-bold text-white mt-0.5">
                      {toText(livePlayerDetail?.name) || selectedPlayerProfile.playerName}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#e4c7dc]">
                      <button
                        type="button"
                        onClick={() => {
                          const tag = selectedPlayerProfile.allianceTag;
                          closePlayerPage();
                          setDirectoryExpandedAlliance(tag);
                          setActiveTab("alliances");
                        }}
                        className="px-2.5 py-1 rounded-md bg-[#411a37] border border-[#6b305b] text-[#f9a8d4] font-bold hover:bg-[#522146]"
                      >
                        [{selectedPlayerProfile.allianceTag}] {selectedPlayerProfile.allianceName} →
                      </button>
                      <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e]">
                        Server Might Rank: <strong>#{selectedPlayerProfile.serverMightRank}</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e]">
                        Server Kills Rank: <strong>#{selectedPlayerProfile.serverKillsRank}</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e]">
                        Alliance Rank: <strong>#{selectedPlayerProfile.allianceRank}</strong> of{" "}
                        {selectedPlayerProfile.allianceTotalMembers}
                      </span>
                    </div>

                    {/* Live LastAsylum Extended Stats Row */}
                    {loadingPlayerDetail ? (
                      <div className="mt-3 text-xs text-[#f9a8d4] animate-pulse">
                        Loading live Castle, VIP, Damage &amp; Squad stats from LastAsylum.gg...
                      </div>
                    ) : (
                      livePlayerDetail && (
                        <>
                          <div className="mt-3 flex flex-wrap gap-2 text-xs">
                            {livePlayerDetail.castle != null && (
                              <span className="px-2.5 py-1 rounded-md bg-[#411a37] border border-[#7c376a] text-white">
                                🏰 Castle <strong>Lv.{Number(livePlayerDetail.castle)}</strong>
                              </span>
                            )}
                            {livePlayerDetail.vip != null && (
                              <span className="px-2.5 py-1 rounded-md bg-[#411a37] border border-[#7c376a] text-[#fde68a]">
                                👑 VIP <strong>{Number(livePlayerDetail.vip)}</strong>
                              </span>
                            )}
                            {typeof livePlayerDetail.damage === "number" && (
                              <span className="px-2.5 py-1 rounded-md bg-[#411a37] border border-[#7c376a] text-white">
                                💥 Damage:{" "}
                                <strong>{formatCompact(livePlayerDetail.damage, exactNumbers)}</strong>
                              </span>
                            )}
                            {typeof livePlayerDetail.likes === "number" && (
                              <span className="px-2.5 py-1 rounded-md bg-[#411a37] border border-[#7c376a] text-white">
                                ❤️ Likes: <strong>{livePlayerDetail.likes.toLocaleString()}</strong>
                              </span>
                            )}
                            {selectedPlayerProfile.allianceTag.toUpperCase() !== "NODC" &&
                              String(livePlayerDetail.alliance?.tag || "").toUpperCase() !== "NODC" &&
                              livePlayerDetail.city?.x != null &&
                              livePlayerDetail.city?.y != null && (
                                <span className="px-2.5 py-1 rounded-md bg-[#411a37] border border-[#7c376a] text-emerald-300">
                                  📍 Map:{" "}
                                  <strong>
                                    #335 · {Number(livePlayerDetail.city.x)}, {Number(livePlayerDetail.city.y)}
                                  </strong>
                                </span>
                              )}
                          </div>

                          {/* Additional Individual Intel & Rank Details */}
                          {(rankPowerText ||
                            rankKillsText ||
                            rankHeroText ||
                            skinText ||
                            genderText ||
                            languageText ||
                            statusText) && (
                            <div className="mt-2 flex flex-wrap gap-2 text-xs">
                              {rankPowerText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Power Rank: <strong className="text-white">{rankPowerText}</strong>
                                </span>
                              )}
                              {rankKillsText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Kills Rank: <strong className="text-white">{rankKillsText}</strong>
                                </span>
                              )}
                              {rankHeroText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Hero Power Rank:{" "}
                                  <strong className="text-white">{rankHeroText}</strong>
                                </span>
                              )}
                              {skinText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Skin <strong className="text-white">{skinText}</strong>
                                </span>
                              )}
                              {genderText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Gender: <strong className="text-white">{genderText}</strong>
                                </span>
                              )}
                              {languageText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Language: <strong className="text-white">{languageText}</strong>
                                </span>
                              )}
                              {statusText && (
                                <span className="px-2.5 py-1 rounded-md bg-[#220d1c] border border-[#5c274e] text-[#e4c7dc]">
                                  Status: <strong className="text-white">{statusText}</strong>
                                </span>
                              )}
                            </div>
                          )}
                        </>
                      )
                    )}
                  </div>
                </div>
                <PlagueDoctorMask className="w-12 h-12 shrink-0 hidden sm:block" />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                <div className="p-3.5 bg-[#220d1c] border border-[#5c274e] rounded-xl">
                  <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                    Current Might
                  </div>
                  <div className="text-xl font-bold text-white mt-1">
                    {formatCompact(
                      toNumberOrNull(livePlayerDetail?.power) ?? selectedPlayerProfile.endMight,
                      exactNumbers
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-[#220d1c] border border-[#5c274e] rounded-xl">
                  <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                    Event Might Δ
                  </div>
                  <div
                    className={`text-xl font-bold mt-1 ${
                      selectedPlayerProfile.mightDelta < 0
                        ? "text-rose-300"
                        : selectedPlayerProfile.mightDelta > 0
                        ? "text-emerald-300"
                        : "text-white"
                    }`}
                  >
                    {selectedPlayerProfile.mightDelta >= 0 ? "+" : ""}
                    {formatCompact(selectedPlayerProfile.mightDelta, exactNumbers)}
                  </div>
                </div>

                <div className="p-3.5 bg-[#220d1c] border border-[#5c274e] rounded-xl">
                  <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                    Total Kills
                  </div>
                  <div className="text-xl font-bold text-white mt-1">
                    {formatCompact(
                      toNumberOrNull(livePlayerDetail?.kills) ?? selectedPlayerProfile.endKills,
                      exactNumbers
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-[#220d1c] border border-[#5c274e] rounded-xl">
                  <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                    Event Kills Δ
                  </div>
                  <div className="text-xl font-bold text-emerald-300 mt-1">
                    +{formatCompact(selectedPlayerProfile.killsDelta, exactNumbers)}
                  </div>
                </div>
              </div>

              <PlayerMightGraph30d points={mightHistory30d} />

              {/* Individual 1d / 7d / 30d Growth Chart & Snapshots */}
              {Array.isArray(livePlayerDetail?.growth?.snapshots) &&
                livePlayerDetail!.growth!.snapshots!.length > 0 &&
                (() => {
                  const rawSnaps = livePlayerDetail!.growth!.snapshots!;
                  const daysMap = { "1d": 1, "7d": 7, "30d": 30 } as const;
                  const cutoffMs = Date.now() - daysMap[growthWindow] * 24 * 60 * 60 * 1000;
                  const filteredSnaps = rawSnaps.filter((s) => {
                    const rawDate = s?.recorded_at ?? s?.capturedAt;
                    if (!rawDate) return true;
                    const ms = Date.parse(String(rawDate));
                    return Number.isNaN(ms) ? true : ms >= cutoffMs;
                  });
                  const series = filteredSnaps.length > 0 ? filteredSnaps : rawSnaps;
                  const maxMight = Math.max(
                    1,
                    ...series.map((s) => toNumberOrNull(s?.power ?? s?.might) ?? 0)
                  );

                  return (
                    <div className="mt-5 pt-4 border-t border-[#5c274e] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase text-[#f9a8d4]">
                          Growth ({growthWindow})
                        </span>
                        <div className="flex gap-1.5 text-xs">
                          {(["1d", "7d", "30d"] as const).map((win) => (
                            <button
                              key={win}
                              type="button"
                              onClick={() => setGrowthWindow(win)}
                              className={`px-2.5 py-1 rounded-md font-bold ${
                                growthWindow === win
                                  ? "bg-[#f472b6] text-[#180713]"
                                  : "bg-[#220d1c] text-[#e4c7dc] border border-[#5c274e] hover:bg-[#411a37]"
                              }`}
                            >
                              {win}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-[#220d1c] border border-[#5c274e] space-y-2 text-xs">
                        {series.slice(-10).map((s, idx) => {
                          const mVal = toNumberOrNull(s?.power ?? s?.might) ?? 0;
                          const kVal = toNumberOrNull(s?.kills);
                          const sLv = toNumberOrNull(s?.sanctuary_level);
                          const pct = Math.max(4, Math.min(100, Math.round((mVal / maxMight) * 100)));
                          const stamp = toText(s?.recorded_at ?? s?.capturedAt);
                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex justify-between text-[11px] text-[#e4c7dc]">
                                <span>{stamp ? formatServerTime(stamp) : `Snapshot ${idx + 1}`}</span>
                                <span>
                                  Might{" "}
                                  <strong className="text-white">
                                    {formatCompact(mVal, exactNumbers)}
                                  </strong>
                                  {kVal != null
                                    ? ` · Kills ${formatCompact(kVal, exactNumbers)}`
                                    : ""}
                                  {sLv != null ? ` · Sanctuary ${sLv}` : ""}
                                </span>
                              </div>
                              <div className="w-full h-2 bg-[#160612] rounded-full overflow-hidden">
                                <div className="h-full bg-[#f472b6]" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

              {/* Live Squads & Troop Counts for This Individual Player */}
              {Array.isArray(livePlayerDetail?.squads) && livePlayerDetail!.squads!.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#5c274e]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-bold uppercase text-[#f9a8d4]">
                      Observed Squads (
                      {livePlayerDetail!.squads!.filter((s: any) => Number(s?.team) < 100).length})
                    </span>
                    {squadsRefreshedText && (
                      <span className="text-[11px] text-[#e4c7dc]">
                        Last refreshed {squadsRefreshedText}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {livePlayerDetail!.squads!
                      .filter((s: any) => Number(s?.team) < 100)
                      .map((sq: any, idx: number) => {
                        const heroesList = Array.isArray(sq?.heroes) ? sq.heroes : [];
                        const troopsList = Array.isArray(sq?.troops) ? sq.troops : [];
                        const totalTroops = troopsList.reduce(
                          (acc: number, t: any) =>
                            acc + (toNumberOrNull(t?.count ?? t?.amount ?? t) ?? 0),
                          0
                        );
                        const explicitTroopCount = toNumberOrNull(sq?.troopCount);
                        const troopCap = toNumberOrNull(sq?.troopCapacity);
                        const sqPower = toNumberOrNull(sq?.power);
                        const tierText = toText(sq?.troopTier);
                        const lastFoundText = toText(sq?.lastFound);
                        const displayedTroops =
                          explicitTroopCount != null
                            ? explicitTroopCount
                            : totalTroops > 0
                            ? totalTroops
                            : null;

                        return (
                          <div
                            key={toText(sq?.team) ?? idx}
                            className="p-3 rounded-xl bg-[#220d1c] border border-[#5c274e] text-xs space-y-2"
                          >
                            <div className="flex justify-between items-center font-bold text-white">
                              <span>{toText(sq?.label) || `Squad ${Number(sq?.team ?? idx) + 1}`}</span>
                              <span className="text-emerald-300">
                                {sqPower != null
                                  ? formatCompact(sqPower, exactNumbers)
                                  : "N/A"}
                              </span>
                            </div>

                            <div className="text-[11px] text-[#e4c7dc]">
                              {livePlayerDetail?.raven ? (
                                <span className="text-[#f9a8d4]">
                                  Raven
                                  {toText(livePlayerDetail.raven.level)
                                    ? ` Lv.${toText(livePlayerDetail.raven.level)}`
                                    : ""}{" "}
                                  ({formatCompact(toNumberOrNull(livePlayerDetail.raven.power) ?? 0, exactNumbers)}) ·{" "}
                                </span>
                              ) : null}
                              {heroesList.length} heroes
                            </div>

                            <div className="text-[11px] text-[#e4c7dc]">
                              Troops:{" "}
                              <strong className="text-white">
                                {displayedTroops != null
                                  ? formatCompact(displayedTroops, exactNumbers)
                                  : "—"}
                                {troopCap != null
                                  ? ` / ${formatCompact(troopCap, exactNumbers)}`
                                  : ""}
                              </strong>
                              {tierText ? ` (${tierText})` : ""}
                            </div>

                            {lastFoundText && (
                              <div className="text-[10px] text-[#b789ab]">
                                Last found {lastFoundText}
                              </div>
                            )}

                            {heroesList.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-[#421a37]">
                                {heroesList.map((h: any, hIdx: number) => {
                                  const heroId = toText(h?.id) || String(hIdx);
                                  const rawStar = toNumberOrNull(h?.star) ?? 0;
                                  const isRed = rawStar > 25;
                                  const starCount =
                                    rawStar > 0 ? Math.ceil(rawStar / 5) : 0;
                                  const hLevel = toNumberOrNull(h?.level);
                                  const awakenVal = toNumberOrNull(h?.awaken);
                                  const ewVal = toNumberOrNull(h?.exclusiveStar);
                                  return (
                                    <div
                                      key={hIdx}
                                      title={`Hero #${heroId}${hLevel != null ? ` · Lv.${hLevel}` : ""}${starCount > 0 ? ` · ${starCount} ${isRed ? "Red" : "Gold"} Stars` : ""}`}
                                      className="inline-flex items-center gap-1.5 pr-2 pl-1 py-1 rounded-lg bg-[#33142b] border border-[#6b305b] text-[10px] text-white"
                                    >
                                      <div className="relative w-7 h-7 rounded-md overflow-hidden bg-[#1a0815] border border-[#833b70] flex items-center justify-center shrink-0">
                                        <img
                                          key={`${heroId}-${heroImgBust}`}
                                          src={`https://lastasylumtracker.com/static/heroes/${heroId}.png${heroImgBust ? `?v=${heroImgBust}` : ""}`}
                                          alt={`Hero ${heroId}`}
                                          className="w-full h-full object-cover"
                                          onLoad={(e) => {
                                            e.currentTarget.style.display = "block";
                                            const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                                            if (fallback) fallback.style.display = "none";
                                          }}
                                          onError={(e) => {
                                            e.currentTarget.style.display = "none";
                                            const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                                            if (fallback) fallback.style.display = "flex";
                                          }}
                                        />
                                        <span
                                          style={{ display: "none" }}
                                          className="w-full h-full items-center justify-center text-[9px] font-mono text-[#e4c7dc]"
                                        >
                                          {heroId.slice(-2)}
                                        </span>
                                      </div>
                                      <div className="flex flex-col leading-tight">
                                        {hLevel != null && (
                                          <span className="font-semibold text-white">
                                            Lv.{hLevel}
                                          </span>
                                        )}
                                        <div className="flex items-center gap-1">
                                          {starCount > 0 && (
                                            <span
                                              className={
                                                isRed
                                                  ? "text-rose-400 font-bold"
                                                  : "text-amber-300 font-bold"
                                              }
                                            >
                                              ★{starCount}
                                            </span>
                                          )}
                                          {awakenVal != null && awakenVal > 0 && (
                                            <span className="text-sky-300">A{awakenVal}</span>
                                          )}
                                          {ewVal != null && ewVal > 0 && (
                                            <span className="text-purple-300">
                                              EW+{ewVal}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Individual Arena Defensive Lineup */}
              {livePlayerDetail?.arenaLineup &&
                Array.isArray(livePlayerDetail.arenaLineup.teams) &&
                livePlayerDetail.arenaLineup.teams.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#5c274e]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-bold uppercase text-[#f9a8d4]">
                        Arena Defensive Lineup
                      </span>
                      <span className="text-xs text-[#e4c7dc]">
                        Power:{" "}
                        <strong className="text-white">
                          {formatCompact(
                            toNumberOrNull(livePlayerDetail.arenaLineup.power) ?? 0,
                            exactNumbers
                          )}
                        </strong>
                        {toText(livePlayerDetail.arenaLineup.lastRefreshed)
                          ? ` · Last refreshed ${toText(livePlayerDetail.arenaLineup.lastRefreshed)}`
                          : ""}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      {livePlayerDetail.arenaLineup.teams.map((tm, ti) => {
                        const tPower = toNumberOrNull(tm?.power) ?? 0;
                        const tHeroPower = toNumberOrNull(tm?.heroPower);
                        const tTroops = toNumberOrNull(tm?.troops);
                        return (
                          <div
                            key={toText(tm?.team) ?? ti}
                            className="p-3 rounded-xl bg-[#220d1c] border border-[#5c274e] space-y-1"
                          >
                            <div className="flex justify-between font-bold text-white">
                              <span>{toText(tm?.label) || `Team ${ti + 1}`}</span>
                              <span className="text-emerald-300">
                                {formatCompact(tPower, exactNumbers)}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#e4c7dc]">
                              {tHeroPower != null
                                ? `Hero power ${formatCompact(tHeroPower, exactNumbers)}`
                                : ""}
                              {tHeroPower != null && tTroops != null ? " · " : ""}
                              {tTroops != null
                                ? `Troops ${formatCompact(tTroops, exactNumbers)}`
                                : ""}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Individual Raven Infograph */}
              {livePlayerDetail?.raven && typeof livePlayerDetail.raven === "object" && (
                <div className="mt-5 pt-4 border-t border-[#5c274e] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-[#f9a8d4]">Raven</span>
                    <span className="text-xs text-[#e4c7dc]">
                      Power:{" "}
                      <strong className="text-white">
                        {formatCompact(
                          toNumberOrNull(livePlayerDetail.raven.power) ?? 0,
                          exactNumbers
                        )}
                      </strong>
                      {toNumberOrNull(livePlayerDetail.raven.stars)
                        ? ` · ${"★".repeat(
                            Math.min(10, toNumberOrNull(livePlayerDetail.raven.stars) || 0)
                          )}`
                        : ""}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    {livePlayerDetail.raven.skinUrl && (
                      <div className="md:col-span-3 flex flex-col items-center justify-center p-3 rounded-xl bg-[#220d1c] border border-[#5c274e]">
                        <img
                          src={livePlayerDetail.raven.skinUrl}
                          alt="Raven"
                          className="w-28 h-28 object-contain"
                        />
                        {toText(livePlayerDetail.raven.level) && (
                          <span className="mt-1.5 px-2.5 py-0.5 rounded-md bg-[#411a37] border border-[#7c376a] text-[11px] font-bold text-white">
                            Lv.{toText(livePlayerDetail.raven.level)}
                          </span>
                        )}
                      </div>
                    )}

                    <div
                      className={
                        livePlayerDetail.raven.skinUrl
                          ? "md:col-span-9 space-y-3"
                          : "md:col-span-12 space-y-3"
                      }
                    >
                      {Array.isArray(livePlayerDetail.raven.gears) &&
                        livePlayerDetail.raven.gears.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {livePlayerDetail.raven.gears.map((g, gi) => {
                              const isObj = typeof g === "object" && g !== null;
                              const name = isObj ? toText(g.name) || "Gear" : g;
                              const lv = isObj ? toText(g.level) : null;
                              const icon = isObj ? g.icon : null;
                              const frame = isObj ? g.frame : null;

                              return (
                                <div
                                  key={gi}
                                  className="flex items-center gap-2 p-2 rounded-xl bg-[#220d1c] border border-[#6b305b]"
                                >
                                  {icon && (
                                    <div className="relative w-10 h-10 shrink-0 rounded-lg overflow-hidden bg-[#160612] flex items-center justify-center">
                                      {frame && (
                                        <img
                                          src={frame}
                                          alt=""
                                          className="absolute inset-0 w-full h-full object-cover"
                                        />
                                      )}
                                      <img
                                        src={icon}
                                        alt={name}
                                        className="relative w-8 h-8 object-contain"
                                      />
                                    </div>
                                  )}
                                  <div className="min-w-0 leading-tight">
                                    <div className="text-[11px] font-semibold text-white truncate">
                                      {name}
                                    </div>
                                    {lv && (
                                      <div className="text-[10px] text-[#f9a8d4] font-bold">
                                        Lv.{lv}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                      {toText(livePlayerDetail.raven.skillName) && (
                        <div className="p-3 rounded-xl bg-[#220d1c] border border-[#5c274e] flex items-start gap-3 text-xs">
                          {livePlayerDetail.raven.skillIcon && (
                            <img
                              src={livePlayerDetail.raven.skillIcon}
                              alt={toText(livePlayerDetail.raven.skillName) || "Raven Skill"}
                              className="w-10 h-10 rounded-lg border border-[#7c376a] shrink-0 object-cover bg-[#160612]"
                            />
                          )}
                          <div className="space-y-1">
                            <div className="font-bold text-white">
                              {toText(livePlayerDetail.raven.skillName)}
                              {toText(livePlayerDetail.raven.skillLevel)
                                ? ` Lv.${toText(livePlayerDetail.raven.skillLevel)}`
                                : ""}
                            </div>
                            {toText(livePlayerDetail.raven.skillSummary) && (
                              <p className="text-[11px] text-[#e4c7dc]">
                                {toText(livePlayerDetail.raven.skillSummary)}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#33142b] border border-[#5c274e] rounded-2xl shadow-lg overflow-hidden">
              <div className="px-5 py-3 bg-[#411a37] border-b border-[#5c274e] font-bold text-sm text-[#f9a8d4]">
                Readings in {currentEventObj?.name || "Current Event"} ({selectedPlayerProfile.history.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-white">
                  <thead>
                    <tr className="border-b border-[#5c274e] text-[#f9a8d4] uppercase text-[11px]">
                      <th className="py-2.5 px-4">Time (UTC)</th>
                      <th className="py-2.5 px-4">Snapshot</th>
                      <th className="py-2.5 px-4 text-right">Might</th>
                      <th className="py-2.5 px-4 text-right">Interval Might Δ</th>
                      <th className="py-2.5 px-4 text-right">Kills</th>
                      <th className="py-2.5 px-4 text-right">Interval Kills Δ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#471d3c]">
                    {selectedPlayerProfile.history.map((h) => (
                      <tr key={h.snapId} className="hover:bg-[#3a1731]">
                        <td className="py-2.5 px-4 text-[#e4c7dc]">
                          {formatServerTime(h.capturedAt)}
                        </td>
                        <td className="py-2.5 px-4 uppercase font-semibold">{h.label}</td>
                        <td className="py-2.5 px-4 text-right font-medium">
                          {h.might !== null ? formatCompact(h.might, exactNumbers) : "—"}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right ${
                            h.mightStepDelta < 0
                              ? "text-rose-300"
                              : h.mightStepDelta > 0
                              ? "text-emerald-300"
                              : "text-[#e4c7dc]"
                          }`}
                        >
                          {h.mightStepDelta >= 0 ? "+" : ""}
                          {formatCompact(h.mightStepDelta, exactNumbers)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-medium">
                          {h.kills !== null ? formatCompact(h.kills, exactNumbers) : "—"}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-emerald-300">
                          +{formatCompact(h.killsStepDelta, exactNumbers)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ==================== TAB 1: LEDGER ==================== */}
            {activeTab === "ledger" && (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#5c274e]">
                  <div>
                    <h2 className="text-2xl font-bold text-white">
                      {currentEventObj?.name || "No Events Recorded Yet"}
                    </h2>
                    <p className="text-xs font-sans text-[#e4c7dc] mt-1">
                      Server 335 · {alliances.length} alliances ·{" "}
                      {allMembersFlat.filter((m) => m.status !== "left").length} tracked members
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 font-sans text-xs">
                    <button
                      type="button"
                      onClick={() => setShowComparePicker(!showComparePicker)}
                      className={`px-3 py-1.5 border rounded-lg font-medium flex items-center gap-1.5 transition ${
                        compareEventId
                          ? "bg-[#f472b6] text-[#180713] border-[#f472b6] font-bold"
                          : "bg-[#33142b] text-white border-[#6b305b] hover:bg-[#411a37]"
                      }`}
                    >
                      <span>⇄ Compare</span>
                    </button>

                    <label className="px-3 py-1.5 border border-[#6b305b] bg-[#33142b] text-white rounded-lg flex items-center gap-2 cursor-pointer hover:bg-[#411a37]">
                      <input
                        type="checkbox"
                        checked={exactNumbers}
                        onChange={(e) => setExactNumbers(e.target.checked)}
                        className="accent-[#f472b6]"
                      />
                      <span>Exact numbers</span>
                    </label>
                  </div>
                </div>

                {showComparePicker && (
                  <div className="mt-3 p-3 bg-[#33142b] border border-[#6b305b] rounded-xl font-sans text-xs flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">Compare against:</span>
                      <select
                        value={compareEventId ?? ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          const suffix = officerMode ? "&officer=1" : "";
                          window.location.href = val
                            ? `/?event=${selectedEventId}&compare=${val}${suffix}`
                            : `/?event=${selectedEventId}${suffix}`;
                        }}
                        className="border border-[#6b305b] rounded-lg px-2.5 py-1 bg-[#220d1c] text-white"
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
                        className="text-[#f9a8d4] underline"
                      >
                        Clear comparison
                      </button>
                    )}
                  </div>
                )}

                <div className="py-4 border-b border-[#5c274e] font-sans text-xs grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="font-serif italic text-sm text-[#f9a8d4]">
                      KvK results &amp; event breakdown
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href="#biggest-changes"
                        className="px-3 py-1.5 bg-[#33142b] text-white border border-[#6b305b] rounded-lg hover:bg-[#411a37] transition"
                      >
                        Biggest changes ↓
                      </a>
                      <a
                        href="#kills-by-time"
                        className="px-3 py-1.5 bg-[#33142b] text-white border border-[#6b305b] rounded-lg hover:bg-[#411a37] transition"
                      >
                        Kills by time ↓
                      </a>
                      <a
                        href="#server-pulse"
                        className="px-3 py-1.5 bg-[#33142b] text-white border border-[#6b305b] rounded-lg hover:bg-[#411a37] transition"
                      >
                        Server pulse ↓
                      </a>
                    </div>
                  </div>

                  {/* Boxed Status Card on Right matching laptracker-inky */}
                  <div className="lg:col-span-5 p-3.5 bg-[#33142b] border border-[#6b305b] rounded-xl shadow space-y-2">
                    <div className="flex items-start gap-2 text-white font-semibold border-b border-[#5c274e] pb-2">
                      <span className="text-emerald-300 font-bold">✓</span>
                      <div>
                        <div>
                          Last updated at{" "}
                          <span className="text-[#f9a8d4]">
                            {endSnap ? `${formatYourTime(endSnap.capturedAt)} your time` : "—"}
                          </span>
                        </div>
                        {endSnap && (
                          <div className="text-[11px] font-normal text-[#e4c7dc]">
                            ({formatServerTime(endSnap.capturedAt)} UTC ·{" "}
                            {timelineSnapshots.length} reading
                            {timelineSnapshots.length === 1 ? "" : "s"})
                          </div>
                        )}
                      </div>
                    </div>

                    {startSnap && endSnap && (
                      <div className="text-[11px] text-[#e4c7dc]">
                        <strong className="text-white">START</strong>{" "}
                        {formatYourTime(startSnap.capturedAt)} →{" "}
                        <strong className="text-white">END</strong>{" "}
                        {formatYourTime(endSnap.capturedAt)}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#e4c7dc] pt-0.5">
                      <span>▲ Up</span>
                      <span>▼ Down</span>
                      <span>= Same</span>
                      <span># Rank</span>
                      <span>
                        * Member changes: tap <strong className="text-white">*</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {alliances.length === 0 ? (
                  <div className="my-6 p-8 text-center bg-[#33142b] border border-[#5c274e] rounded-xl text-[#e4c7dc]">
                    No snapshot data found for Server 335 yet.
                  </div>
                ) : (
                  <div className="mt-4 bg-[#33142b] border border-[#5c274e] rounded-xl shadow-lg overflow-hidden">
                    <div className="grid grid-cols-12 px-4 py-3 bg-[#411a37] border-b border-[#5c274e] font-sans text-[11px] font-bold uppercase tracking-wider text-[#f9a8d4]">
                      <div className="col-span-5">Alliance</div>
                      <div className="col-span-3 text-right">Might</div>
                      <div className="col-span-2 text-right">Kills</div>
                      <div className="col-span-2 text-right">Members</div>
                    </div>

                    <div className="divide-y divide-[#5c274e]">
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
                          <div key={a.allianceId} className="p-4 hover:bg-[#3a1731] transition-colors">
                            <div className="grid grid-cols-12 items-start gap-2">
                              <div className="col-span-5">
                                <div className="font-bold text-base leading-snug text-white">
                                  <span className="text-[#f9a8d4] font-sans text-xs mr-2">
                                    #{idx + 1} =
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDirectoryExpandedAlliance(a.allianceId);
                                      setActiveTab("alliances");
                                    }}
                                    className="underline decoration-[#9d4edd] hover:text-[#f9a8d4] text-left text-white"
                                  >
                                    [{a.tag}] {a.name}
                                  </button>
                                </div>

                                {kvk && (kvk.kvkPoints > 0 || kvk.battlePoints > 0) && (
                                  <div className="mt-1.5 flex flex-wrap gap-1.5 font-sans text-[11px] text-white">
                                    {kvk.kvkPoints > 0 && (
                                      <span className="bg-[#4a1f3f] border border-[#7c376a] px-2 py-0.5 rounded-md">
                                        KvK{kvk.kvkRank ? ` #${kvk.kvkRank}` : ""}:{" "}
                                        <strong>{formatCompact(kvk.kvkPoints, exactNumbers)}</strong> pts
                                      </span>
                                    )}
                                    {kvk.battlePoints > 0 && (
                                      <span className="bg-[#4a1f3f] border border-[#7c376a] px-2 py-0.5 rounded-md">
                                        Battle:{" "}
                                        <strong>{formatCompact(kvk.battlePoints, exactNumbers)}</strong>
                                      </span>
                                    )}
                                  </div>
                                )}

                                <div className="mt-1.5 font-sans text-xs text-[#e4c7dc]">
                                  {a.activeKillersCount} of {a.endMembersCount} members gained kills ·{" "}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedAlliance(
                                        expandedAlliance === a.allianceId ? null : a.allianceId
                                      )
                                    }
                                    className="underline text-[#f9a8d4] hover:text-white"
                                  >
                                    {expandedAlliance === a.allianceId
                                      ? "Hide members ▲"
                                      : "Per-member kills →"}
                                  </button>
                                </div>
                              </div>

                              <div className="col-span-3 text-right font-sans">
                                <div className="font-bold text-sm text-white">
                                  {formatCompact(a.endMight, exactNumbers)}
                                </div>
                                <div
                                  className={`text-xs ${
                                    a.totalMightDelta < 0
                                      ? "text-rose-300"
                                      : a.totalMightDelta > 0
                                      ? "text-emerald-300"
                                      : "text-[#e4c7dc]"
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
                                      className="ml-1 px-1.5 bg-[#5c274e] rounded font-bold text-white"
                                    >
                                      *
                                    </button>
                                  )}
                                </div>
                                {comp && (
                                  <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                                    vs {formatCompact(comp.totalMightDelta, exactNumbers)}
                                  </div>
                                )}
                              </div>

                              <div className="col-span-2 text-right font-sans">
                                <div className="font-bold text-sm text-white">
                                  {formatCompact(a.endKills, exactNumbers)}
                                </div>
                                <div
                                  className={`text-xs ${
                                    a.organicKillsDelta > 0 ? "text-emerald-300" : "text-[#e4c7dc]"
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
                                      className="ml-1 px-1.5 bg-[#5c274e] rounded font-bold text-white"
                                    >
                                      *
                                    </button>
                                  )}
                                </div>
                                {comp && (
                                  <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                                    vs +{formatCompact(comp.organicKillsDelta, exactNumbers)}
                                  </div>
                                )}
                              </div>

                              <div className="col-span-2 text-right font-sans">
                                <div className="font-bold text-sm text-white">{a.endMembersCount}</div>
                                <div
                                  className={`text-xs ${
                                    memberNetDelta > 0
                                      ? "text-emerald-300"
                                      : memberNetDelta < 0
                                      ? "text-rose-300"
                                      : "text-[#e4c7dc]"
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
                                  className="mt-1.5 px-2.5 py-1 text-xs border border-[#6b305b] rounded-lg bg-[#220d1c] text-white hover:bg-[#4a1f3f]"
                                >
                                  {expandedAlliance === a.allianceId ? "Details ▲" : "Details ▾"}
                                </button>
                              </div>
                            </div>

                            {hasRosterChange && splitPopover === a.allianceId && (
                              <div className="mt-3 p-3.5 bg-[#220d1c] border border-[#6b305b] rounded-xl font-sans text-xs grid grid-cols-1 sm:grid-cols-2 gap-4 text-white">
                                <div>
                                  <div className="font-bold text-[#f9a8d4] mb-1">Might split</div>
                                  <div className="flex justify-between">
                                    <span>Total change:</span>
                                    <span>{formatCompact(a.totalMightDelta, exactNumbers)}</span>
                                  </div>
                                  {a.membersJoined > 0 && (
                                    <div className="flex justify-between text-emerald-300">
                                      <span>Came in with {a.membersJoined} who joined:</span>
                                      <span>+{formatCompact(a.joinedMightDelta, exactNumbers)}</span>
                                    </div>
                                  )}
                                  {a.membersLeft > 0 && (
                                    <div className="flex justify-between text-rose-300">
                                      <span>Went with {a.membersLeft} who left:</span>
                                      <span>{formatCompact(a.leftMightDelta, exactNumbers)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between font-bold border-t border-[#5c274e] mt-1 pt-1">
                                    <span>Without them (organic):</span>
                                    <span>{formatCompact(a.organicMightDelta, exactNumbers)}</span>
                                  </div>
                                </div>

                                <div>
                                  <div className="font-bold text-[#f9a8d4] mb-1">Kills split</div>
                                  <div className="flex justify-between font-bold">
                                    <span>Gained by members in both readings:</span>
                                    <span className="text-emerald-300">
                                      +{formatCompact(a.organicKillsDelta, exactNumbers)}
                                    </span>
                                  </div>
                                  {a.membersJoined > 0 && (
                                    <div className="flex justify-between text-[#e4c7dc]">
                                      <span>Came in with {a.membersJoined} who joined:</span>
                                      <span>+{formatCompact(a.joinedKillsDelta, exactNumbers)}</span>
                                    </div>
                                  )}
                                  {a.membersLeft > 0 && (
                                    <div className="flex justify-between text-[#e4c7dc]">
                                      <span>Went with {a.membersLeft} who left:</span>
                                      <span>{formatCompact(a.leftKillsDelta, exactNumbers)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between border-t border-[#5c274e] mt-1 pt-1">
                                    <span>Change in Total kills:</span>
                                    <span>{formatCompact(a.totalKillsDelta, exactNumbers)}</span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {expandedAlliance === a.allianceId && (
                              <div className="mt-3 pt-3 border-t border-[#5c274e] max-h-80 overflow-y-auto font-sans text-xs">
                                <table className="w-full text-left text-white">
                                  <thead>
                                    <tr className="text-[#f9a8d4] border-b border-[#5c274e]">
                                      <th className="py-1.5">Member</th>
                                      <th className="py-1.5">Status</th>
                                      <th className="py-1.5 text-right">Might</th>
                                      <th className="py-1.5 text-right">Might Δ</th>
                                      <th className="py-1.5 text-right">Kills</th>
                                      <th className="py-1.5 text-right">Kills Δ</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#471d3c]">
                                    {a.memberBreakdown.map((m) => (
                                      <tr key={m.playerId}>
                                        <td className="py-1.5 font-medium">
                                          <div className="flex items-center gap-2">
                                            <CastleBadge castleLevel={m.castleLevel} />
                                            <button
                                              type="button"
                                              onClick={() => openPlayerPage(m.playerId)}
                                              className="underline decoration-[#9d4edd] hover:text-[#f9a8d4] text-left font-semibold text-white"
                                            >
                                              {m.playerName}
                                            </button>
                                          </div>
                                        </td>
                                        <td className="py-1.5 capitalize text-[#e4c7dc]">{m.status}</td>
                                        <td className="py-1.5 text-right text-white">
                                          {formatCompact(m.endMight, exactNumbers)}
                                        </td>
                                        <td
                                          className={`py-1.5 text-right ${
                                            m.mightDelta < 0
                                              ? "text-rose-300"
                                              : m.mightDelta > 0
                                              ? "text-emerald-300"
                                              : "text-[#e4c7dc]"
                                          }`}
                                        >
                                          {m.mightDelta >= 0 ? "+" : ""}
                                          {formatCompact(m.mightDelta, exactNumbers)}
                                        </td>
                                        <td className="py-1.5 text-right text-white">
                                          {formatCompact(m.endKills, exactNumbers)}
                                        </td>
                                        <td className="py-1.5 text-right font-semibold text-emerald-300">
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
                    <div className="px-4 py-2.5 bg-[#2a1023] border-t border-[#5c274e] font-sans text-xs text-[#e4c7dc] flex flex-wrap items-center justify-between gap-2">
                      <span>Next scheduled auto-update at <strong className="text-white">9:00 PM EST</strong> (02:00 UTC)</span>
                      {endSnap && (
                        <span>Last synced: <strong className="text-[#f9a8d4]">{formatYourTime(endSnap.capturedAt)}</strong></span>
                      )}
                    </div>
                  </div>
                )}

                {alliances.length > 0 && (
                  <section id="biggest-changes" className="mt-10 pt-6 border-t border-[#5c274e]">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xl font-bold text-white">Biggest changes in this event</h2>
                      <PlagueDoctorMask className="w-10 h-10" />
                    </div>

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
                          className={`px-3.5 py-1.5 rounded-lg border font-bold transition ${
                            changeTab === t.id
                              ? "bg-[#f472b6] text-[#180713] border-[#f472b6]"
                              : "bg-[#33142b] text-white border-[#6b305b] hover:bg-[#411a37]"
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-[#33142b] border border-[#5c274e] rounded-xl p-4 shadow">
                        <h3 className="font-bold text-base mb-2 border-b border-[#5c274e] pb-1.5 text-[#f9a8d4]">
                          Alliances
                        </h3>
                        <ol className="space-y-2 font-sans text-xs text-white">
                          {biggestChanges.topAlliances.map((a, i) => {
                            const val =
                              changeTab === "kills-up" ? a.organicKillsDelta : a.organicMightDelta;
                            return (
                              <li key={a.allianceId} className="flex items-center justify-between">
                                <span>
                                  <strong className="text-[#f9a8d4] mr-2">{i + 1}.</strong>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDirectoryExpandedAlliance(a.allianceId);
                                      setActiveTab("alliances");
                                    }}
                                    className="font-semibold underline decoration-[#9d4edd] hover:text-[#f9a8d4]"
                                  >
                                    [{a.tag}] {a.name}
                                  </button>
                                </span>
                                <span
                                  className={`font-bold ${
                                    val < 0 ? "text-rose-300" : "text-emerald-300"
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

                      <div className="bg-[#33142b] border border-[#5c274e] rounded-xl p-4 shadow">
                        <h3 className="font-bold text-base mb-2 border-b border-[#5c274e] pb-1.5 text-[#f9a8d4]">
                          Members
                        </h3>
                        <ol className="space-y-2 font-sans text-xs text-white">
                          {biggestChanges.topMembers.map((m, i) => {
                            const val = changeTab === "kills-up" ? m.killsDelta : m.mightDelta;
                            return (
                              <li key={m.playerId} className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-2 truncate">
                                  <strong className="text-[#f9a8d4]">{i + 1}.</strong>
                                  <CastleBadge castleLevel={m.castleLevel} />
                                  <button
                                    type="button"
                                    onClick={() => openPlayerPage(m.playerId)}
                                    className="font-semibold underline decoration-[#9d4edd] hover:text-[#f9a8d4] truncate"
                                  >
                                    {m.playerName}
                                  </button>
                                  <span className="text-[#e4c7dc]">[{m.allianceTag}]</span>
                                </span>
                                <span
                                  className={`font-bold whitespace-nowrap ${
                                    val < 0 ? "text-rose-300" : "text-emerald-300"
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
                  <section id="kills-by-time" className="mt-10 pt-6 border-t border-[#5c274e]">
                    <h2 className="text-xl font-bold text-white">Server kills by time</h2>
                    <p className="text-xs font-sans text-[#e4c7dc] mt-1 mb-3">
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
                        className="px-3 py-1.5 bg-[#33142b] text-white border border-[#6b305b] rounded-lg hover:bg-[#411a37]"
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
                          className="px-3 py-1.5 bg-[#33142b] text-white border border-[#6b305b] rounded-lg hover:bg-[#411a37]"
                        >
                          Latest Interval
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 font-sans text-xs mb-4">
                      <label className="flex items-center gap-1.5">
                        <span className="font-bold text-[#f9a8d4]">FROM</span>
                        <select
                          value={fromSnapIdx}
                          onChange={(e) => {
                            setFromSnapIdx(Number(e.target.value));
                            setTimePage(1);
                          }}
                          className="border border-[#6b305b] bg-[#33142b] text-white rounded-lg px-2.5 py-1.5"
                        >
                          {timelineSnapshots.map((s, idx) => (
                            <option key={s.id} value={idx}>
                              {formatServerTime(s.capturedAt)} · {s.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex items-center gap-1.5">
                        <span className="font-bold text-[#f9a8d4]">TO</span>
                        <select
                          value={toSnapIdx}
                          onChange={(e) => {
                            setToSnapIdx(Number(e.target.value));
                            setTimePage(1);
                          }}
                          className="border border-[#6b305b] bg-[#33142b] text-white rounded-lg px-2.5 py-1.5"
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
                      <div className="p-3.5 bg-[#33142b] border border-[#5c274e] rounded-xl">
                        <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                          Kills Gained
                        </div>
                        <div className="text-lg sm:text-xl font-bold text-emerald-300 mt-0.5">
                          {formatCompact(killsByTimeData.totalKills, exactNumbers)}
                        </div>
                      </div>
                      <div className="p-3.5 bg-[#33142b] border border-[#5c274e] rounded-xl">
                        <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                          Members Counted
                        </div>
                        <div className="text-lg sm:text-xl font-bold text-white mt-0.5">
                          {killsByTimeData.membersCounted.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3.5 bg-[#33142b] border border-[#5c274e] rounded-xl">
                        <div className="text-[10px] font-bold uppercase text-[#f9a8d4]">
                          Alliances Counted
                        </div>
                        <div className="text-lg sm:text-xl font-bold text-white mt-0.5">
                          {killsByTimeData.alliancesCounted}
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#33142b] border border-[#5c274e] rounded-xl p-4 font-sans text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <input
                          type="text"
                          placeholder="Search members or alliance tag..."
                          value={timeMemberSearch}
                          onChange={(e) => {
                            setTimeMemberSearch(e.target.value);
                            setTimePage(1);
                          }}
                          className="border border-[#6b305b] rounded-lg px-3 py-1.5 bg-[#220d1c] text-white placeholder-[#b789ab] w-full sm:w-72"
                        />
                        <span className="text-[#e4c7dc]">
                          Showing {pagedTimeRows.length} of {filteredTimeRows.length} players
                        </span>
                      </div>

                      <div className="divide-y divide-[#471d3c]">
                        {pagedTimeRows.map((row, idx) => {
                          const rank = (timePage - 1) * pageSize + idx + 1;
                          return (
                            <div
                              key={row.playerId}
                              className="py-2 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <span className="text-[#f9a8d4] font-bold w-6 shrink-0">{rank}</span>
                                <CastleBadge castleLevel={row.castleLevel} />
                                <button
                                  type="button"
                                  onClick={() => openPlayerPage(row.playerId)}
                                  className="font-semibold text-white underline decoration-[#9d4edd] hover:text-[#f9a8d4] truncate"
                                >
                                  {row.playerName}
                                </button>
                                <span className="text-[#e4c7dc]">[{row.allianceTag}]</span>
                              </div>
                              <div className="whitespace-nowrap text-right">
                                <span className="font-bold text-emerald-300 mr-2">
                                  +{formatCompact(row.killsGained, exactNumbers)}
                                </span>
                                <span className="text-[#e4c7dc]">
                                  Might − {formatCompact(row.mightEnd, exactNumbers)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {totalTimePages > 1 && (
                        <div className="mt-3 pt-3 border-t border-[#5c274e] flex items-center justify-between text-white">
                          <button
                            type="button"
                            disabled={timePage <= 1}
                            onClick={() => setTimePage((p) => Math.max(1, p - 1))}
                            className="px-3 py-1 border border-[#6b305b] bg-[#220d1c] rounded-lg disabled:opacity-40"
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
                            className="px-3 py-1 border border-[#6b305b] bg-[#220d1c] rounded-lg disabled:opacity-40"
                          >
                            Next ›
                          </button>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                <section id="server-pulse" className="mt-10 pt-6 border-t border-[#5c274e]">
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="text-xl font-bold text-white">Server pulse</h2>
                    <CuteLighthouse className="w-8 h-8" />
                  </div>
                  <p className="text-xs font-sans text-[#e4c7dc] mb-4">
                    Kills gained across Server 335 in each captured snapshot interval.
                  </p>

                  {serverPulseIntervals.length === 0 ? (
                    <div className="p-4 bg-[#33142b] border border-[#5c274e] rounded-xl font-sans text-xs text-[#e4c7dc]">
                      Capture at least 2 readings (e.g. START and MID-EVENT / END) to display interval kill activity bars here.
                    </div>
                  ) : (
                    <div className="bg-[#33142b] border border-[#5c274e] rounded-xl p-4 space-y-2.5 font-sans text-xs text-white">
                      {serverPulseIntervals.map((iv, i) => {
                        const widthPct = Math.max(
                          3,
                          Math.round((iv.killsGained / maxPulseKills) * 100)
                        );
                        return (
                          <div key={i}>
                            <div className="flex justify-between mb-1">
                              <span className="font-medium">{iv.label}</span>
                              <span className="font-bold text-emerald-300">
                                +{formatCompact(iv.killsGained, exactNumbers)} kills ({iv.alliancesRead} alliances)
                              </span>
                            </div>
                            <div className="w-full h-3 bg-[#220d1c] rounded-full overflow-hidden">
                              <div className="h-full bg-[#f472b6]" style={{ width: `${widthPct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ==================== TAB 2: EVENTS ==================== */}
            {activeTab === "events" && (
              <div className="bg-[#33142b] border border-[#5c274e] rounded-xl shadow-lg overflow-hidden font-sans text-sm text-white">
                <div className="px-4 py-3 bg-[#411a37] border-b border-[#5c274e] font-bold text-[#f9a8d4]">
                  Recorded Server 335 Events ({eventSummaries.length})
                </div>
                <div className="divide-y divide-[#5c274e]">
                  {eventSummaries.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#3a1731]"
                    >
                      <div>
                        <div className="font-bold text-base font-serif text-white">{ev.name}</div>
                        <div className="text-xs text-[#e4c7dc] mt-0.5">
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
                        className="px-3.5 py-1.5 text-xs bg-[#f472b6] text-[#180713] rounded-lg font-bold hover:bg-[#f9a8d4]"
                      >
                        Open Ledger →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ==================== TAB 3: ALLIANCES ==================== */}
            {activeTab === "alliances" && (
              <div className="space-y-3 font-sans text-white">
                <div className="text-xs text-[#e4c7dc]">
                  Showing all {alliancesByMight.length} tracked alliances on Server 335
                </div>
                <div className="divide-y divide-[#5c274e] border border-[#5c274e] bg-[#33142b] rounded-xl shadow-lg">
                  {alliancesByMight.map((a, idx) => {
                    const kvk = kvkByAlliance[a.allianceId];
                    const isOpen = directoryExpandedAlliance === a.allianceId;

                    return (
                      <div key={a.allianceId} className="p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-serif font-bold text-lg text-white">
                              <span className="text-[#f9a8d4] font-sans text-xs mr-2">
                                #{idx + 1}
                              </span>
                              [{a.tag}] {a.name}
                            </div>
                            <div className="text-xs text-[#e4c7dc] mt-0.5">
                              Might: <strong className="text-white">{formatCompact(a.endMight, exactNumbers)}</strong> · Kills:{" "}
                              <strong className="text-white">{formatCompact(a.endKills, exactNumbers)}</strong> · Members:{" "}
                              <strong className="text-white">{a.endMembersCount}</strong>
                              {kvk && kvk.kvkPoints > 0 && (
                                <>
                                  {" "}
                                  · KvK Score:{" "}
                                  <strong className="text-[#f9a8d4]">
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
                            className="px-3 py-1.5 text-xs border border-[#6b305b] bg-[#220d1c] text-white rounded-lg hover:bg-[#4a1f3f]"
                          >
                            {isOpen ? "Hide Roster ▲" : `View Full Roster (${a.endMembersCount}) ▾`}
                          </button>
                        </div>

                        {isOpen && (
                          <div className="mt-3 pt-3 border-t border-[#5c274e] max-h-96 overflow-y-auto text-xs">
                            <table className="w-full text-left text-white">
                              <thead>
                                <tr className="text-[#f9a8d4] border-b border-[#5c274e]">
                                  <th className="py-1.5">#</th>
                                  <th className="py-1.5">Player</th>
                                  <th className="py-1.5 text-right">Might</th>
                                  <th className="py-1.5 text-right">Kills</th>
                                  <th className="py-1.5 text-right">Event Kills Δ</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#471d3c]">
                                {[...a.memberBreakdown]
                                  .filter((m) => m.status !== "left")
                                  .sort((x, y) => y.endMight - x.endMight)
                                  .map((m, mIdx) => (
                                    <tr key={m.playerId}>
                                      <td className="py-1.5 text-[#f9a8d4]">{mIdx + 1}</td>
                                      <td className="py-1.5 font-semibold">
                                        <div className="flex items-center gap-2">
                                          <CastleBadge castleLevel={m.castleLevel} />
                                          <button
                                            type="button"
                                            onClick={() => openPlayerPage(m.playerId)}
                                            className="underline decoration-[#9d4edd] hover:text-[#f9a8d4] text-left font-semibold text-white"
                                          >
                                            {m.playerName}
                                          </button>
                                        </div>
                                      </td>
                                      <td className="py-1.5 text-right">
                                        {formatCompact(m.endMight, exactNumbers)}
                                      </td>
                                      <td className="py-1.5 text-right">
                                        {formatCompact(m.endKills, exactNumbers)}
                                      </td>
                                      <td className="py-1.5 text-right font-semibold text-emerald-300">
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

            {/* ==================== TAB 4: PLAYERS ==================== */}
            {activeTab === "players" && (
              <div className="space-y-4 font-sans text-xs text-white">
                <div className="p-4 bg-[#33142b] border border-[#5c274e] rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    placeholder="Search player name or alliance tag..."
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    className="border border-[#6b305b] rounded-lg px-3 py-1.5 bg-[#220d1c] text-white placeholder-[#b789ab] w-full sm:w-64"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={playerAllianceFilter}
                      onChange={(e) => setPlayerAllianceFilter(e.target.value)}
                      className="border border-[#6b305b] rounded-lg px-2.5 py-1.5 bg-[#220d1c] text-white"
                    >
                      <option value="ALL">All Alliances ({alliancesByMight.length})</option>
                      {alliancesByMight.map((a) => (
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
                      className="border border-[#6b305b] rounded-lg px-2.5 py-1.5 bg-[#220d1c] text-white"
                    >
                      <option value="might">Sort by Might</option>
                      <option value="kills">Sort by Total Kills</option>
                      <option value="killsDelta">Sort by Event Kills Δ</option>
                    </select>
                  </div>
                </div>

                <div className="text-[#e4c7dc]">
                  Showing {directoryPlayers.length.toLocaleString()} Server 335 players (click any player name for full profile)
                </div>

                <div className="bg-[#33142b] border border-[#5c274e] rounded-xl shadow-lg overflow-x-auto">
                  <table className="w-full text-left text-white">
                    <thead>
                      <tr className="bg-[#411a37] border-b border-[#5c274e] text-[11px] uppercase text-[#f9a8d4]">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Player</th>
                        <th className="py-2.5 px-3">Alliance</th>
                        <th className="py-2.5 px-3 text-right">Might</th>
                        <th className="py-2.5 px-3 text-right">Kills</th>
                        <th className="py-2.5 px-3 text-right">Event Kills Δ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#471d3c]">
                      {directoryPlayers.slice(0, 250).map((p, idx) => (
                        <tr key={p.playerId} className="hover:bg-[#3a1731]">
                          <td className="py-2 px-3 text-[#f9a8d4]">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold">
                            <div className="flex items-center gap-2">
                              <CastleBadge castleLevel={p.castleLevel} />
                              <button
                                type="button"
                                onClick={() => openPlayerPage(p.playerId)}
                                className="underline decoration-[#9d4edd] hover:text-[#f9a8d4] text-left font-semibold text-white"
                              >
                                {p.playerName}
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-[#f9a8d4] font-medium">
                            [{p.allianceTag}]
                          </td>
                          <td className="py-2 px-3 text-right">
                            {formatCompact(p.endMight, exactNumbers)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {formatCompact(p.endKills, exactNumbers)}
                          </td>
                          <td className="py-2 px-3 text-right font-semibold text-emerald-300">
                            +{formatCompact(p.killsDelta, exactNumbers)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {directoryPlayers.length > 250 && (
                    <div className="p-3 text-center text-[#e4c7dc] border-t border-[#5c274e]">
                      Showing top 250 matches — use search or alliance filter above to narrow down further.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 5: FIGHT CLOCK ==================== */}
            {activeTab === "fight-clock" && (
              <div className="space-y-4 font-sans text-sm text-white">
                <div className="p-4 bg-[#33142b] border border-[#5c274e] rounded-xl flex items-center justify-between">
                  <div>
                    <h2 className="font-serif font-bold text-xl mb-1 text-white">Server 335 Fight Clock</h2>
                    <p className="text-xs text-[#e4c7dc]">
                      Compare snapshot windows and fight activity across all recorded Server 335 events.
                    </p>
                  </div>
                  <PlagueDoctorDuo className="w-24 h-12 shrink-0" />
                </div>

                <div className="divide-y divide-[#5c274e] border border-[#5c274e] bg-[#33142b] rounded-xl">
                  {eventSummaries.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-4 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-serif font-bold text-base text-white">{ev.name}</div>
                        <div className="text-xs text-[#e4c7dc] mt-0.5">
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
                        className="px-3.5 py-1.5 text-xs bg-[#f472b6] text-[#180713] rounded-lg font-bold hover:bg-[#f9a8d4]"
                      >
                        View Pulse &amp; Timeline →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Deep Plum Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-[#5c274e] text-xs font-sans text-[#e4c7dc] flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-2">
          <CuteLighthouse className="w-5 h-5" />
          <span>
            Nevermore&apos;s 335 Watch · Fan-made community tracker for Last Asylum: Plague.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setOfficerMode((prev) => !prev);
            setShowUpload((prev) => !prev);
          }}
          className="opacity-30 hover:opacity-90 transition-opacity text-white"
          title="Officer controls"
        >
          •
        </button>
      </footer>
    </div>
  );
}

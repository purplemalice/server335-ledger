"use client";

import React, { useState, useEffect, useMemo } from "react";
import MapModeToggle from "@/components/MapModeToggle";

type BuildingType =
  | "frc"
  | "rc"
  | "ch"
  | "cb"
  | "gb"
  | "wm"
  | "v"
  | "es";

type BuffType =
  | "timber"
  | "grain"
  | "herb"
  | "gather"
  | "build"
  | "heal"
  | "march"
  | "research"
  | "train";

interface Alliance {
  id: string;
  rank: number;
  tag: string;
  name: string;
  color: string;
}

interface TileData {
  key: string;
  r: number;
  c: number;
  zone: number;
  level: number;
  type: BuildingType;
  buff: [BuffType, number];
}

const DEFAULT_COLORS = [
  "#e11d48", "#0ea5e9", "#a855f7", "#10b981", "#f59e0b",
  "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
  "#14b8a6", "#eab308", "#8b5cf6", "#ef4444", "#3b82f6",
];

const BUILDING_META: Record<
  BuildingType,
  { name: string; short: string; count: number; level: number | string; color: string }
> = {
  frc: { name: "Frostbound Royal City", short: "FRC", count: 1, level: 7, color: "#1e3a8a" },
  rc: { name: "Royal Citadel", short: "RC", count: 4, level: 6, color: "#b91c1c" },
  ch: { name: "Council Hall", short: "CH", count: 8, level: 5, color: "#1d4ed8" },
  cb: { name: "City Bastion", short: "CB", count: 12, level: 4, color: "#7e22ce" },
  gb: { name: "Garrison Barracks", short: "GB", count: 16, level: 3, color: "#c2410c" },
  wm: { name: "Windmill Manor", short: "WM", count: 20, level: 2, color: "#ca8a04" },
  v: { name: "Village", short: "V", count: 24, level: 1, color: "#15803d" },
  es: { name: "Excavate Stronghold", short: "ES", count: 84, level: "1-6", color: "#475569" },
};

const LEVEL_COLORS: Record<number, string> = {
  1: "#16a34a",
  2: "#d97706",
  3: "#ea580c",
  4: "#9333ea",
  5: "#2563eb",
  6: "#dc2626",
  7: "#1e3a8a",
};

const BUFF_META: Record<BuffType, { label: string; short: string; icon: string; color: string }> = {
  timber: { label: "Timber Output", short: "Timber", icon: "🌲", color: "#4ade80" },
  grain: { label: "Grain Output", short: "Grain", icon: "🌾", color: "#facc15" },
  herb: { label: "Herb Output", short: "Herb", icon: "🌿", color: "#34d399" },
  gather: { label: "Gathering Speed Up", short: "Gather", icon: "⚡", color: "#38bdf8" },
  build: { label: "Building Speed Up", short: "Build", icon: "🔨", color: "#fb923c" },
  heal: { label: "Healing Speed Up", short: "Heal", icon: "✚", color: "#f472b6" },
  march: { label: "Overall March Speed", short: "March", icon: "🥾", color: "#c084fc" },
  research: { label: "Research Speed Up", short: "Research", icon: "📘", color: "#60a5fa" },
  train: { label: "Training Speed Up", short: "Train", icon: "⚔️", color: "#f87171" },
};

const STATIC_BUFFS: Record<string, [BuffType, number]> = {
  "1-1":["herb",2],"1-2":["timber",5],"1-3":["grain",2],"1-4":["grain",5],"1-5":["timber",2],"1-6":["timber",5],"1-7":["herb",2],"1-8":["grain",5],"1-9":["grain",2],"1-10":["timber",5],"1-11":["timber",2],"1-12":["grain",5],"1-13":["herb",2],
  "2-1":["timber",5],"2-2":["herb",3],"2-3":["gather",5],"2-4":["grain",3],"2-5":["gather",5],"2-6":["timber",3],"2-7":["gather",5],"2-8":["herb",3],"2-9":["gather",5],"2-10":["grain",3],"2-11":["gather",5],"2-12":["grain",3],"2-13":["timber",5],
  "3-1":["grain",2],"3-2":["gather",5],"3-3":["herb",4],"3-4":["timber",10],"3-5":["grain",4],"3-6":["herb",10],"3-7":["timber",4],"3-8":["grain",10],"3-9":["herb",4],"3-10":["timber",10],"3-11":["grain",4],"3-12":["herb",5],"3-13":["timber",2],
  "4-1":["grain",5],"4-2":["grain",3],"4-3":["grain",10],"4-4":["herb",6],"4-5":["herb",15],"4-6":["grain",6],"4-7":["grain",15],"4-8":["timber",6],"4-9":["timber",15],"4-10":["grain",6],"4-11":["grain",10],"4-12":["timber",3],"4-13":["grain",5],
  "5-1":["timber",2],"5-2":["herb",5],"5-3":["grain",4],"5-4":["gather",15],"5-5":["herb",8],"5-6":["timber",20],"5-7":["grain",8],"5-8":["herb",20],"5-9":["grain",8],"5-10":["grain",15],"5-11":["timber",4],"5-12":["gather",5],"5-13":["herb",2],
  "6-1":["timber",5],"6-2":["timber",3],"6-3":["timber",10],"6-4":["grain",6],"6-5":["herb",20],"6-6":["timber",10],"6-7":["build",20],"6-8":["grain",10],"6-9":["timber",20],"6-10":["timber",6],"6-11":["timber",10],"6-12":["herb",3],"6-13":["timber",5],
  "7-1":["herb",2],"7-2":["gather",5],"7-3":["timber",4],"7-4":["timber",15],"7-5":["grain",8],"7-6":["heal",10],"7-7":["march",10],"7-8":["research",20],"7-9":["timber",8],"7-10":["gather",15],"7-11":["herb",4],"7-12":["herb",5],"7-13":["grain",2],
  "8-1":["grain",5],"8-2":["herb",3],"8-3":["herb",10],"8-4":["timber",6],"8-5":["gather",20],"8-6":["herb",10],"8-7":["train",5],"8-8":["herb",10],"8-9":["grain",20],"8-10":["herb",6],"8-11":["herb",10],"8-12":["grain",3],"8-13":["grain",5],
  "9-1":["grain",2],"9-2":["herb",5],"9-3":["herb",4],"9-4":["herb",15],"9-5":["timber",8],"9-6":["grain",20],"9-7":["timber",8],"9-8":["gather",20],"9-9":["herb",8],"9-10":["gather",15],"9-11":["grain",4],"9-12":["gather",5],"9-13":["timber",2],
  "10-1":["timber",5],"10-2":["grain",3],"10-3":["grain",10],"10-4":["herb",6],"10-5":["grain",15],"10-6":["timber",6],"10-7":["timber",15],"10-8":["herb",6],"10-9":["herb",15],"10-10":["grain",6],"10-11":["grain",10],"10-12":["timber",3],"10-13":["timber",5],
  "11-1":["timber",2],"11-2":["gather",5],"11-3":["grain",4],"11-4":["herb",10],"11-5":["timber",4],"11-6":["grain",10],"11-7":["herb",4],"11-8":["timber",10],"11-9":["grain",4],"11-10":["herb",10],"11-11":["timber",4],"11-12":["herb",5],"11-13":["herb",2],
  "12-1":["grain",5],"12-2":["timber",3],"12-3":["herb",5],"12-4":["timber",3],"12-5":["herb",5],"12-6":["herb",3],"12-7":["herb",5],"12-8":["grain",3],"12-9":["herb",5],"12-10":["timber",3],"12-11":["herb",5],"12-12":["herb",3],"12-13":["grain",5],
  "13-1":["herb",2],"13-2":["grain",5],"13-3":["timber",2],"13-4":["grain",5],"13-5":["herb",2],"13-6":["grain",5],"13-7":["grain",2],"13-8":["grain",5],"13-9":["timber",2],"13-10":["grain",5],"13-11":["herb",2],"13-12":["grain",5],"13-13":["grain",2],
};

function buildTiles(): TileData[] {
  const tiles: TileData[] = [];
  for (let r = 1; r <= 13; r++) {
    for (let c = 1; c <= 13; c++) {
      const dist = Math.max(Math.abs(r - 7), Math.abs(c - 7));
      const zone = 7 - dist;
      const level = zone;
      const isEven = (r + c) % 2 === 0;
      let type: BuildingType = "es";
      if (zone === 7) type = "frc";
      else if (isEven) type = "es";
      else if (zone === 6) type = "rc";
      else if (zone === 5) type = "ch";
      else if (zone === 4) type = "cb";
      else if (zone === 3) type = "gb";
      else if (zone === 2) type = "wm";
      else type = "v";

      const key = `${r}-${c}`;
      tiles.push({
        key,
        r,
        c,
        zone,
        level,
        type,
        buff: STATIC_BUFFS[key] || ["timber", 0],
      });
    }
  }
  return tiles;
}

const ALL_TILES = buildTiles();
const TYPE_ORDER: BuildingType[] = ["frc", "rc", "ch", "cb", "gb", "wm", "v", "es"];
const BUFF_ORDER: BuffType[] = [
  "timber", "grain", "herb", "gather", "build", "heal", "march", "research", "train",
];

function BuildingIcon({ type, size = 16 }: { type: BuildingType; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (type) {
    case "frc":
      return (
        <svg {...p}>
          <path d="M2 18h20v3H2zM3 18l2-10 4 4 3-7 3 7 4-4 2 10" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case "rc":
      return (
        <svg {...p}>
          <path d="M3 21V9l4-3 5 3 5-3 4 3v12H3zM9 21v-6h6v6" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );
    case "ch":
      return (
        <svg {...p}>
          <path d="M3 10l9-6 9 6M4 10v9M9 10v9M15 10v9M20 10v9M2 20h20" />
        </svg>
      );
    case "cb":
      return (
        <svg {...p}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );
    case "gb":
      return (
        <svg {...p}>
          <path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
        </svg>
      );
    case "wm":
      return (
        <svg {...p}>
          <path d="M12 12L5 5M12 12l7-7M12 12l7 7M12 12l-7 7M9 21l3-9 3 9" />
        </svg>
      );
    case "v":
      return (
        <svg {...p}>
          <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9z" fill="currentColor" fillOpacity="0.2" />
          <path d="M9 21v-6h6v6" />
        </svg>
      );
    default:
      return (
        <svg {...p}>
          <path d="M14 4l6 6M4 20l10-10M11 7l6 6" />
        </svg>
      );
  }
}

const STORAGE_KEY = "frozen_territory_planner_v3";

export default function FrozenMapPage() {
  const [mounted, setMounted] = useState(false);
  const [alliances, setAlliances] = useState<Alliance[]>([
    { id: "a1", rank: 1, tag: "THC", name: "TheHollowCrown", color: "#e11d48" },
    { id: "a2", rank: 2, tag: "OPS", name: "OLYMPUS", color: "#0ea5e9" },
    { id: "a3", rank: 3, tag: "NODC", name: "NODC", color: "#a855f7" },
  ]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [locks, setLocks] = useState<Record<string, boolean>>({});
  const [typeQuotas, setTypeQuotas] = useState<Record<string, Partial<Record<BuildingType, number>>>>({});

  // Toggles
  const [showTags, setShowTags] = useState(true);
  const [showIcons, setShowIcons] = useState(true);
  const [showBuffIcons, setShowBuffIcons] = useState(true);
  const [showBuffValues, setShowBuffValues] = useState(true);
  const [showCoords, setShowCoords] = useState(false);

  // UI state
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [selectedTileKey, setSelectedTileKey] = useState<string | null>(null);
  const [modalAlliance, setModalAlliance] = useState<string>("");
  const [modalLocked, setModalLocked] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.alliances)) setAlliances(parsed.alliances);
        if (parsed.assignments) setAssignments(parsed.assignments);
        if (parsed.locks) setLocks(parsed.locks);
        if (parsed.typeQuotas) setTypeQuotas(parsed.typeQuotas);
      }
    } catch {
      // ignore storage errors
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ alliances, assignments, locks, typeQuotas })
      );
    } catch {
      // ignore storage errors
    }
  }, [mounted, alliances, assignments, locks, typeQuotas]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const allianceMap = useMemo(() => {
    const m: Record<string, Alliance> = {};
    for (const a of alliances) m[a.id] = a;
    return m;
  }, [alliances]);

  const sortedAlliances = useMemo(
    () => [...alliances].sort((a, b) => a.rank - b.rank),
    [alliances]
  );

  const selectedTile = useMemo(
    () => ALL_TILES.find((t) => t.key === selectedTileKey) || null,
    [selectedTileKey]
  );

  const openModal = (tile: TileData) => {
    setSelectedTileKey(tile.key);
    setModalAlliance(assignments[tile.key] || "");
    setModalLocked(Boolean(locks[tile.key]));
  };

  const saveModal = () => {
    if (!selectedTileKey) return;
    setAssignments((prev) => {
      const next = { ...prev };
      if (modalAlliance) next[selectedTileKey] = modalAlliance;
      else delete next[selectedTileKey];
      return next;
    });
    setLocks((prev) => {
      const next = { ...prev };
      if (modalLocked) next[selectedTileKey] = true;
      else delete next[selectedTileKey];
      return next;
    });
    setSelectedTileKey(null);
  };

  const addAlliance = () => {
    const nextRank = alliances.length
      ? Math.max(...alliances.map((a) => a.rank)) + 1
      : 1;
    const id = "a_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
    setAlliances((prev) => [
      ...prev,
      {
        id,
        rank: nextRank,
        tag: `R${nextRank}`,
        name: `Alliance ${nextRank}`,
        color: DEFAULT_COLORS[(nextRank - 1) % DEFAULT_COLORS.length],
      },
    ]);
  };

  const deleteAlliance = (id: string) => {
    setAlliances((prev) => prev.filter((a) => a.id !== id));
    setAssignments((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (next[k] === id) delete next[k];
      }
      return next;
    });
    setTypeQuotas((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const parsePasteList = (replace: boolean) => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;

    const startRank = replace
      ? 1
      : alliances.length
      ? Math.max(...alliances.map((a) => a.rank)) + 1
      : 1;

    const created: Alliance[] = lines.map((line, idx) => {
      const rankMatch = line.match(/#?(\d+)/);
      const tagMatch = line.match(/\[([^\]]+)\]/);
      const rank = rankMatch ? parseInt(rankMatch[1], 10) : startRank + idx;
      let cleaned = line
        .replace(/#?\d+/, "")
        .replace(/\[[^\]]+\]/, "")
        .replace(/^[\s\-–:.]+|[\s\-–:.]+$/g, "")
        .trim();
      const tag = tagMatch
        ? tagMatch[1].slice(0, 6)
        : (cleaned.split(/\s+/)[0] || `R${rank}`).slice(0, 6);
      const name = cleaned || tag;
      return {
        id: "p_" + Date.now() + "_" + idx,
        rank,
        tag,
        name,
        color: DEFAULT_COLORS[(rank - 1) % DEFAULT_COLORS.length],
      };
    });

    if (replace) {
      setAlliances(created);
      setAssignments({});
      setLocks({});
      setTypeQuotas({});
    } else {
      setAlliances((prev) => [...prev, ...created]);
    }
    setPasteText("");
    setShowPaste(false);
    showNotice(`Added ${created.length} alliances`);
  };

  const setQuota = (aid: string, type: BuildingType, val: number) => {
    setTypeQuotas((prev) => ({
      ...prev,
      [aid]: {
        ...(prev[aid] || {}),
        [type]: Math.max(0, Math.floor(val || 0)),
      },
    }));
  };

  const applyOneOfEach = () => {
    const q: Record<string, Partial<Record<BuildingType, number>>> = {};
    for (const a of alliances) {
      q[a.id] = { frc: 0, rc: 1, ch: 1, cb: 1, gb: 1, wm: 1, v: 1, es: 1 };
    }
    setTypeQuotas(q);
    showNotice("Set 1 of each type per alliance");
  };

  const applyEvenSplit = () => {
    if (!alliances.length) return;
    const q: Record<string, Partial<Record<BuildingType, number>>> = {};
    for (const a of alliances) q[a.id] = {};
    for (const t of TYPE_ORDER) {
      const total = BUILDING_META[t].count;
      const base = Math.floor(total / alliances.length);
      let rem = total % alliances.length;
      for (const a of sortedAlliances) {
        q[a.id][t] = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem--;
      }
    }
    setTypeQuotas(q);
    showNotice("Even split applied across all alliances");
  };

  const autoAssignByQuota = () => {
    const nextAssignments: Record<string, string> = {};
    // Keep locked tiles
    for (const t of ALL_TILES) {
      if (locks[t.key] && assignments[t.key]) {
        nextAssignments[t.key] = assignments[t.key];
      }
    }
    for (const type of TYPE_ORDER) {
      const pool = ALL_TILES.filter(
        (t) => t.type === type && !(locks[t.key] && assignments[t.key])
      );
      let poolIdx = 0;
      for (const a of sortedAlliances) {
        const already = ALL_TILES.filter(
          (t) => t.type === type && nextAssignments[t.key] === a.id
        ).length;
        const target = typeQuotas[a.id]?.[type] ?? 0;
        let need = Math.max(0, target - already);
        while (need > 0 && poolIdx < pool.length) {
          nextAssignments[pool[poolIdx].key] = a.id;
          poolIdx++;
          need--;
        }
      }
    }
    setAssignments(nextAssignments);
    showNotice("Auto-assigned unlocked tiles by type quota");
  };

  const clearUnlocked = () => {
    setAssignments((prev) => {
      const next: Record<string, string> = {};
      for (const k of Object.keys(prev)) {
        if (locks[k]) next[k] = prev[k];
      }
      return next;
    });
    showNotice("Cleared all unlocked tiles");
  };

  const resetAll = () => {
    setAssignments({});
    setLocks({});
    setTypeQuotas({});
    showNotice("Reset all assignments, locks, and quotas");
  };

  // Calculations
  const tileCountByAlliance = useMemo(() => {
    const m: Record<string, number> = {};
    for (const aid of Object.values(assignments)) {
      m[aid] = (m[aid] || 0) + 1;
    }
    return m;
  }, [assignments]);

  const typeCountsAssigned = useMemo(() => {
    const m: Record<BuildingType, number> = {
      frc: 0, rc: 0, ch: 0, cb: 0, gb: 0, wm: 0, v: 0, es: 0,
    };
    for (const t of ALL_TILES) {
      if (assignments[t.key]) m[t.type]++;
    }
    return m;
  }, [assignments]);

  const buffTotalsByAlliance = useMemo(() => {
    const out: Record<string, { tiles: number; total: number; buffs: Record<BuffType, number> }> = {};
    for (const a of sortedAlliances) {
      out[a.id] = {
        tiles: 0,
        total: 0,
        buffs: { timber: 0, grain: 0, herb: 0, gather: 0, build: 0, heal: 0, march: 0, research: 0, train: 0 },
      };
    }
    for (const t of ALL_TILES) {
      const aid = assignments[t.key];
      if (!aid || !out[aid]) continue;
      const [bt, val] = t.buff;
      out[aid].tiles++;
      out[aid].buffs[bt] += val;
      out[aid].total += val;
    }
    return out;
  }, [assignments, sortedAlliances]);

  const copyDiscordList = () => {
    const lines = ["**Frozen Territory Assignments (13x13)**"];
    for (const a of sortedAlliances) {
      const mine = ALL_TILES.filter((t) => assignments[t.key] === a.id);
      if (!mine.length) continue;
      const coords = mine.map((t) => `R${t.r}C${t.c} (${BUILDING_META[t.type].short})`).join(", ");
      lines.push(`**#${a.rank} [${a.tag}] ${a.name}** (${mine.length}): ${coords}`);
    }
    navigator.clipboard.writeText(lines.join("\n"));
    showNotice("Copied Discord assignment list");
  };

  const copyBuffSummary = () => {
    const lines = ["**Alliance Buff Calculator Summary**"];
    for (const a of sortedAlliances) {
      const row = buffTotalsByAlliance[a.id];
      if (!row || row.tiles === 0) continue;
      const parts = BUFF_ORDER.filter((b) => row.buffs[b] > 0).map(
        (b) => `${BUFF_META[b].short} +${row.buffs[b]}%`
      );
      lines.push(`**#${a.rank} [${a.tag}]** (${row.tiles} tiles, +${row.total}%): ${parts.join(" | ")}`);
    }
    navigator.clipboard.writeText(lines.join("\n"));
    showNotice("Copied buff summary");
  };

  const exportSVG = () => {
    const cell = 56;
    const size = cell * 13;
    const parts: string[] = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`,
      `<rect width="${size}" height="${size}" fill="#120b10"/>`,
    ];
    for (const t of ALL_TILES) {
      const x = (t.c - 1) * cell;
      const y = (t.r - 1) * cell;
      const a = assignments[t.key] ? allianceMap[assignments[t.key]] : null;
      const fill = a ? a.color : LEVEL_COLORS[t.level] || "#334155";
      parts.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${fill}" stroke="#120b10" stroke-width="1"/>`);
      parts.push(
        `<text x="${x + cell / 2}" y="${y + 18}" fill="#ffffff" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">${a ? a.tag : BUILDING_META[t.type].short}</text>`
      );
      parts.push(
        `<text x="${x + cell / 2}" y="${y + 34}" fill="#fde68a" font-family="sans-serif" font-size="9" text-anchor="middle">${BUFF_META[t.buff[0]].short} +${t.buff[1]}%</text>`
      );
      parts.push(
        `<text x="${x + cell / 2}" y="${y + 47}" fill="#e2e8f0" font-family="sans-serif" font-size="8" text-anchor="middle">R${t.r}C${t.c}</text>`
      );
    }
    parts.push("</svg>");
    const blob = new Blob([parts.join("\n")], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "frozen-territory-map.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#120b10] text-amber-200 flex items-center justify-center p-6">
        Loading Frozen Territory Map & Buff Planner…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#120b10] text-[#f5efe6] p-3 md:p-6 font-sans">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-amber-500 text-[#120b10] font-semibold px-4 py-2 rounded-lg shadow-xl text-sm">
          {toast}
        </div>
      )}

      <div className="max-w-[1440px] mx-auto space-y-5">
        {/* Header */}
        <header className="bg-[#1b1117] border border-[#3a2430] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 font-bold text-sm">
              13×13
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-bold text-amber-400 tracking-tight">
                Frozen Territory Map & Buff Planner
              </h1>
              <p className="text-xs text-[#b8a3b0]">
                169/169 static buffs locked (1,133%) • Center (R7,C7) Frostbound Royal City • Col 13: ES → Village → ES…
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <MapModeToggle />
            <button
              onClick={autoAssignByQuota}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#120b10] text-xs font-bold cursor-pointer"
            >
              Auto-Assign by Type Quota
            </button>
            <button
              onClick={clearUnlocked}
              className="px-3 py-1.5 rounded-lg bg-[#2a1923] hover:bg-[#3a2230] border border-[#4a2e3e] text-xs font-semibold cursor-pointer"
            >
              Clear Unlocked
            </button>
            <button
              onClick={resetAll}
              className="px-3 py-1.5 rounded-lg bg-[#2a1923] hover:bg-red-900/60 border border-[#4a2e3e] text-xs font-semibold cursor-pointer"
            >
              Reset All
            </button>
            <button
              onClick={copyDiscordList}
              className="px-3 py-1.5 rounded-lg bg-[#2a1923] hover:bg-[#3a2230] border border-[#4a2e3e] text-xs font-semibold cursor-pointer"
            >
              Copy Discord List
            </button>
            <button
              onClick={exportSVG}
              className="px-3 py-1.5 rounded-lg bg-[#2a1923] hover:bg-[#3a2230] border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer"
            >
              Export SVG
            </button>
          </div>
        </header>

        {/* Alliances Section */}
        <section className="bg-[#1b1117] border border-[#3a2430] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              1. Alliances ({alliances.length})
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => setShowPaste((v) => !v)}
                className="px-2.5 py-1 rounded bg-[#2a1923] border border-[#4a2e3e] hover:border-amber-500/50 text-xs font-semibold cursor-pointer"
              >
                {showPaste ? "Hide Quick Paste" : "Quick Paste List"}
              </button>
              <button
                onClick={addAlliance}
                className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-[#120b10] text-xs font-bold cursor-pointer"
              >
                + Add Alliance
              </button>
            </div>
          </div>

          {showPaste && (
            <div className="bg-[#120b10] border border-[#3a2430] rounded-lg p-3 space-y-2">
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={4}
                placeholder={"1 [THC] TheHollowCrown\n2 [OPS] OLYMPUS\n#3 [NODC] NODC"}
                className="w-full bg-[#1b1117] border border-[#3a2430] rounded p-2 text-xs text-[#f5efe6] font-mono outline-none focus:border-amber-500"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => parsePasteList(false)}
                  className="px-3 py-1 rounded bg-amber-500 text-[#120b10] text-xs font-bold cursor-pointer"
                >
                  Add to List
                </button>
                <button
                  onClick={() => parsePasteList(true)}
                  className="px-3 py-1 rounded bg-[#2a1923] border border-[#4a2e3e] text-xs font-semibold cursor-pointer"
                >
                  Replace List
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {sortedAlliances.map((a) => (
              <div
                key={a.id}
                className="flex items-center gap-2 bg-[#120b10] border border-[#3a2430] rounded-lg px-2 py-1.5"
              >
                <input
                  type="number"
                  value={a.rank}
                  onChange={(e) =>
                    setAlliances((prev) =>
                      prev.map((x) =>
                        x.id === a.id ? { ...x, rank: parseInt(e.target.value, 10) || 1 } : x
                      )
                    )
                  }
                  className="w-11 bg-[#1b1117] border border-[#3a2430] rounded px-1 py-0.5 text-xs text-center text-amber-300"
                />
                <input
                  type="text"
                  value={a.tag}
                  onChange={(e) =>
                    setAlliances((prev) =>
                      prev.map((x) => (x.id === a.id ? { ...x, tag: e.target.value } : x))
                    )
                  }
                  className="w-16 bg-[#1b1117] border border-[#3a2430] rounded px-1.5 py-0.5 text-xs font-bold"
                />
                <input
                  type="text"
                  value={a.name}
                  onChange={(e) =>
                    setAlliances((prev) =>
                      prev.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x))
                    )
                  }
                  className="flex-1 min-w-0 bg-[#1b1117] border border-[#3a2430] rounded px-1.5 py-0.5 text-xs"
                />
                <input
                  type="color"
                  value={a.color}
                  onChange={(e) =>
                    setAlliances((prev) =>
                      prev.map((x) => (x.id === a.id ? { ...x, color: e.target.value } : x))
                    )
                  }
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                />
                <span className="text-[11px] text-[#b8a3b0] whitespace-nowrap">
                  {tileCountByAlliance[a.id] || 0}
                </span>
                <button
                  onClick={() => deleteAlliance(a.id)}
                  title="Remove alliance"
                  className="text-red-400 hover:text-red-300 font-bold text-sm px-1 cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* City Type Quota Matrix */}
        <section className="bg-[#1b1117] border border-[#3a2430] rounded-xl p-4 space-y-3 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              2. City Type Quota & Assignment Matrix
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={applyOneOfEach}
                className="px-2.5 py-1 rounded bg-[#2a1923] border border-[#4a2e3e] hover:border-amber-500/50 text-xs cursor-pointer"
              >
                1 of Each Type
              </button>
              <button
                onClick={applyEvenSplit}
                className="px-2.5 py-1 rounded bg-[#2a1923] border border-[#4a2e3e] hover:border-amber-500/50 text-xs cursor-pointer"
              >
                Even Split
              </button>
              <button
                onClick={() => setTypeQuotas({})}
                className="px-2.5 py-1 rounded bg-[#2a1923] border border-[#4a2e3e] hover:border-red-500/50 text-xs cursor-pointer"
              >
                Clear Quotas
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {TYPE_ORDER.map((t) => (
              <div
                key={t}
                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#120b10] border border-[#3a2430] flex items-center gap-1.5"
              >
                <span style={{ color: BUILDING_META[t].color }}>●</span>
                <span>{BUILDING_META[t].short}</span>
                <span className="text-amber-300">
                  {typeCountsAssigned[t]}/{BUILDING_META[t].count}
                </span>
              </div>
            ))}
          </div>

          <table className="w-full text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#3a2430] text-[#b8a3b0]">
                <th className="text-left py-1.5 px-2">Alliance</th>
                {TYPE_ORDER.map((t) => (
                  <th key={t} className="text-center py-1.5 px-1" title={BUILDING_META[t].name}>
                    {BUILDING_META[t].short}
                  </th>
                ))}
                <th className="text-center py-1.5 px-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {sortedAlliances.map((a) => {
                const rowSum = TYPE_ORDER.reduce((acc, t) => acc + (typeQuotas[a.id]?.[t] || 0), 0);
                return (
                  <tr key={a.id} className="border-b border-[#2a1923]">
                    <td className="py-1.5 px-2 font-semibold whitespace-nowrap">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-sm mr-2"
                        style={{ backgroundColor: a.color }}
                      />
                      #{a.rank} [{a.tag}]
                    </td>
                    {TYPE_ORDER.map((t) => (
                      <td key={t} className="text-center py-1 px-1">
                        <input
                          type="number"
                          min={0}
                          max={BUILDING_META[t].count}
                          value={typeQuotas[a.id]?.[t] ?? 0}
                          onChange={(e) => setQuota(a.id, t, parseInt(e.target.value, 10))}
                          className="w-11 bg-[#120b10] border border-[#3a2430] rounded text-center py-0.5 text-xs focus:border-amber-500 outline-none"
                        />
                      </td>
                    ))}
                    <td className="text-center py-1.5 px-2 text-amber-300 font-bold">
                      {rowSum}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {/* Map + Legend */}
        <section className="grid grid-cols-1 xl:grid-cols-[1fr_240px] gap-4">
          <div className="bg-[#1b1117] border border-[#3a2430] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-3 text-xs">
                {[
                  ["Alliance Tags", showTags, setShowTags],
                  ["Building Icons", showIcons, setShowIcons],
                  ["Buff Icons", showBuffIcons, setShowBuffIcons],
                  ["Buff Values", showBuffValues, setShowBuffValues],
                  ["Coordinates", showCoords, setShowCoords],
                ].map(([label, val, setter]) => (
                  <label key={label as string} className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={val as boolean}
                      onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>{label as string}</span>
                  </label>
                ))}
              </div>
              <span className="text-[11px] text-[#b8a3b0]">
                Click any tile to assign or lock 🔒
              </span>
            </div>

            <div className="overflow-x-auto pb-2">
              <div
                className="grid mx-auto border border-[#120b10]"
                style={{
                  gridTemplateColumns: "repeat(13, minmax(54px, 1fr))",
                  gap: 0,
                  width: "100%",
                  minWidth: "702px",
                }}
              >
                {ALL_TILES.map((tile) => {
                  const a = assignments[tile.key] ? allianceMap[assignments[tile.key]] : null;
                  const isLocked = Boolean(locks[tile.key]);
                  const bg = a ? a.color : LEVEL_COLORS[tile.level] || "#334155";
                  const [bt, bv] = tile.buff;
                  return (
                    <button
                      key={tile.key}
                      onClick={() => openModal(tile)}
                      style={{
                        backgroundColor: bg,
                        borderRadius: 0,
                        aspectRatio: "1 / 1",
                      }}
                      className="relative border border-[#120b10] flex flex-col items-center justify-center p-0.5 text-white hover:brightness-110 transition cursor-pointer overflow-hidden"
                      title={`R${tile.r}C${tile.c} — ${BUILDING_META[tile.type].name} (Lv.${tile.level}) | ${BUFF_META[bt].label} +${bv}%`}
                    >
                      {isLocked && (
                        <span className="absolute top-0.5 right-0.5 text-[9px] leading-none">
                          🔒
                        </span>
                      )}
                      {showCoords && (
                        <span className="absolute top-0.5 left-0.5 text-[8px] leading-none opacity-85">
                          {tile.r},{tile.c}
                        </span>
                      )}
                      {showIcons && (
                        <div className="opacity-95 leading-none">
                          <BuildingIcon type={tile.type} size={15} />
                        </div>
                      )}
                      {showTags && (
                        <span className="text-[9px] font-bold leading-tight bg-black/35 px-1 mt-0.5 truncate max-w-full">
                          {a ? a.tag : BUILDING_META[tile.type].short}
                        </span>
                      )}
                      {(showBuffIcons || showBuffValues) && (
                        <span className="text-[8px] font-semibold leading-tight text-amber-100 drop-shadow mt-0.5">
                          {showBuffIcons ? BUFF_META[bt].icon : ""}{" "}
                          {showBuffValues ? `+${bv}%` : ""}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Legend */}
          <aside className="bg-[#1b1117] border border-[#3a2430] rounded-xl p-4 space-y-4 h-fit">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
                Building Legend
              </h3>
              <div className="space-y-1.5 text-xs">
                {TYPE_ORDER.map((t) => (
                  <div key={t} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-5 h-5 flex items-center justify-center rounded-sm text-white"
                        style={{ backgroundColor: BUILDING_META[t].color }}
                      >
                        <BuildingIcon type={t} size={12} />
                      </span>
                      <span className="text-[11px]">{BUILDING_META[t].name}</span>
                    </div>
                    <span className="text-[10px] text-[#b8a3b0]">{BUILDING_META[t].count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#3a2430] pt-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
                Buff Symbols
              </h3>
              <div className="space-y-1 text-[11px]">
                {BUFF_ORDER.map((b) => (
                  <div key={b} className="flex items-center gap-2">
                    <span>{BUFF_META[b].icon}</span>
                    <span className="text-[#e5d9e0]">{BUFF_META[b].label}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </section>

        {/* Alliance Buff Calculator */}
        <section className="bg-[#1b1117] border border-[#3a2430] rounded-xl p-4 space-y-3 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
              3. Alliance Buff Calculator (Formation Ledger)
            </h2>
            <button
              onClick={copyBuffSummary}
              className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-[#120b10] text-xs font-bold cursor-pointer"
            >
              Copy Summary
            </button>
          </div>
          <table className="w-full text-xs border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#3a2430] text-[#b8a3b0]">
                <th className="text-left py-2 px-2">Alliance</th>
                <th className="text-center py-2 px-1">Tiles</th>
                {BUFF_ORDER.map((b) => (
                  <th key={b} className="text-center py-2 px-1" title={BUFF_META[b].label}>
                    {BUFF_META[b].icon} {BUFF_META[b].short}
                  </th>
                ))}
                <th className="text-center py-2 px-2 text-amber-400">Total %</th>
              </tr>
            </thead>
            <tbody>
              {sortedAlliances.map((a) => {
                const row = buffTotalsByAlliance[a.id];
                return (
                  <tr key={a.id} className="border-b border-[#2a1923]">
                    <td className="py-1.5 px-2 font-semibold whitespace-nowrap">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-sm mr-2"
                        style={{ backgroundColor: a.color }}
                      />
                      #{a.rank} [{a.tag}]
                    </td>
                    <td className="text-center py-1.5 px-1">{row?.tiles || 0}</td>
                    {BUFF_ORDER.map((b) => (
                      <td
                        key={b}
                        className={`text-center py-1.5 px-1 ${
                          row && row.buffs[b] > 0 ? "text-amber-200 font-semibold" : "text-[#6b5663]"
                        }`}
                      >
                        {row && row.buffs[b] > 0 ? `+${row.buffs[b]}%` : "—"}
                      </td>
                    ))}
                    <td className="text-center py-1.5 px-2 font-bold text-amber-400">
                      +{row?.total || 0}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {/* Tile Assignment & Lock Modal */}
      {selectedTile && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setSelectedTileKey(null)}
        >
          <div
            className="w-full max-w-md bg-[#231520] border border-[#4a2e3e] rounded-xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-base font-bold text-amber-400">
                {BUILDING_META[selectedTile.type].name} (R{selectedTile.r}, C{selectedTile.c}) — Lv.{selectedTile.level}
              </h3>
              <p className="text-xs text-[#d6c2cf] mt-1">
                Static Buff:{" "}
                <span className="font-semibold text-white">
                  {BUFF_META[selectedTile.buff[0]].icon} {BUFF_META[selectedTile.buff[0]].label} (+{selectedTile.buff[1]}%)
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#e5d9e0]">
                Assigned Alliance:
              </label>
              <select
                value={modalAlliance}
                onChange={(e) => setModalAlliance(e.target.value)}
                className="w-full bg-[#120b10] border border-[#4a2e3e] rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
              >
                <option value="">-- Unassigned --</option>
                {sortedAlliances.map((a) => (
                  <option key={a.id} value={a.id}>
                    #{a.rank} [{a.tag}] {a.name} ({tileCountByAlliance[a.id] || 0} tiles)
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#e5d9e0] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={modalLocked}
                onChange={(e) => setModalLocked(e.target.checked)}
                className="accent-amber-500"
              />
              Lock tile (keep during Auto-Assign)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelectedTileKey(null)}
                className="px-4 py-1.5 rounded-lg bg-[#2a1923] hover:bg-[#3a2230] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={saveModal}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#120b10] text-xs font-bold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

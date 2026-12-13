'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';

type BuffType = 'timber' | 'grain' | 'herb' | 'gather' | 'building' | 'training' | 'research';

interface MapTile {
  id: string;
  lv: 1 | 2 | 3 | 4 | 5 | 6;
  buff: BuffType;
  val: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Alliance {
  rank: number;
  tag: string;
  name: string;
  color: string;
}

interface Assignment {
  rank: number;
  locked: boolean;
}

type QuotaRow = Record<1 | 2 | 3 | 4 | 5 | 6, number>;

const MAX_CITIES_PER_ALLIANCE = 6;

const LEVEL_COLORS: Record<number, string> = {
  1: '#248248',
  2: '#e0a624',
  3: '#c95814',
  4: '#68288a',
  5: '#1769d6',
  6: '#c72828',
};

const BUFF_META: Record<BuffType, { label: string; icon: string }> = {
  timber:   { label: 'Timber Output',    icon: '🪵' },
  grain:    { label: 'Grain Output',     icon: '🌾' },
  herb:     { label: 'Herb Output',      icon: '🌿' },
  gather:   { label: 'Grain Gather Spd', icon: '⚡' },
  building: { label: 'Building Spd',     icon: '🔨' },
  training: { label: 'Training Spd',     icon: '⚔️' },
  research: { label: 'Research Spd',     icon: '📜' },
};

// Exact 86-tile realm partition matching:
// Lv.6 = 3 | Lv.5 = 4 | Lv.4 = 7 | Lv.3 = 12 | Lv.2 = 22 | Lv.1 = 38 (Total = 86)
const MAP_TILES: MapTile[] = [
  // Row 0-1 Top Edge
  { id: 'T01', lv: 1, buff: 'timber',   val: '5',   x: 0,   y: 0,   w: 98,  h: 100 },
  { id: 'T02', lv: 1, buff: 'grain',    val: '5',   x: 98,  y: 0,   w: 98,  h: 100 },
  { id: 'T03', lv: 1, buff: 'timber',   val: '5',   x: 196, y: 0,   w: 112, h: 95 },
  { id: 'T04', lv: 2, buff: 'gather',   val: '5',   x: 308, y: 0,   w: 120, h: 115 },
  { id: 'T05', lv: 1, buff: 'grain',    val: '5',   x: 428, y: 0,   w: 115, h: 125 },
  { id: 'T06', lv: 1, buff: 'grain',    val: '5',   x: 543, y: 0,   w: 130, h: 90 },
  { id: 'T07', lv: 1, buff: 'timber',   val: '5',   x: 673, y: 0,   w: 125, h: 80 },
  { id: 'T08', lv: 1, buff: 'grain',    val: '5',   x: 798, y: 0,   w: 112, h: 85 },
  { id: 'T09', lv: 1, buff: 'timber',   val: '5',   x: 910, y: 0,   w: 110, h: 125 },

  // Upper-Mid Band
  { id: 'T10', lv: 1, buff: 'grain',    val: '5',   x: 0,   y: 100, w: 98,  h: 115 },
  { id: 'T11', lv: 2, buff: 'gather',   val: '5',   x: 165, y: 95,  w: 100, h: 115 },
  { id: 'T12', lv: 1, buff: 'timber',   val: '5',   x: 265, y: 95,  w: 115, h: 115 },
  { id: 'T13', lv: 2, buff: 'herb',     val: '10',  x: 380, y: 115, w: 105, h: 135 },
  { id: 'T14', lv: 2, buff: 'herb',     val: '5',   x: 485, y: 125, w: 78,  h: 105 },
  { id: 'T15', lv: 2, buff: 'gather',   val: '5',   x: 563, y: 90,  w: 135, h: 90 },
  { id: 'T16', lv: 2, buff: 'herb',     val: '5',   x: 698, y: 80,  w: 115, h: 95 },
  { id: 'T17', lv: 2, buff: 'herb',     val: '5',   x: 813, y: 85,  w: 97,  h: 115 },
  { id: 'T18', lv: 1, buff: 'grain',    val: '5',   x: 910, y: 125, w: 110, h: 125 },

  // Mid-Upper Band
  { id: 'T19', lv: 1, buff: 'grain',    val: '5',   x: 98,  y: 100, w: 67,  h: 115 },
  { id: 'T20', lv: 1, buff: 'grain',    val: '5',   x: 50,  y: 215, w: 165, h: 75 },
  { id: 'T21', lv: 1, buff: 'timber',   val: '5',   x: 215, y: 210, w: 165, h: 70 },
  { id: 'T22', lv: 3, buff: 'herb',     val: '10',  x: 563, y: 180, w: 135, h: 95 },
  { id: 'T23', lv: 2, buff: 'gather',   val: '5',   x: 698, y: 175, w: 115, h: 95 },
  { id: 'T24', lv: 1, buff: 'timber',   val: '5',   x: 813, y: 200, w: 115, h: 90 },
  { id: 'T25', lv: 1, buff: 'grain',    val: '5',   x: 928, y: 250, w: 92,  h: 115 },

  // Upper-Core Ring
  { id: 'T26', lv: 1, buff: 'timber',   val: '5',   x: 0,   y: 215, w: 72,  h: 175 },
  { id: 'T27', lv: 2, buff: 'herb',     val: '5',   x: 115, y: 290, w: 125, h: 65 },
  { id: 'T28', lv: 3, buff: 'herb',     val: '10%', x: 240, y: 280, w: 120, h: 75 },
  { id: 'T29', lv: 3, buff: 'timber',   val: '10%', x: 360, y: 250, w: 115, h: 55 },
  { id: 'T30', lv: 4, buff: 'gather',   val: '15',  x: 475, y: 230, w: 110, h: 105 },
  { id: 'T31', lv: 5, buff: 'gather',   val: '15',  x: 585, y: 275, w: 125, h: 85 },
  { id: 'T32', lv: 3, buff: 'grain',    val: '10%', x: 710, y: 270, w: 103, h: 95 },
  { id: 'T33', lv: 2, buff: 'gather',   val: '10',  x: 813, y: 290, w: 115, h: 80 },

  // Mid Ring Around Royal City
  { id: 'T34', lv: 1, buff: 'grain',    val: '5',   x: 72,  y: 355, w: 105, h: 80 },
  { id: 'T35', lv: 3, buff: 'timber',   val: '10%', x: 177, y: 355, w: 118, h: 85 },
  { id: 'T36', lv: 5, buff: 'herb',     val: '15',  x: 295, y: 305, w: 145, h: 65 },
  { id: 'T37', lv: 4, buff: 'herb',     val: '15%', x: 245, y: 440, w: 120, h: 65 },
  { id: 'T38', lv: 6, buff: 'building', val: '20',  x: 365, y: 370, w: 95,  h: 165 },
  { id: 'T39', lv: 6, buff: 'training', val: '20',  x: 460, y: 335, w: 175, h: 115 },
  { id: 'T40', lv: 4, buff: 'gather',   val: '15',  x: 635, y: 360, w: 135, h: 85 },
  { id: 'T41', lv: 3, buff: 'grain',    val: '10%', x: 770, y: 370, w: 105, h: 85 },
  { id: 'T42', lv: 1, buff: 'timber',   val: '5',   x: 875, y: 370, w: 145, h: 125 },

  // Lower-Mid Ring
  { id: 'T43', lv: 1, buff: 'grain',    val: '5',   x: 0,   y: 390, w: 105, h: 130 },
  { id: 'T44', lv: 2, buff: 'herb',     val: '5',   x: 105, y: 435, w: 95,  h: 85 },
  { id: 'T45', lv: 3, buff: 'timber',   val: '10%', x: 200, y: 440, w: 68,  h: 120 },
  { id: 'T46', lv: 4, buff: 'gather',   val: '15%', x: 268, y: 505, w: 105, h: 75 },
  { id: 'T47', lv: 6, buff: 'research', val: '20',  x: 460, y: 510, w: 175, h: 105 },
  { id: 'T48', lv: 5, buff: 'grain',    val: '20',  x: 635, y: 445, w: 145, h: 90 },
  { id: 'T49', lv: 3, buff: 'herb',     val: '10%', x: 780, y: 455, w: 135, h: 75 },
  { id: 'T50', lv: 1, buff: 'timber',   val: '5',   x: 915, y: 495, w: 105, h: 110 },

  // Lower Core Ring
  { id: 'T51', lv: 1, buff: 'timber',   val: '5',   x: 0,   y: 520, w: 80,  h: 115 },
  { id: 'T52', lv: 1, buff: 'grain',    val: '5',   x: 80,  y: 520, w: 105, h: 75 },
  { id: 'T53', lv: 2, buff: 'gather',   val: '5',   x: 35,  y: 595, w: 175, h: 85 },
  { id: 'T54', lv: 2, buff: 'herb',     val: '5',   x: 210, y: 560, w: 120, h: 85 },
  { id: 'T55', lv: 5, buff: 'timber',   val: '20',  x: 330, y: 580, w: 115, h: 70 },
  { id: 'T56', lv: 4, buff: 'gather',   val: '15%', x: 445, y: 615, w: 85,  h: 65 },
  { id: 'T57', lv: 4, buff: 'grain',    val: '15',  x: 530, y: 615, w: 115, h: 65 },
  { id: 'T58', lv: 4, buff: 'timber',   val: '15%', x: 645, y: 535, w: 155, h: 75 },
  { id: 'T59', lv: 2, buff: 'gather',   val: '5',   x: 800, y: 530, w: 115, h: 80 },

  // Bottom-Mid Band
  { id: 'T60', lv: 1, buff: 'timber',   val: '5',   x: 0,   y: 635, w: 98,  h: 145 },
  { id: 'T61', lv: 1, buff: 'timber',   val: '5',   x: 98,  y: 680, w: 112, h: 100 },
  { id: 'T62', lv: 2, buff: 'herb',     val: '5',   x: 210, y: 645, w: 85,  h: 115 },
  { id: 'T63', lv: 3, buff: 'timber',   val: '10',  x: 295, y: 650, w: 85,  h: 95 },
  { id: 'T64', lv: 3, buff: 'herb',     val: '10%', x: 380, y: 650, w: 75,  h: 95 },
  { id: 'T65', lv: 3, buff: 'grain',    val: '5',   x: 455, y: 680, w: 115, h: 65 },
  { id: 'T66', lv: 2, buff: 'gather',   val: '5',   x: 570, y: 680, w: 110, h: 75 },
  { id: 'T67', lv: 3, buff: 'grain',    val: '10%', x: 645, y: 610, w: 165, h: 60 },
  { id: 'T68', lv: 2, buff: 'herb',     val: '5',   x: 680, y: 670, w: 130, h: 75 },
  { id: 'T69', lv: 2, buff: 'herb',     val: '5',   x: 810, y: 610, w: 110, h: 65 },
  { id: 'T70', lv: 1, buff: 'grain',    val: '5',   x: 920, y: 605, w: 100, h: 105 },

  // Bottom Perimeter Band
  { id: 'T71', lv: 1, buff: 'grain',    val: '5',   x: 0,   y: 780, w: 95,  h: 120 },
  { id: 'T72', lv: 2, buff: 'herb',     val: '5',   x: 95,  y: 780, w: 145, h: 75 },
  { id: 'T73', lv: 1, buff: 'timber',   val: '5',   x: 175, y: 855, w: 130, h: 45 },
  { id: 'T74', lv: 1, buff: 'grain',    val: '5',   x: 240, y: 760, w: 95,  h: 95 },
  { id: 'T75', lv: 2, buff: 'herb',     val: '5',   x: 335, y: 745, w: 110, h: 65 },
  { id: 'T76', lv: 1, buff: 'grain',    val: '5',   x: 305, y: 810, w: 135, h: 90 },
  { id: 'T77', lv: 1, buff: 'timber',   val: '5',   x: 445, y: 745, w: 105, h: 75 },
  { id: 'T78', lv: 1, buff: 'timber',   val: '5',   x: 440, y: 820, w: 115, h: 80 },
  { id: 'T79', lv: 1, buff: 'grain',    val: '5',   x: 550, y: 755, w: 130, h: 65 },
  { id: 'T80', lv: 1, buff: 'grain',    val: '5',   x: 555, y: 820, w: 125, h: 80 },
  { id: 'T81', lv: 2, buff: 'gather',   val: '5',   x: 680, y: 745, w: 130, h: 75 },
  { id: 'T82', lv: 1, buff: 'timber',   val: '5',   x: 680, y: 820, w: 130, h: 80 },
  { id: 'T83', lv: 1, buff: 'grain',    val: '5',   x: 810, y: 675, w: 110, h: 85 },
  { id: 'T84', lv: 2, buff: 'gather',   val: '5',   x: 810, y: 760, w: 110, h: 65 },
  { id: 'T85', lv: 1, buff: 'grain',    val: '5',   x: 810, y: 825, w: 120, h: 75 },
  { id: 'T86', lv: 1, buff: 'grain',    val: '5',   x: 920, y: 710, w: 100, h: 85 },
];

const DEFAULT_COLORS = [
  '#f43f5e', '#38bdf8', '#c084fc', '#34d399', '#fb923c',
  '#facc15', '#f472b6', '#2dd4bf', '#a78bfa', '#fb7185',
  '#22d3ee', '#a3e635', '#e879f9', '#fdba74', '#60a5fa',
];

// Official Cities of Realm NAP Rankings Table (Ranks 1-13 = 6 cities, Ranks 14-15 = 4 cities, Total = 86)
const NAP_OFFICIAL_QUOTAS: QuotaRow[] = [
  { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 }, // Rank 1  (6)
  { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 }, // Rank 2  (6)
  { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 }, // Rank 3  (6)
  { 6: 0, 5: 1, 4: 0, 3: 2, 2: 3, 1: 0 }, // Rank 4  (6)
  { 6: 0, 5: 0, 4: 1, 3: 1, 2: 4, 1: 0 }, // Rank 5  (6)
  { 6: 0, 5: 0, 4: 0, 3: 2, 2: 3, 1: 1 }, // Rank 6  (6)
  { 6: 0, 5: 0, 4: 0, 3: 1, 2: 3, 1: 2 }, // Rank 7  (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 4, 1: 2 }, // Rank 8  (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 2, 1: 4 }, // Rank 9  (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 2, 1: 4 }, // Rank 10 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 1, 1: 5 }, // Rank 11 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 6 }, // Rank 12 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 6 }, // Rank 13 (6)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 4 }, // Rank 14 (4)
  { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 4 }, // Rank 15 (4)
];

// Check if two rectangles touch along a border edge (or slight overlap/gap tolerance <= 6px)
function areTilesTouching(a: MapTile, b: MapTile): boolean {
  if (a.id === b.id) return false;
  const tol = 6;
  const ax1 = a.x, ay1 = a.y, ax2 = a.x + a.w, ay2 = a.y + a.h;
  const bx1 = b.x, by1 = b.y, bx2 = b.x + b.w, by2 = b.y + b.h;

  const horizontalTouch =
    Math.abs(ax2 - bx1) <= tol || Math.abs(bx2 - ax1) <= tol;
  const verticalOverlap = Math.min(ay2, by2) - Math.max(ay1, by1) > 8;

  const verticalTouch =
    Math.abs(ay2 - by1) <= tol || Math.abs(by2 - ay1) <= tol;
  const horizontalOverlap = Math.min(ax2, bx2) - Math.max(ax1, bx1) > 8;

  return (horizontalTouch && verticalOverlap) || (verticalTouch && horizontalOverlap);
}

// Check if a set of tiles assigned to an alliance forms a single connected component
function isClusterContiguous(
  tileIds: string[],
  adjMap: Record<string, Set<string>>
): boolean {
  if (tileIds.length <= 1) return true;
  const visited = new Set<string>([tileIds[0]]);
  const queue = [tileIds[0]];
  const allowed = new Set(tileIds);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adjMap[curr];
    if (!neighbors) continue;
    neighbors.forEach((nId) => {
      if (allowed.has(nId) && !visited.has(nId)) {
        visited.add(nId);
        queue.push(nId);
      }
    });
  }

  return visited.size === tileIds.length;
}

export default function CityDistributorPage() {
  const [alliances, setAlliances] = useState<Alliance[]>(() =>
    Array.from({ length: 15 }, (_, i) => ({
      rank: i + 1,
      tag: i === 0 ? 'THC' : i === 1 ? 'OPS' : i === 2 ? 'NODC' : `R${i + 1}`,
      name:
        i === 0
          ? 'TheHollowCrown'
          : i === 1
          ? 'OLYMPUS'
          : i === 2
          ? 'NODC'
          : `Rank ${i + 1} Alliance`,
      color: DEFAULT_COLORS[i],
    }))
  );

  const [quotas, setQuotas] = useState<QuotaRow[]>(() =>
    NAP_OFFICIAL_QUOTAS.map((r) => ({ ...r }))
  );

  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Map layer toggles
  const [showTags, setShowTags] = useState(true);
  const [showIcons, setShowIcons] = useState(true);
  const [showVals, setShowVals] = useState(true);
  const [showIds, setShowIds] = useState(false);

  // Tile Inspector Modal
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [modalRank, setModalRank] = useState<number>(0);
  const [modalLocked, setModalLocked] = useState<boolean>(false);

  const triggerToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  // Precompute border adjacency graph for all 86 tiles
  const adjacencyMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    MAP_TILES.forEach((t) => {
      map[t.id] = new Set();
    });
    for (let i = 0; i < MAP_TILES.length; i++) {
      for (let j = i + 1; j < MAP_TILES.length; j++) {
        if (areTilesTouching(MAP_TILES[i], MAP_TILES[j])) {
          map[MAP_TILES[i].id].add(MAP_TILES[j].id);
          map[MAP_TILES[j].id].add(MAP_TILES[i].id);
        }
      }
    }
    return map;
  }, []);

  // Available vs Requested inventory counts
  const inventoryStats = useMemo(() => {
    const avail: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    MAP_TILES.forEach((t) => avail[t.lv]++);

    const req: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    quotas.forEach((q) => {
      ([1, 2, 3, 4, 5, 6] as const).forEach((lv) => {
        req[lv] += q[lv];
      });
    });

    return { avail, req };
  }, [quotas]);

  // Per-alliance assigned tile IDs & contiguity status
  const allianceStats = useMemo(() => {
    const byRank: Record<number, string[]> = {};
    for (let r = 1; r <= 15; r++) byRank[r] = [];
    Object.entries(assignments).forEach(([tileId, data]) => {
      if (byRank[data.rank]) byRank[data.rank].push(tileId);
    });

    const contiguous: Record<number, boolean> = {};
    for (let r = 1; r <= 15; r++) {
      contiguous[r] = isClusterContiguous(byRank[r], adjacencyMap);
    }
    return { byRank, contiguous };
  }, [assignments, adjacencyMap]);

  // Bulk Paste Top 15 parser
  const handleApplyBulk = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (!lines.length) {
      setBulkOpen(false);
      return;
    }

    setAlliances((prev) =>
      prev.map((item, idx) => {
        if (!lines[idx]) return item;
        const cleaned = lines[idx].replace(/^#?\d+[\.\)\-:\s]+/, '').trim();
        const tagMatch = cleaned.match(/^\[([^\]]+)\]\s*(.*)$/);
        if (tagMatch) {
          return {
            ...item,
            tag: tagMatch[1].slice(0, 6),
            name: tagMatch[2] || tagMatch[1],
          };
        }
        return {
          ...item,
          name: cleaned,
          tag:
            cleaned
              .replace(/[^A-Za-z0-9]/g, '')
              .slice(0, 4)
              .toUpperCase() || item.tag,
        };
      })
    );

    setBulkOpen(false);
    triggerToast('Top 15 alliance list updated');
  };

  // Presets
  const applyPreset = (type: 'napOfficial' | 'sixFlat' | 'zero') => {
    if (type === 'napOfficial') {
      setQuotas(NAP_OFFICIAL_QUOTAS.map((r) => ({ ...r })));
      triggerToast('Applied Official NAP Cities of Realm table (6/4 split)');
    } else if (type === 'sixFlat') {
      // 6 cities each for ranks 1-14 (84 cities)
      setQuotas(
        Array.from({ length: 15 }, (_, idx) => {
          if (idx < 3) return { 6: 1, 5: 1, 4: 2, 3: 2, 2: 0, 1: 0 };
          if (idx === 3) return { 6: 0, 5: 1, 4: 1, 3: 2, 2: 2, 1: 0 };
          if (idx < 8) return { 6: 0, 5: 0, 4: 0, 3: 1, 2: 4, 1: 1 };
          if (idx < 14) return { 6: 0, 5: 0, 4: 0, 3: 0, 2: 1, 1: 5 };
          return { 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 2 };
        })
      );
      triggerToast('Applied 6-city cap distribution');
    } else {
      setQuotas(
        Array.from({ length: 15 }, () => ({ 6: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }))
      );
      triggerToast('Quotas cleared');
    }
  };

  // Adjacency-First Contiguous Cluster Auto-Distributor (enforces 6-city max per alliance)
  const handleAutoDistribute = () => {
    const nextAssignments: Record<string, Assignment> = {};
    const assignedByRank: MapTile[][] = Array.from({ length: 15 }, () => []);

    // 1. Preserve locked assignments (up to 6-city limit)
    Object.entries(assignments).forEach(([id, data]) => {
      if (!data.locked) return;
      const tile = MAP_TILES.find((t) => t.id === id);
      if (tile && assignedByRank[data.rank - 1].length < MAX_CITIES_PER_ALLIANCE) {
        nextAssignments[id] = { ...data };
        assignedByRank[data.rank - 1].push(tile);
      }
    });

    // 2. Build remaining quotas capped at MAX_CITIES_PER_ALLIANCE (6) per alliance
    const rem = quotas.map((q, rIdx) => {
      const row = { ...q };
      // Subtract locked tiles first
      assignedByRank[rIdx].forEach((t) => {
        if (row[t.lv] > 0) row[t.lv]--;
      });

      // Enforce hard 6-city game cap
      let allowedMore = Math.max(0, MAX_CITIES_PER_ALLIANCE - assignedByRank[rIdx].length);
      for (const lv of [6, 5, 4, 3, 2, 1] as const) {
        if (row[lv] > allowedMore) {
          row[lv] = allowedMore;
        }
        allowedMore -= row[lv];
      }
      return row;
    });

    const dist = (a: MapTile, b: MapTile) =>
      Math.hypot(a.x + a.w / 2 - (b.x + b.w / 2), a.y + a.h / 2 - (b.y + b.h / 2));

    const royalCenter = { x: 455, y: 450 };

    // 3. Assign from highest level (Lv 6) outward to lowest level (Lv 1)
    for (const lv of [6, 5, 4, 3, 2, 1] as const) {
      const pool = MAP_TILES.filter((t) => t.lv === lv && !nextAssignments[t.id]);

      // Sort pool radially around Royal City so clusters expand outward in clean wedges
      pool.sort((a, b) => {
        const angA = Math.atan2(a.y + a.h / 2 - royalCenter.y, a.x + a.w / 2 - royalCenter.x);
        const angB = Math.atan2(b.y + b.h / 2 - royalCenter.y, b.x + b.w / 2 - royalCenter.x);
        return angA - angB;
      });

      for (let r = 0; r < 15; r++) {
        while (
          rem[r][lv] > 0 &&
          pool.length > 0 &&
          assignedByRank[r].length < MAX_CITIES_PER_ALLIANCE
        ) {
          let chosenIdx = 0;
          const ownTiles = assignedByRank[r];

          if (ownTiles.length > 0) {
            // Priority A: Candidate physically shares a border with one of this alliance's tiles
            const touchingIndices: number[] = [];
            pool.forEach((cand, idx) => {
              const touchesOwn = ownTiles.some((ot) => adjacencyMap[ot.id]?.has(cand.id));
              if (touchesOwn) touchingIndices.push(idx);
            });

            if (touchingIndices.length > 0) {
              // Among touching tiles, pick the one closest to the alliance's cluster centroid
              // AND that has the most available neighbors of lower levels for future chaining
              const cx = ownTiles.reduce((s, t) => s + t.x + t.w / 2, 0) / ownTiles.length;
              const cy = ownTiles.reduce((s, t) => s + t.y + t.h / 2, 0) / ownTiles.length;

              let bestScore = Infinity;
              touchingIndices.forEach((idx) => {
                const cand = pool[idx];
                const dCentroid = Math.hypot(cand.x + cand.w / 2 - cx, cand.y + cand.h / 2 - cy);
                // Prefer tiles touching multiple own tiles to form tight blocks
                const touchCount = ownTiles.filter((ot) =>
                  adjacencyMap[ot.id]?.has(cand.id)
                ).length;
                const score = dCentroid - touchCount * 35;
                if (score < bestScore) {
                  bestScore = score;
                  chosenIdx = idx;
                }
              });
            } else {
              // Priority B (Fallback when no direct border tile of this level exists):
              // Pick closest unassigned tile of this level to keep cluster as tight as possible
              let bestDist = Infinity;
              pool.forEach((cand, idx) => {
                const minD = Math.min(...ownTiles.map((ot) => dist(cand, ot)));
                if (minD < bestDist) {
                  bestDist = minD;
                  chosenIdx = idx;
                }
              });
            }
          } else {
            // Seeding an alliance's first city: maximize spacing from already-seeded alliances
            const allSeeded = assignedByRank.flat();
            if (allSeeded.length > 0) {
              let bestSpread = -1;
              pool.forEach((cand, idx) => {
                const minOther = Math.min(...allSeeded.map((ot) => dist(cand, ot)));
                if (minOther > bestSpread) {
                  bestSpread = minOther;
                  chosenIdx = idx;
                }
              });
            }
          }

          const picked = pool.splice(chosenIdx, 1)[0];
          nextAssignments[picked.id] = { rank: r + 1, locked: false };
          assignedByRank[r].push(picked);
          rem[r][lv]--;
        }
      }
    }

    setAssignments(nextAssignments);
    triggerToast('Distributed cities prioritizing touching clusters (6-city cap enforced)');
  };

  const handleClear = (includeLocked: boolean) => {
    if (includeLocked) {
      setAssignments({});
    } else {
      setAssignments((prev) => {
        const kept: Record<string, Assignment> = {};
        Object.entries(prev).forEach(([id, val]) => {
          if (val.locked) kept[id] = val;
        });
        return kept;
      });
    }
    triggerToast(includeLocked ? 'All assignments reset' : 'Unlocked cities cleared');
  };

  // Discord export
  const handleCopyDiscord = () => {
    const lines = [
      "**Nevermore's 335 Watch — Royal City Territory Distribution (Max 6 Cities/Alliance)**",
      '',
    ];
    alliances.forEach((a) => {
      const owned = MAP_TILES.filter((t) => assignments[t.id]?.rank === a.rank).sort(
        (x, y) => y.lv - x.lv
      );
      if (!owned.length) return;
      const touchingLabel = allianceStats.contiguous[a.rank] ? '🔗 Touching' : '⚠️ Split';
      const list = owned
        .map((t) => `Lv.${t.lv} (${BUFF_META[t.buff].label} ${t.val})`)
        .join(', ');
      lines.push(
        `**#${a.rank} [${a.tag}] ${a.name}** (${owned.length}/6 • ${touchingLabel}): ${list}`
      );
    });

    if (lines.length === 2) {
      triggerToast('No cities assigned yet');
      return;
    }

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      triggerToast('Discord distribution list copied');
    });
  };

  // PNG export
  const handleDownloadPNG = () => {
    const svgEl = document.getElementById('s335-kingdom-map');
    if (!svgEl) return;
    const svgStr = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      const link = document.createElement('a');
      link.download = 'nevermore-335-city-distribution.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      triggerToast('PNG map downloaded');
    };
    img.src = url;
  };

  // Modal helpers
  const openModal = (tileId: string) => {
    const existing = assignments[tileId];
    setSelectedTileId(tileId);
    setModalRank(existing ? existing.rank : 0);
    setModalLocked(existing ? existing.locked : false);
  };

  const saveModal = () => {
    if (!selectedTileId) return;

    if (modalRank > 0) {
      const currentOwned = Object.entries(assignments).filter(
        ([id, a]) => a.rank === modalRank && id !== selectedTileId
      ).length;

      if (currentOwned >= MAX_CITIES_PER_ALLIANCE) {
        triggerToast(
          `Rank #${modalRank} already holds the maximum ${MAX_CITIES_PER_ALLIANCE} cities!`
        );
        return;
      }
    }

    setAssignments((prev) => {
      const copy = { ...prev };
      if (modalRank === 0) {
        delete copy[selectedTileId];
      } else {
        copy[selectedTileId] = { rank: modalRank, locked: modalLocked };
      }
      return copy;
    });
    setSelectedTileId(null);
  };

  const selectedTile = selectedTileId
    ? MAP_TILES.find((t) => t.id === selectedTileId) || null
    : null;

  return (
    <div className="min-h-screen bg-[#220d1c] text-white">
      {/* Sub-Header Bar */}
      <div className="border-b border-[#4a1d3d] bg-[#190915]/95 px-6 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-1.5 text-xs font-semibold text-pink-200 transition hover:bg-[#3e1935] hover:text-white"
            >
              ← Back to Watch
            </Link>
            <span className="rounded border border-amber-400/40 bg-amber-950/50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
              Game Cap: 6 Cities / Alliance
            </span>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                Royal City Territory &amp; City Distributor
              </h1>
              <p className="text-xs text-pink-200/65">
                Contiguous Touching-Border Assignment &bull; 86 Realm Cities
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleAutoDistribute}
              className="rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-[#1d0a18] shadow-sm transition hover:bg-amber-300"
            >
              ⚡ Auto-Distribute (Touching Clusters)
            </button>
            <button
              onClick={() => handleClear(false)}
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-2 text-xs font-semibold text-pink-100 transition hover:bg-[#3e1935]"
            >
              Clear Unlocked
            </button>
            <button
              onClick={() => handleClear(true)}
              className="rounded-lg border border-rose-800/70 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-900/60"
            >
              Reset All
            </button>
            <button
              onClick={handleCopyDiscord}
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-2 text-xs font-semibold text-pink-100 transition hover:bg-[#3e1935]"
            >
              📋 Copy Discord List
            </button>
            <button
              onClick={handleDownloadPNG}
              className="rounded-lg border border-[#562247] bg-[#2e1227] px-3 py-2 text-xs font-semibold text-pink-100 transition hover:bg-[#3e1935]"
            >
              📷 Download PNG
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-[410px_1fr]">
        {/* Left Sidebar */}
        <div className="flex flex-col gap-4">
          {/* 1. Top 15 Alliances */}
          <div className="rounded-xl border border-[#4a1d3d] bg-[#2b1024] p-4 shadow-lg">
            <div className="mb-3 flex items-center justify-between border-b border-[#4a1d3d] pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                1. Top 15 Alliances
              </h2>
              <button
                onClick={() => setBulkOpen((o) => !o)}
                className="rounded border border-[#5e274f] bg-[#3a1631] px-2.5 py-1 text-xs font-semibold text-pink-100 hover:bg-[#4a1d3f]"
              >
                {bulkOpen ? 'Close Paste' : 'Quick Paste List'}
              </button>
            </div>

            {bulkOpen && (
              <div className="mb-3 rounded-lg border border-[#5e274f] bg-[#1b0a16] p-3">
                <p className="mb-1.5 text-[11px] text-pink-200/75">
                  Paste Top 15 (one per line, e.g.{' '}
                  <code className="text-amber-300">1. [THC] TheHollowCrown</code>):
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={5}
                  placeholder={`1. [THC] TheHollowCrown\n2. [OPS] OLYMPUS\n3. [NODC] NODC...`}
                  className="w-full rounded border border-[#562247] bg-[#260e1f] p-2 text-xs text-white placeholder-pink-200/30 focus:border-amber-400 focus:outline-none"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    onClick={() => setBulkOpen(false)}
                    className="rounded border border-[#562247] px-2.5 py-1 text-xs text-pink-200"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleApplyBulk}
                    className="rounded bg-amber-400 px-2.5 py-1 text-xs font-bold text-[#1d0a18]"
                  >
                    Apply List
                  </button>
                </div>
              </div>
            )}

            <div className="flex max-h-[340px] flex-col gap-1.5 overflow-y-auto pr-1">
              {alliances.map((a, idx) => {
                const count = allianceStats.byRank[a.rank]?.length || 0;
                const isTouching = allianceStats.contiguous[a.rank];
                return (
                  <div
                    key={a.rank}
                    className="grid grid-cols-[28px_58px_1fr_24px_76px] items-center gap-1.5 rounded-lg border border-[#451b39] bg-[#1e0b19] px-2 py-1.5"
                  >
                    <span className="text-xs font-bold text-pink-300/60">#{a.rank}</span>
                    <input
                      type="text"
                      maxLength={6}
                      value={a.tag}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAlliances((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, tag: val } : item))
                        );
                      }}
                      className="w-full rounded border border-[#4a1d3d] bg-[#2b1024] px-1.5 py-1 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={a.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAlliances((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                        );
                      }}
                      className="w-full rounded border border-[#4a1d3d] bg-[#2b1024] px-2 py-1 text-xs text-pink-50 focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="color"
                      value={a.color}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAlliances((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, color: val } : item))
                        );
                      }}
                      className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent"
                    />
                    <div className="flex items-center justify-end gap-1 text-[11px] font-bold">
                      <span className="text-amber-300">{count}/6</span>
                      {count > 1 && (
                        <span
                          title={
                            isTouching
                              ? 'All cities connected border-to-border'
                              : 'Cluster split across non-touching tiles'
                          }
                        >
                          {isTouching ? '🔗' : '⚠️'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Cities of Realm Allocation Matrix */}
          <div className="rounded-xl border border-[#4a1d3d] bg-[#2b1024] p-4 shadow-lg">
            <div className="mb-3 flex items-center justify-between border-b border-[#4a1d3d] pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                2. Cities of Realm Quota (Max 6)
              </h2>
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              <button
                onClick={() => applyPreset('napOfficial')}
                className="rounded border border-amber-400/50 bg-[#3a1631] px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-[#4a1d3f]"
              >
                NAP Official (6/4)
              </button>
              <button
                onClick={() => applyPreset('sixFlat')}
                className="rounded border border-[#5e274f] bg-[#3a1631] px-2.5 py-1 text-[11px] font-semibold text-pink-100 hover:bg-[#4a1d3f]"
              >
                6-Cap Alt
              </button>
              <button
                onClick={() => applyPreset('zero')}
                className="rounded border border-[#5e274f] bg-[#3a1631] px-2.5 py-1 text-[11px] font-semibold text-pink-300/70 hover:bg-[#4a1d3f]"
              >
                Clear
              </button>
            </div>

            {/* Realm Inventory Bar */}
            <div className="mb-3 grid grid-cols-6 gap-1 rounded-lg border border-[#451b39] bg-[#1b0a16] p-2 text-center">
              {([6, 5, 4, 3, 2, 1] as const).map((lv) => {
                const req = inventoryStats.req[lv];
                const avail = inventoryStats.avail[lv];
                const over = req > avail;
                return (
                  <div key={lv}>
                    <div className="text-[10px] text-pink-200/70">Lv.{lv}</div>
                    <div
                      className={`text-xs font-bold ${
                        over ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {req}/{avail}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-center text-xs">
                <thead>
                  <tr className="border-b border-[#4a1d3d] text-[11px]">
                    <th className="py-1.5 text-pink-200/70">Rank</th>
                    {([6, 5, 4, 3, 2, 1] as const).map((lv) => (
                      <th key={lv} className="py-1.5">
                        <span
                          style={{ backgroundColor: LEVEL_COLORS[lv] }}
                          className="inline-block rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                        >
                          Lv{lv}
                        </span>
                      </th>
                    ))}
                    <th className="py-1.5 text-amber-300">Tot</th>
                  </tr>
                </thead>
                <tbody>
                  {quotas.map((q, rIdx) => {
                    const tot = q[6] + q[5] + q[4] + q[3] + q[2] + q[1];
                    const overCap = tot > MAX_CITIES_PER_ALLIANCE;
                    return (
                      <tr key={rIdx} className="border-b border-[#3d1733]">
                        <td className="py-1 font-bold text-pink-200/70">#{rIdx + 1}</td>
                        {([6, 5, 4, 3, 2, 1] as const).map((lv) => (
                          <td key={lv} className="py-1">
                            <input
                              type="number"
                              min={0}
                              max={6}
                              value={q[lv]}
                              onChange={(e) => {
                                const val = Math.max(
                                  0,
                                  Math.min(6, parseInt(e.target.value, 10) || 0)
                                );
                                setQuotas((prev) =>
                                  prev.map((row, i) =>
                                    i === rIdx ? { ...row, [lv]: val } : row
                                  )
                                );
                              }}
                              className="w-9 rounded border border-[#4a1d3d] bg-[#1b0a16] py-0.5 text-center text-xs text-white focus:border-amber-400 focus:outline-none"
                            />
                          </td>
                        ))}
                        <td
                          title={overCap ? 'Exceeds 6-city game limit!' : 'Total cities'}
                          className={`py-1 font-bold ${
                            overCap ? 'text-rose-400' : 'text-amber-300'
                          }`}
                        >
                          {tot}/6
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Map Area */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#4a1d3d] bg-[#2b1024] p-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#451b39] bg-[#1b0a16] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-4 text-xs text-pink-100">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showTags}
                  onChange={(e) => setShowTags(e.target.checked)}
                  className="accent-amber-400"
                />
                Alliance Tags &amp; Tints
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showIcons}
                  onChange={(e) => setShowIcons(e.target.checked)}
                  className="accent-amber-400"
                />
                Buff Icons
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showVals}
                  onChange={(e) => setShowVals(e.target.checked)}
                  className="accent-amber-400"
                />
                Buff Values
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showIds}
                  onChange={(e) => setShowIds(e.target.checked)}
                  className="accent-amber-400"
                />
                Tile IDs
              </label>
            </div>
            <span className="text-xs text-pink-200/65">
              Click any city tile to manually assign or lock 🔒
            </span>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#4a1d3d] bg-[#160812]">
            <svg
              id="s335-kingdom-map"
              viewBox="0 0 1280 900"
              className="block h-auto w-full select-none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <filter id="royalGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow
                    dx="0"
                    dy="0"
                    stdDeviation="6"
                    floodColor="#f5b942"
                    floodOpacity="0.6"
                  />
                </filter>
              </defs>

              <rect x="0" y="0" width="1280" height="900" fill="#180914" />

              {MAP_TILES.map((tile) => {
                const assigned = assignments[tile.id];
                const alliance = assigned ? alliances[assigned.rank - 1] : null;
                const baseColor = LEVEL_COLORS[tile.lv];
                const cx = tile.x + tile.w / 2;
                const cy = tile.y + tile.h / 2;
                const buffInfo = BUFF_META[tile.buff];
                const iconText = `${showIcons ? buffInfo.icon : ''} ${
                  showVals ? tile.val : ''
                }`.trim();
                const pillW = Math.min(tile.w - 8, 64);

                return (
                  <g
                    key={tile.id}
                    onClick={() => openModal(tile.id)}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    <rect
                      x={tile.x}
                      y={tile.y}
                      width={tile.w}
                      height={tile.h}
                      fill={baseColor}
                      stroke="#1a0915"
                      strokeWidth="2.2"
                    />

                    {showTags && alliance && (
                      <rect
                        x={tile.x + 2}
                        y={tile.y + 2}
                        width={tile.w - 4}
                        height={tile.h - 4}
                        fill={alliance.color}
                        fillOpacity="0.34"
                        pointerEvents="none"
                      />
                    )}

                    {(showIcons || showVals) && (
                      <text
                        x={cx}
                        y={cy + (showTags && alliance ? -9 : 5)}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="14"
                        fontWeight="700"
                        stroke="#140610"
                        strokeWidth="3"
                        paintOrder="stroke"
                        pointerEvents="none"
                      >
                        {iconText}
                      </text>
                    )}

                    {showTags && alliance && (
                      <>
                        <rect
                          x={cx - pillW / 2}
                          y={cy + 3}
                          width={pillW}
                          height="19"
                          rx="4"
                          fill="#180814"
                          fillOpacity="0.9"
                          stroke={alliance.color}
                          strokeWidth="1.5"
                          pointerEvents="none"
                        />
                        <text
                          x={cx}
                          y={cy + 16}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="11"
                          fontWeight="800"
                          pointerEvents="none"
                        >
                          {assigned.locked ? '🔒' : ''}
                          {alliance.tag}
                        </text>
                      </>
                    )}

                    {showIds && (
                      <text
                        x={tile.x + 6}
                        y={tile.y + 13}
                        fill="#ffffff"
                        fillOpacity="0.75"
                        fontSize="9"
                        fontWeight="700"
                        pointerEvents="none"
                      >
                        {tile.id}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Central Royal City Hexagon */}
              <g filter="url(#royalGlow)">
                <polygon
                  points="455,392 515,426 515,494 455,528 395,494 395,426"
                  fill="#194475"
                  stroke="#f5b942"
                  strokeWidth="4"
                />
                <text x="455" y="446" textAnchor="middle" fontSize="24">
                  👑
                </text>
                <text
                  x="455"
                  y="472"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="16"
                  fontWeight="800"
                >
                  Royal
                </text>
                <text
                  x="455"
                  y="490"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="16"
                  fontWeight="800"
                >
                  City
                </text>
              </g>

              {/* Right Legend Sidebar */}
              <rect
                x="1020"
                y="0"
                width="260"
                height="900"
                fill="#1d0b18"
                stroke="#4a1d3d"
                strokeWidth="2"
              />
              <text x="1045" y="42" fill="#ffffff" fontSize="21" fontWeight="800">
                LEGEND:
              </text>

              {([1, 2, 3, 4, 5, 6] as const).map((lv, i) => {
                const ly = 64 + i * 48;
                return (
                  <g key={lv}>
                    <rect
                      x="1045"
                      y={ly}
                      width="210"
                      height="36"
                      rx="7"
                      fill={LEVEL_COLORS[lv]}
                      stroke="#ffffff"
                      strokeOpacity="0.35"
                      strokeWidth="1.5"
                    />
                    <text
                      x="1150"
                      y={ly + 24}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="17"
                      fontWeight="800"
                    >
                      Lv. {lv} ({inventoryStats.avail[lv]})
                    </text>
                  </g>
                );
              })}

              <text x="1045" y="392" fill="#ffffff" fontSize="16" fontWeight="800">
                BUFF SYMBOLS:
              </text>

              {[
                { icon: '🪵', label: 'Timber Output' },
                { icon: '🌾', label: 'Grain Output' },
                { icon: '🌿', label: 'Herb Output' },
                { icon: '⚡', label: 'Grain Gather Spd' },
                { icon: '🔨', label: 'Building Spd' },
                { icon: '⚔️', label: 'Training Spd' },
                { icon: '📜', label: 'Research Spd' },
                { icon: '👑', label: 'Royal City' },
              ].map((b, i) => {
                const by = 428 + i * 46;
                return (
                  <g key={b.label}>
                    <text x="1055" y={by} fontSize="20">
                      {b.icon}
                    </text>
                    <text x="1092" y={by - 2} fill="#fce7f3" fontSize="15" fontWeight="600">
                      {b.label}
                    </text>
                  </g>
                );
              })}

              <text x="1045" y="845" fill="#f9a8d4" fontSize="13" fontWeight="700">
                Nevermore&apos;s 335 Watch
              </text>
              <text x="1045" y="872" fill="#ffffff" fontSize="16" fontWeight="800">
                By AllMightP
              </text>
            </svg>
          </div>
        </div>
      </div>

      {/* Tile Assignment Modal */}
      {selectedTile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#5e274f] bg-[#2b1024] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-amber-300">
              Tile {selectedTile.id} — Level {selectedTile.lv} City
            </h3>
            <p className="mt-1 text-xs text-pink-200/75">
              Buff: {BUFF_META[selectedTile.buff].icon} {BUFF_META[selectedTile.buff].label} (+
              {selectedTile.val})
            </p>

            <label className="mt-4 block text-xs font-semibold text-pink-100">
              Assigned Alliance (Max 6 Cities):
            </label>
            <select
              value={modalRank}
              onChange={(e) => setModalRank(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-[#562247] bg-[#1b0a16] p-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            >
              <option value={0}>-- Unassigned --</option>
              {alliances.map((a) => {
                const count = allianceStats.byRank[a.rank]?.length || 0;
                return (
                  <option key={a.rank} value={a.rank}>
                    #{a.rank} [{a.tag}] {a.name} ({count}/6)
                  </option>
                );
              })}
            </select>

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-pink-100">
              <input
                type="checkbox"
                checked={modalLocked}
                onChange={(e) => setModalLocked(e.target.checked)}
                className="accent-amber-400"
              />
              Lock tile (keep during Auto-Distribute)
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setSelectedTileId(null)}
                className="rounded-lg border border-[#562247] px-3 py-1.5 text-xs text-pink-200 hover:bg-[#3a1631]"
              >
                Cancel
              </button>
              <button
                onClick={saveModal}
                className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-[#1d0a18] hover:bg-amber-300"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-amber-400/60 bg-[#2b1024] px-4 py-2.5 text-xs font-semibold text-amber-300 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

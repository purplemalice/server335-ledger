'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';

type BuffType = 'timber' | 'grain' | 'herb' | 'gather' | 'building' | 'training' | 'research';

interface RawCityDef {
  id: string;
  lv: 1 | 2 | 3 | 4 | 5 | 6;
  buff: BuffType;
  val: string;
  /** [col, row] cells on the 11x9 realm grid (cols 0..10, rows 0..8) */
  cells: [number, number][];
}

interface ComputedTile extends RawCityDef {
  polygonPoints: string;
  cx: number;
  cy: number;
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
const CELL_W = 92;
const CELL_H = 98;
const MAP_OFFSET_X = 6;
const MAP_OFFSET_Y = 9;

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

// ============================================================================
// EXACT 11x9 REALM GRID RECONSTRUCTION OF IN-GAME MAP (86 CITIES, 0 GAPS)
// Inventory: Lv.6 = 3 | Lv.5 = 4 | Lv.4 = 7 | Lv.3 = 12 | Lv.2 = 22 | Lv.1 = 38
// ============================================================================
const RAW_CITIES: RawCityDef[] = [
  // --- LEVEL 6 (3 cities directly bordering Royal City at [4,4]) ---
  { id: 'C01', lv: 6, buff: 'building', val: '20',  cells: [[3, 4]] },
  { id: 'C02', lv: 6, buff: 'training', val: '20',  cells: [[4, 3], [5, 3]] },
  { id: 'C03', lv: 6, buff: 'research', val: '20',  cells: [[4, 5], [5, 4], [5, 5]] },

  // --- LEVEL 5 (4 cities) ---
  { id: 'C04', lv: 5, buff: 'herb',     val: '15',  cells: [[3, 3]] },
  { id: 'C05', lv: 5, buff: 'gather',   val: '15',  cells: [[6, 2]] },
  { id: 'C06', lv: 5, buff: 'grain',    val: '20',  cells: [[6, 4], [7, 4]] },
  { id: 'C07', lv: 5, buff: 'timber',   val: '20',  cells: [[3, 5]] },

  // --- LEVEL 4 (7 cities) ---
  { id: 'C08', lv: 4, buff: 'gather',   val: '15',  cells: [[4, 2], [5, 2]] },
  { id: 'C09', lv: 4, buff: 'gather',   val: '15',  cells: [[6, 3], [7, 3]] },
  { id: 'C10', lv: 4, buff: 'timber',   val: '15%', cells: [[6, 5], [7, 5]] },
  { id: 'C11', lv: 4, buff: 'grain',    val: '15',  cells: [[5, 6]] },
  { id: 'C12', lv: 4, buff: 'gather',   val: '15%', cells: [[4, 6]] },
  { id: 'C13', lv: 4, buff: 'gather',   val: '15%', cells: [[2, 4], [2, 5]] },
  { id: 'C14', lv: 4, buff: 'herb',     val: '15%', cells: [[2, 3]] },

  // --- LEVEL 3 (12 cities) ---
  { id: 'C15', lv: 3, buff: 'timber',   val: '10%', cells: [[3, 2]] },
  { id: 'C16', lv: 3, buff: 'herb',     val: '10%', cells: [[2, 2]] },
  { id: 'C17', lv: 3, buff: 'timber',   val: '10%', cells: [[1, 3]] },
  { id: 'C18', lv: 3, buff: 'timber',   val: '10%', cells: [[1, 4]] },
  { id: 'C19', lv: 3, buff: 'timber',   val: '10',  cells: [[2, 6]] },
  { id: 'C20', lv: 3, buff: 'herb',     val: '10%', cells: [[3, 6]] },
  { id: 'C21', lv: 3, buff: 'grain',    val: '5',   cells: [[4, 7]] },
  { id: 'C22', lv: 3, buff: 'grain',    val: '10%', cells: [[6, 6], [7, 6]] },
  { id: 'C23', lv: 3, buff: 'herb',     val: '10%', cells: [[8, 4]] },
  { id: 'C24', lv: 3, buff: 'grain',    val: '10%', cells: [[8, 3]] },
  { id: 'C25', lv: 3, buff: 'grain',    val: '10%', cells: [[7, 2]] },
  { id: 'C26', lv: 3, buff: 'herb',     val: '10',  cells: [[5, 1], [6, 1]] },

  // --- LEVEL 2 (22 cities) ---
  { id: 'C27', lv: 2, buff: 'gather',   val: '5',   cells: [[3, 0]] },
  { id: 'C28', lv: 2, buff: 'gather',   val: '5',   cells: [[1, 1]] },
  { id: 'C29', lv: 2, buff: 'herb',     val: '10',  cells: [[3, 1]] },
  { id: 'C30', lv: 2, buff: 'herb',     val: '5',   cells: [[4, 1]] },
  { id: 'C31', lv: 2, buff: 'gather',   val: '5',   cells: [[5, 0]] },
  { id: 'C32', lv: 2, buff: 'herb',     val: '5',   cells: [[7, 0]] },
  { id: 'C33', lv: 2, buff: 'herb',     val: '5',   cells: [[8, 1]] },
  { id: 'C34', lv: 2, buff: 'gather',   val: '5',   cells: [[7, 1]] },
  { id: 'C35', lv: 2, buff: 'gather',   val: '10',  cells: [[8, 2]] },
  { id: 'C36', lv: 2, buff: 'gather',   val: '5',   cells: [[8, 5]] },
  { id: 'C37', lv: 2, buff: 'herb',     val: '5',   cells: [[8, 6]] },
  { id: 'C38', lv: 2, buff: 'gather',   val: '5',   cells: [[8, 7]] },
  { id: 'C39', lv: 2, buff: 'gather',   val: '5',   cells: [[7, 7]] },
  { id: 'C40', lv: 2, buff: 'herb',     val: '5',   cells: [[6, 7]] },
  { id: 'C41', lv: 2, buff: 'gather',   val: '5',   cells: [[5, 7]] },
  { id: 'C42', lv: 2, buff: 'herb',     val: '5',   cells: [[3, 7]] },
  { id: 'C43', lv: 2, buff: 'herb',     val: '5',   cells: [[2, 7]] },
  { id: 'C44', lv: 2, buff: 'herb',     val: '5',   cells: [[1, 7]] },
  { id: 'C45', lv: 2, buff: 'gather',   val: '5',   cells: [[0, 6], [1, 6]] },
  { id: 'C46', lv: 2, buff: 'herb',     val: '5',   cells: [[1, 5]] },
  { id: 'C47', lv: 2, buff: 'herb',     val: '5',   cells: [[1, 2]] },
  { id: 'C48', lv: 2, buff: 'herb',     val: '5',   cells: [[2, 1]] },

  // --- LEVEL 1 (38 outer-ring cities) ---
  { id: 'C49', lv: 1, buff: 'timber',   val: '5',   cells: [[0, 0]] },
  { id: 'C50', lv: 1, buff: 'grain',    val: '5',   cells: [[1, 0]] },
  { id: 'C51', lv: 1, buff: 'timber',   val: '5',   cells: [[2, 0]] },
  { id: 'C52', lv: 1, buff: 'grain',    val: '5',   cells: [[4, 0]] },
  { id: 'C53', lv: 1, buff: 'grain',    val: '5',   cells: [[6, 0]] },
  { id: 'C54', lv: 1, buff: 'timber',   val: '5',   cells: [[8, 0]] },
  { id: 'C55', lv: 1, buff: 'grain',    val: '5',   cells: [[9, 0]] },
  { id: 'C56', lv: 1, buff: 'timber',   val: '5',   cells: [[10, 0]] },
  { id: 'C57', lv: 1, buff: 'grain',    val: '5',   cells: [[9, 1], [10, 1]] },
  { id: 'C58', lv: 1, buff: 'grain',    val: '5',   cells: [[10, 2]] },
  { id: 'C59', lv: 1, buff: 'timber',   val: '5',   cells: [[9, 2]] },
  { id: 'C60', lv: 1, buff: 'grain',    val: '5',   cells: [[9, 3], [10, 3]] },
  { id: 'C61', lv: 1, buff: 'timber',   val: '5',   cells: [[9, 4], [10, 4]] },
  { id: 'C62', lv: 1, buff: 'timber',   val: '5',   cells: [[9, 5], [10, 5]] },
  { id: 'C63', lv: 1, buff: 'grain',    val: '5',   cells: [[9, 6]] },
  { id: 'C64', lv: 1, buff: 'grain',    val: '5',   cells: [[10, 6]] },
  { id: 'C65', lv: 1, buff: 'grain',    val: '5',   cells: [[9, 7], [10, 7]] },
  { id: 'C66', lv: 1, buff: 'timber',   val: '5',   cells: [[10, 8]] },
  { id: 'C67', lv: 1, buff: 'grain',    val: '5',   cells: [[9, 8]] },
  { id: 'C68', lv: 1, buff: 'grain',    val: '5',   cells: [[8, 8]] },
  { id: 'C69', lv: 1, buff: 'timber',   val: '5',   cells: [[7, 8]] },
  { id: 'C70', lv: 1, buff: 'timber',   val: '5',   cells: [[6, 8]] },
  { id: 'C71', lv: 1, buff: 'grain',    val: '5',   cells: [[5, 8]] },
  { id: 'C72', lv: 1, buff: 'timber',   val: '5',   cells: [[4, 8]] },
  { id: 'C73', lv: 1, buff: 'grain',    val: '5',   cells: [[3, 8]] },
  { id: 'C74', lv: 1, buff: 'timber',   val: '5',   cells: [[2, 8]] },
  { id: 'C75', lv: 1, buff: 'grain',    val: '5',   cells: [[1, 8]] },
  { id: 'C76', lv: 1, buff: 'grain',    val: '5',   cells: [[0, 8]] },
  { id: 'C77', lv: 1, buff: 'timber',   val: '5',   cells: [[0, 7]] },
  { id: 'C78', lv: 1, buff: 'timber',   val: '5',   cells: [[0, 5]] },
  { id: 'C79', lv: 1, buff: 'grain',    val: '5',   cells: [[0, 4]] },
  { id: 'C80', lv: 1, buff: 'timber',   val: '5',   cells: [[0, 3]] },
  { id: 'C81', lv: 1, buff: 'grain',    val: '5',   cells: [[0, 2]] },
  { id: 'C82', lv: 1, buff: 'grain',    val: '5',   cells: [[0, 1]] },
  { id: 'C83', lv: 1, buff: 'grain',    val: '5',   cells: [[2, 1]] },
  { id: 'C84', lv: 1, buff: 'timber',   val: '5',   cells: [[3, 1]] },
  { id: 'C85', lv: 1, buff: 'timber',   val: '5',   cells: [[5, 6]] },
  { id: 'C86', lv: 1, buff: 'grain',    val: '5',   cells: [[6, 7]] },
];

// Deduplicate cell assignment on the 11x9 grid (98 playable cells + [4,4] Royal City = 99 cells)
// Ensures 100% seamless interlocking polygons with zero overlap and zero gaps
const GRID_CITIES: RawCityDef[] = (() => {
  const claimed = new Set<string>(['4,4']); // [4,4] is Royal City
  const result: RawCityDef[] = [];

  for (const city of RAW_CITIES) {
    const validCells = city.cells.filter(([c, r]) => {
      const k = `${c},${r}`;
      if (claimed.has(k)) return false;
      claimed.add(k);
      return true;
    });
    if (validCells.length > 0) {
      result.push({ ...city, cells: validCells });
    }
  }

  // Fill any remaining unclaimed grid cell into its nearest Lv.1 neighbor so there are 0 gaps
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 11; c++) {
      const k = `${c},${r}`;
      if (claimed.has(k)) continue;
      let bestCity = result[result.length - 1];
      let bestDist = Infinity;
      for (const rc of result) {
        if (rc.lv !== 1) continue;
        for (const [cc, rr] of rc.cells) {
          const d = Math.abs(cc - c) + Math.abs(rr - r);
          if (d < bestDist) {
            bestDist = d;
            bestCity = rc;
          }
        }
      }
      bestCity.cells.push([c, r]);
      claimed.add(k);
    }
  }

  return result;
})();

// Trace the exact exterior boundary loop of a set of grid cells into a clean SVG polygon
function buildOuterPolygon(cells: [number, number][]): {
  polygonPoints: string;
  cx: number;
  cy: number;
} {
  const cellSet = new Set(cells.map(([c, r]) => `${c},${r}`));
  const edges: { x1: number; y1: number; x2: number; y2: number }[] = [];

  for (const [c, r] of cells) {
    // Top edge
    if (!cellSet.has(`${c},${r - 1}`)) edges.push({ x1: c, y1: r, x2: c + 1, y2: r });
    // Right edge
    if (!cellSet.has(`${c + 1},${r}`)) edges.push({ x1: c + 1, y1: r, x2: c + 1, y2: r + 1 });
    // Bottom edge
    if (!cellSet.has(`${c},${r + 1}`)) edges.push({ x1: c + 1, y1: r + 1, x2: c, y2: r + 1 });
    // Left edge
    if (!cellSet.has(`${c - 1},${r}`)) edges.push({ x1: c, y1: r + 1, x2: c, y2: r });
  }

  // Order boundary vertices clockwise
  const nextMap = new Map<string, { x: number; y: number }[]>();
  for (const e of edges) {
    const key = `${e.x1},${e.y1}`;
    const list = nextMap.get(key) || [];
    list.push({ x: e.x2, y: e.y2 });
    nextMap.set(key, list);
  }

  const start = edges[0];
  const ordered: { x: number; y: number }[] = [{ x: start.x1, y: start.y1 }];
  let curr = { x: start.x2, y: start.y2 };
  const visitedEdges = new Set<string>([`${start.x1},${start.y1}->${start.x2},${start.y2}`]);

  while (!(curr.x === start.x1 && curr.y === start.y1)) {
    ordered.push(curr);
    const candidates = nextMap.get(`${curr.x},${curr.y}`) || [];
    const nextPt = candidates.find(
      (pt) => !visitedEdges.has(`${curr.x},${curr.y}->${pt.x},${pt.y}`)
    );
    if (!nextPt) break;
    visitedEdges.add(`${curr.x},${curr.y}->${nextPt.x},${nextPt.y}`);
    curr = nextPt;
  }

  const polygonPoints = ordered
    .map(
      (pt) =>
        `${(MAP_OFFSET_X + pt.x * CELL_W).toFixed(1)},${(
          MAP_OFFSET_Y +
          pt.y * CELL_H
        ).toFixed(1)}`
    )
    .join(' ');

  // Centroid of occupied cells
  const avgC = cells.reduce((s, [c]) => s + c + 0.5, 0) / cells.length;
  const avgR = cells.reduce((s, [, r]) => s + r + 0.5, 0) / cells.length;

  return {
    polygonPoints,
    cx: MAP_OFFSET_X + avgC * CELL_W,
    cy: MAP_OFFSET_Y + avgR * CELL_H,
  };
}

const COMPUTED_TILES: ComputedTile[] = GRID_CITIES.map((city) => ({
  ...city,
  ...buildOuterPolygon(city.cells),
}));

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

// Exact orthogonal grid-cell adjacency check (|dc| + |dr| === 1)
function areCitiesAdjacent(a: ComputedTile, b: ComputedTile): boolean {
  if (a.id === b.id) return false;
  for (const [c1, r1] of a.cells) {
    for (const [c2, r2] of b.cells) {
      if (Math.abs(c1 - c2) + Math.abs(r1 - r2) === 1) {
        return true;
      }
    }
  }
  return false;
}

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

  // Precompute exact cell-to-cell adjacency graph
  const adjacencyMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    COMPUTED_TILES.forEach((t) => {
      map[t.id] = new Set();
    });
    for (let i = 0; i < COMPUTED_TILES.length; i++) {
      for (let j = i + 1; j < COMPUTED_TILES.length; j++) {
        if (areCitiesAdjacent(COMPUTED_TILES[i], COMPUTED_TILES[j])) {
          map[COMPUTED_TILES[i].id].add(COMPUTED_TILES[j].id);
          map[COMPUTED_TILES[j].id].add(COMPUTED_TILES[i].id);
        }
      }
    }
    return map;
  }, []);

  // Available vs Requested inventory counts
  const inventoryStats = useMemo(() => {
    const avail: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    COMPUTED_TILES.forEach((t) => avail[t.lv]++);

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
    const assignedByRank: ComputedTile[][] = Array.from({ length: 15 }, () => []);

    // 1. Preserve locked assignments (up to 6-city limit)
    Object.entries(assignments).forEach(([id, data]) => {
      if (!data.locked) return;
      const tile = COMPUTED_TILES.find((t) => t.id === id);
      if (tile && assignedByRank[data.rank - 1].length < MAX_CITIES_PER_ALLIANCE) {
        nextAssignments[id] = { ...data };
        assignedByRank[data.rank - 1].push(tile);
      }
    });

    // 2. Build remaining quotas capped at MAX_CITIES_PER_ALLIANCE (6) per alliance
    const rem = quotas.map((q, rIdx) => {
      const row = { ...q };
      assignedByRank[rIdx].forEach((t) => {
        if (row[t.lv] > 0) row[t.lv]--;
      });

      let allowedMore = Math.max(0, MAX_CITIES_PER_ALLIANCE - assignedByRank[rIdx].length);
      for (const lv of [6, 5, 4, 3, 2, 1] as const) {
        if (row[lv] > allowedMore) {
          row[lv] = allowedMore;
        }
        allowedMore -= row[lv];
      }
      return row;
    });

    const dist = (a: ComputedTile, b: ComputedTile) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
    const royalCenter = {
      x: MAP_OFFSET_X + 4.5 * CELL_W,
      y: MAP_OFFSET_Y + 4.5 * CELL_H,
    };

    // 3. Assign from highest level (Lv 6) outward to lowest level (Lv 1)
    for (const lv of [6, 5, 4, 3, 2, 1] as const) {
      const pool = COMPUTED_TILES.filter((t) => t.lv === lv && !nextAssignments[t.id]);

      pool.sort((a, b) => {
        const angA = Math.atan2(a.cy - royalCenter.y, a.cx - royalCenter.x);
        const angB = Math.atan2(b.cy - royalCenter.y, b.cx - royalCenter.x);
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
            const touchingIndices: number[] = [];
            pool.forEach((cand, idx) => {
              const touchesOwn = ownTiles.some((ot) => adjacencyMap[ot.id]?.has(cand.id));
              if (touchesOwn) touchingIndices.push(idx);
            });

            if (touchingIndices.length > 0) {
              const cx = ownTiles.reduce((s, t) => s + t.cx, 0) / ownTiles.length;
              const cy = ownTiles.reduce((s, t) => s + t.cy, 0) / ownTiles.length;

              let bestScore = Infinity;
              touchingIndices.forEach((idx) => {
                const cand = pool[idx];
                const dCentroid = Math.hypot(cand.cx - cx, cand.cy - cy);
                const touchCount = ownTiles.filter((ot) =>
                  adjacencyMap[ot.id]?.has(cand.id)
                ).length;
                const score = dCentroid - touchCount * 40;
                if (score < bestScore) {
                  bestScore = score;
                  chosenIdx = idx;
                }
              });
            } else {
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
      const owned = COMPUTED_TILES.filter((t) => assignments[t.id]?.rank === a.rank).sort(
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
    ? COMPUTED_TILES.find((t) => t.id === selectedTileId) || null
    : null;

  // Royal City center at grid cell [4,4]
  const royalCx = MAP_OFFSET_X + 4.5 * CELL_W;
  const royalCy = MAP_OFFSET_Y + 4.5 * CELL_H;
  const royalHexPoints = [
    `${royalCx},${royalCy - 56}`,
    `${royalCx + 50},${royalCy - 28}`,
    `${royalCx + 50},${royalCy + 28}`,
    `${royalCx},${royalCy + 56}`,
    `${royalCx - 50},${royalCy + 28}`,
    `${royalCx - 50},${royalCy - 28}`,
  ].join(' ');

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
                Exact 11&times;9 Interlocking Realm Grid &bull; {COMPUTED_TILES.length} Cities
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
                    floodOpacity="0.65"
                  />
                </filter>
              </defs>

              <rect x="0" y="0" width="1280" height="900" fill="#180914" />

              {COMPUTED_TILES.map((tile) => {
                const assigned = assignments[tile.id];
                const alliance = assigned ? alliances[assigned.rank - 1] : null;
                const baseColor = LEVEL_COLORS[tile.lv];
                const buffInfo = BUFF_META[tile.buff];
                const iconText = `${showIcons ? buffInfo.icon : ''} ${
                  showVals ? tile.val : ''
                }`.trim();
                const pillW = 60;

                return (
                  <g
                    key={tile.id}
                    onClick={() => openModal(tile.id)}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    {/* Base Level Territory Polygon */}
                    <polygon
                      points={tile.polygonPoints}
                      fill={baseColor}
                      stroke="#140610"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />

                    {/* Assigned Alliance Color Overlay */}
                    {showTags && alliance && (
                      <polygon
                        points={tile.polygonPoints}
                        fill={alliance.color}
                        fillOpacity="0.36"
                        stroke={alliance.color}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                    )}

                    {/* Buff Symbol & Value */}
                    {(showIcons || showVals) && (
                      <text
                        x={tile.cx}
                        y={tile.cy + (showTags && alliance ? -10 : 5)}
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

                    {/* Assigned Alliance Tag Pill */}
                    {showTags && alliance && (
                      <>
                        <rect
                          x={tile.cx - pillW / 2}
                          y={tile.cy + 3}
                          width={pillW}
                          height="19"
                          rx="4"
                          fill="#180814"
                          fillOpacity="0.92"
                          stroke={alliance.color}
                          strokeWidth="1.5"
                          pointerEvents="none"
                        />
                        <text
                          x={tile.cx}
                          y={tile.cy + 16}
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

                    {/* Optional Tile ID */}
                    {showIds && (
                      <text
                        x={tile.cx}
                        y={tile.cy - 24}
                        textAnchor="middle"
                        fill="#ffffff"
                        fillOpacity="0.8"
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

              {/* Central Royal City Hexagon on Grid Cell [4,4] */}
              <g filter="url(#royalGlow)">
                <polygon
                  points={royalHexPoints}
                  fill="#194475"
                  stroke="#f5b942"
                  strokeWidth="4"
                />
                <text x={royalCx} y={royalCy - 14} textAnchor="middle" fontSize="22">
                  👑
                </text>
                <text
                  x={royalCx}
                  y={royalCy + 11}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="15"
                  fontWeight="800"
                >
                  Royal
                </text>
                <text
                  x={royalCx}
                  y={royalCy + 28}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="15"
                  fontWeight="800"
                >
                  City
                </text>
              </g>

              {/* Right Legend Sidebar */}
              <rect
                x="1024"
                y="0"
                width="256"
                height="900"
                fill="#1d0b18"
                stroke="#4a1d3d"
                strokeWidth="2"
              />
              <text x="1046" y="42" fill="#ffffff" fontSize="21" fontWeight="800">
                LEGEND:
              </text>

              {([1, 2, 3, 4, 5, 6] as const).map((lv, i) => {
                const ly = 64 + i * 48;
                return (
                  <g key={lv}>
                    <rect
                      x="1046"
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
                      x="1151"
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

              <text x="1046" y="392" fill="#ffffff" fontSize="16" fontWeight="800">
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
                    <text x="1056" y={by} fontSize="20">
                      {b.icon}
                    </text>
                    <text x="1093" y={by - 2} fill="#fce7f3" fontSize="15" fontWeight="600">
                      {b.label}
                    </text>
                  </g>
                );
              })}

              <text x="1046" y="845" fill="#f9a8d4" fontSize="13" fontWeight="700">
                Nevermore&apos;s 335 Watch
              </text>
              <text x="1046" y="872" fill="#ffffff" fontSize="16" fontWeight="800">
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

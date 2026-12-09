export interface DuelEntry {
  playerName: string;
  points: number;
  rawExtractedName?: string;
  matchStatus?: "auto" | "needs-review" | "new";
  candidates?: string[];
}

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "")
    .trim();
}

function similarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) {
    return Math.min(na.length, nb.length) / Math.max(na.length, nb.length);
  }

  const dp: number[][] = Array.from({ length: na.length + 1 }, (_, i) =>
    Array.from({ length: nb.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );

  for (let i = 1; i <= na.length; i++) {
    for (let j = 1; j <= nb.length; j++) {
      const cost = na[i - 1] === nb[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  const dist = dp[na.length][nb.length];
  return 1 - dist / Math.max(na.length, nb.length);
}

export function matchExtractedDuelRows(
  extracted: Array<{ playerName: string; points: number }>,
  rosterNames: string[],
  pinnedSelfPoints?: number | null
): DuelEntry[] {
  const seenPoints = new Set<number>();
  const usedRoster = new Set<string>();

  return extracted
    .filter((row) => {
      const cleanName = (row.playerName || "").trim();
      if (!cleanName || !Number.isFinite(row.points) || row.points <= 0) return false;
      // Drop pinned bottom self-bar duplicate if same exact points already appeared above
      if (pinnedSelfPoints && row.points === pinnedSelfPoints && seenPoints.has(row.points)) {
        return false;
      }
      seenPoints.add(row.points);
      return true;
    })
    .map((row) => {
      const scored = rosterNames
        .map((name) => ({ name, score: similarity(row.playerName, name) }))
        .sort((a, b) => b.score - a.score);

      const best = scored[0];
      const topCandidates = scored
        .filter((s) => !usedRoster.has(s.name))
        .slice(0, 4)
        .map((s) => s.name);

      if (best && best.score >= 0.62 && !usedRoster.has(best.name)) {
        usedRoster.add(best.name);
        return {
          playerName: best.name,
          points: row.points,
          rawExtractedName: row.playerName,
          matchStatus: "auto",
          candidates: topCandidates,
        };
      }

      return {
        playerName: row.playerName.trim(),
        points: row.points,
        rawExtractedName: row.playerName,
        matchStatus: "needs-review",
        candidates: topCandidates,
      };
    });
}

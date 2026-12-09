export interface RawDuelRow {
  player_name: string;
  points: number;
}

export interface MatchedDuelRow {
  player_name: string;
  points: number;
  raw_extracted_name?: string;
  match_status: "auto" | "needs-review" | "confirmed";
  candidates: string[];
}

function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "")
    .trim();
}

export function nameSimilarity(a: string, b: string): number {
  const na = normalizeForMatch(a);
  const nb = normalizeForMatch(b);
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

  return 1 - dp[na.length][nb.length] / Math.max(na.length, nb.length);
}

export function matchExtractedDuelRows(
  extracted: RawDuelRow[],
  rosterNames: string[],
  existingPoints: Set<number> = new Set(),
  autoMatchThreshold = 0.62
): MatchedDuelRow[] {
  const seenPoints = new Set<number>(existingPoints);
  const claimedNames = new Set<string>();

  return extracted
    .filter((row) => {
      const cleanName = (row.player_name || "").trim();
      if (!cleanName || !Number.isFinite(row.points) || row.points <= 0) return false;
      if (seenPoints.has(row.points)) return false;
      seenPoints.add(row.points);
      return true;
    })
    .map((row) => {
      const ranked = rosterNames
        .map((candidate) => ({
          candidate,
          score: nameSimilarity(row.player_name, candidate),
        }))
        .sort((x, y) => y.score - x.score);

      const candidates = ranked
        .filter((r) => !claimedNames.has(r.candidate))
        .slice(0, 5)
        .map((r) => r.candidate);

      const best = ranked[0];
      if (best && best.score >= autoMatchThreshold && !claimedNames.has(best.candidate)) {
        claimedNames.add(best.candidate);
        return {
          player_name: best.candidate,
          points: row.points,
          raw_extracted_name: row.player_name,
          match_status: "auto" as const,
          candidates,
        };
      }

      return {
        player_name: row.player_name.trim(),
        points: row.points,
        raw_extracted_name: row.player_name,
        match_status: "needs-review" as const,
        candidates,
      };
    });
}

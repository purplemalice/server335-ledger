// lib/parseKvk.ts
export type RawKvkPerson = [
  uid: number,
  name: string,
  server: number,
  alliance_id: number,
  alliance_tag: string,
  sanctuary_lv: number,
  intervals: [zone: number, from: number, to: number][]
];

export type RawKvkPayload = {
  day: string;
  host: number;
  attacker: number;
  start: number;
  end: number;
  decided: number;
  winner: number;
  hold: [server: number, ms: number, decided_ms: number][];
  days: string[];
  people: RawKvkPerson[];
};

export type PlayerContribution = {
  uid: string;
  name: string;
  alliance_id: number | null;
  alliance_tag: string;
  sanctuary_lv: number;
  inner_seconds: number;  // zone 1 during battle window
  outer_seconds: number;  // zone 2 during battle window
  total_seconds: number;  // inner + outer
  entered_inner: boolean;
  intervals: [zone: number, from: number, to: number][];
};

export type AllianceContribution = {
  alliance_id: number | null;
  tag: string;
  players: number;
  inner_players: number;
  total_inner_seconds: number;
  total_outer_seconds: number;
  total_seconds: number;
  avg_sanctuary_lv: number;
  share_pct: number;      // % of S335's total active war-zone time
};

export function parseS335Contributions(
  data: RawKvkPayload,
  targetServer = 335
) {
  const battleStart = data.start;
  // Cap at `decided` if the battle ended early so post-battle lingering isn't counted
  const battleEnd = data.decided && data.decided < data.end ? data.decided : data.end;

  const s335Raw = data.people.filter((p) => p[2] === targetServer);

  const players: PlayerContribution[] = s335Raw.map(
    ([uid, name, , allianceId, tag, lv, intervals]) => {
      let innerSeconds = 0;
      let outerSeconds = 0;

      for (const [zone, from, to] of intervals) {
        const clampedFrom = Math.max(from, battleStart);
        const clampedTo = Math.min(to, battleEnd);
        if (clampedTo < clampedFrom) continue;

        // If from === to (single snapshot ping), count 0 or a 300s (5m) tick if you prefer
        const duration = clampedTo - clampedFrom;
        if (zone === 1) innerSeconds += duration;
        else if (zone === 2) outerSeconds += duration;
      }

      return {
        uid: String(uid),
        name,
        alliance_id: allianceId || null,
        alliance_tag: tag || "No alliance",
        sanctuary_lv: lv,
        inner_seconds: innerSeconds,
        outer_seconds: outerSeconds,
        total_seconds: innerSeconds + outerSeconds,
        entered_inner: intervals.some(([z]) => z === 1),
        intervals,
      };
    }
  );

  // Roll up by alliance
  const allianceMap = new Map<
    string,
    {
      alliance_id: number | null;
      tag: string;
      players: number;
      inner_players: number;
      total_inner_seconds: number;
      total_outer_seconds: number;
      lv_sum: number;
    }
  >();

  let serverTotalSeconds = 0;

  for (const p of players) {
    serverTotalSeconds += p.total_seconds;
    const key = p.alliance_tag;
    const existing = allianceMap.get(key) ?? {
      alliance_id: p.alliance_id,
      tag: key,
      players: 0,
      inner_players: 0,
      total_inner_seconds: 0,
      total_outer_seconds: 0,
      lv_sum: 0,
    };

    existing.players += 1;
    if (p.entered_inner) existing.inner_players += 1;
    existing.total_inner_seconds += p.inner_seconds;
    existing.total_outer_seconds += p.outer_seconds;
    existing.lv_sum += p.sanctuary_lv;

    allianceMap.set(key, existing);
  }

  const alliances: AllianceContribution[] = Array.from(allianceMap.values())
    .map((a) => {
      const total = a.total_inner_seconds + a.total_outer_seconds;
      return {
        alliance_id: a.alliance_id,
        tag: a.tag,
        players: a.players,
        inner_players: a.inner_players,
        total_inner_seconds: a.total_inner_seconds,
        total_outer_seconds: a.total_outer_seconds,
        total_seconds: total,
        avg_sanctuary_lv: Number((a.lv_sum / a.players).toFixed(1)),
        share_pct:
          serverTotalSeconds > 0
            ? Number(((total / serverTotalSeconds) * 100).toFixed(1))
            : 0,
      };
    })
    .sort((a, b) => b.total_inner_seconds - a.total_inner_seconds || b.players - a.players);

  // Sort players: inner-zone time first, then total time
  players.sort(
    (a, b) => b.inner_seconds - a.inner_seconds || b.total_seconds - a.total_seconds
  );

  return {
    day: data.day,
    availableDays: data.days,
    host: data.host,
    attacker: data.attacker,
    winner: data.winner,
    decidedAt: new Date(battleEnd * 1000).toISOString(),
    hold: data.hold,
    totalS335Players: players.length,
    totalInnerPlayers: players.filter((p) => p.entered_inner).length,
    alliances,
    players,
  };
}

export interface MemberReading {
  playerId: string;
  playerName: string;
  allianceId: string;
  allianceName: string;
  might: number;
  kills: number;
  castleLevel?: number | null;
}

export interface AllianceDelta {
  allianceId: string;
  tag: string;
  name: string;
  startMight: number;
  endMight: number;
  totalMightDelta: number;
  organicMightDelta: number;
  joinedMightDelta: number;
  leftMightDelta: number;
  startKills: number;
  endKills: number;
  totalKillsDelta: number;
  organicKillsDelta: number;
  joinedKillsDelta: number;
  leftKillsDelta: number;
  startMembersCount: number;
  endMembersCount: number;
  membersJoined: number;
  membersLeft: number;
  activeKillersCount: number;
  memberBreakdown: Array<{
    playerId: string;
    playerName: string;
    castleLevel?: number | null;
    startMight: number;
    endMight: number;
    mightDelta: number;
    startKills: number;
    endKills: number;
    killsDelta: number;
    status: "stayed" | "joined" | "left";
  }>;
}

export function calculateAllianceEventDelta(
  allianceMeta: { allianceId: string; tag: string; name: string },
  startMembers: MemberReading[],
  endMembers: MemberReading[]
): AllianceDelta {
  const startMap = new Map(startMembers.map((m) => [m.playerId, m]));
  const endMap = new Map(endMembers.map((m) => [m.playerId, m]));

  let organicMightDelta = 0;
  let organicKillsDelta = 0;
  let joinedMightDelta = 0;
  let joinedKillsDelta = 0;
  let leftMightDelta = 0;
  let leftKillsDelta = 0;
  let membersJoined = 0;
  let membersLeft = 0;
  let activeKillersCount = 0;

  const memberBreakdown: AllianceDelta["memberBreakdown"] = [];

  for (const [playerId, endM] of endMap.entries()) {
    const startM = startMap.get(playerId);
    if (startM) {
      const mDelta = endM.might - startM.might;
      const kDelta = endM.kills - startM.kills;
      organicMightDelta += mDelta;
      organicKillsDelta += kDelta;
      if (kDelta > 0) activeKillersCount++;

      memberBreakdown.push({
        playerId,
        playerName: endM.playerName,
        castleLevel: endM.castleLevel ?? startM.castleLevel ?? null,
        startMight: startM.might,
        endMight: endM.might,
        mightDelta: mDelta,
        startKills: startM.kills,
        endKills: endM.kills,
        killsDelta: kDelta,
        status: "stayed",
      });
    } else {
      membersJoined++;
      joinedMightDelta += endM.might;
      joinedKillsDelta += endM.kills;

      memberBreakdown.push({
        playerId,
        playerName: endM.playerName,
        castleLevel: endM.castleLevel ?? null,
        startMight: 0,
        endMight: endM.might,
        mightDelta: endM.might,
        startKills: 0,
        endKills: endM.kills,
        killsDelta: endM.kills,
        status: "joined",
      });
    }
  }

  for (const [playerId, startM] of startMap.entries()) {
    if (!endMap.has(playerId)) {
      membersLeft++;
      leftMightDelta -= startM.might;
      leftKillsDelta -= startM.kills;

      memberBreakdown.push({
        playerId,
        playerName: startM.playerName,
        castleLevel: startM.castleLevel ?? null,
        startMight: startM.might,
        endMight: 0,
        mightDelta: -startM.might,
        startKills: startM.kills,
        endKills: 0,
        killsDelta: -startM.kills,
        status: "left",
      });
    }
  }

  const startMight = startMembers.reduce((sum, m) => sum + m.might, 0);
  const endMight = endMembers.reduce((sum, m) => sum + m.might, 0);
  const startKills = startMembers.reduce((sum, m) => sum + m.kills, 0);
  const endKills = endMembers.reduce((sum, m) => sum + m.kills, 0);

  return {
    ...allianceMeta,
    startMight,
    endMight,
    totalMightDelta: endMight - startMight,
    organicMightDelta,
    joinedMightDelta,
    leftMightDelta,
    startKills,
    endKills,
    totalKillsDelta: endKills - startKills,
    organicKillsDelta,
    joinedKillsDelta,
    leftKillsDelta,
    startMembersCount: startMembers.length,
    endMembersCount: endMembers.length,
    membersJoined,
    membersLeft,
    activeKillersCount,
    memberBreakdown: memberBreakdown.sort((a, b) => b.killsDelta - a.killsDelta),
  };
}

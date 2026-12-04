export interface MemberReading {
  playerId: string;
  playerName: string;
  allianceId: string;
  allianceName: string;
  might: number;
  kills: number;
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
  membersJoined: number;
  membersLeft: number;
  activeKillersCount: number;
  memberBreakdown: Array<{
    playerId: string;
    playerName: string;
    mightDelta: number;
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
        mightDelta: mDelta,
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
        mightDelta: endM.might,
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
        mightDelta: -startM.might,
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
    membersJoined,
    membersLeft,
    activeKillersCount,
    memberBreakdown: memberBreakdown.sort((a, b) => b.killsDelta - a.killsDelta),
  };
}

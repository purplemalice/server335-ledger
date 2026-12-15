"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { PlayerMightGraph30d, MightSnapshotPoint } from "@/components/PlayerMightGraph30d";

export type PlayerProfileTarget = {
  playerId?: string | null;
  playerName: string;
};

type DuelRow = {
  week_start_date: string;
  points: number;
};

type TheftRow = {
  id: string;
  victim_name: string | null;
  attacker_name: string | null;
  attacker_alliance: string | null;
  incident_date: string | null;
  status: string | null;
  notes: string | null;
};

type FollowupRow = {
  id: string;
  player_name: string | null;
  status: string | null;
  reason: string | null;
  notes: string | null;
  created_at: string | null;
};

type DeskPlayerProfile = {
  player_id: string | null;
  player_name: string;
  alliance_tag: string | null;
  alliance_id: string | null;
  alliance_name: string | null;
  might: number | null;
  kills: number | null;
  castle_level: number | null;
  troop_tier: string | null;
  snapshot_at: string | null;
  duel_history: DuelRow[];
  total_duel_points: number;
  thefts: TheftRow[];
  followups: FollowupRow[];
};

type LiveDetail = {
  castle?: number | null;
  vip?: number | null;
  damage?: number | null;
  likes?: number | null;
  power?: number | null;
  kills?: number | null;
  alliance?: { tag?: string | null; name?: string | null } | null;
  city?: { x?: number | null; y?: number | null } | null;
  ranks?: { power?: number | null; kills?: number | null; heroPower?: number | null } | null;
};

type PlayerProfileContextValue = {
  openPlayerProfile: (target: PlayerProfileTarget) => void;
  closePlayerProfile: () => void;
};

const PlayerProfileContext = createContext<PlayerProfileContextValue>({
  openPlayerProfile: () => {},
  closePlayerProfile: () => {},
});

export function usePlayerProfile() {
  return useContext(PlayerProfileContext);
}

export function PlayerProfileProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<PlayerProfileTarget | null>(null);

  const openPlayerProfile = useCallback((next: PlayerProfileTarget) => {
    if (!next.playerName && !next.playerId) return;
    setTarget(next);
  }, []);

  const closePlayerProfile = useCallback(() => {
    setTarget(null);
  }, []);

  return (
    <PlayerProfileContext.Provider value={{ openPlayerProfile, closePlayerProfile }}>
      {children}
      {target && <PlayerProfileModal target={target} onClose={closePlayerProfile} />}
    </PlayerProfileContext.Provider>
  );
}

export function PlayerLink({
  playerId,
  playerName,
  className = "",
  children,
}: {
  playerId?: string | null;
  playerName: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const { openPlayerProfile } = usePlayerProfile();
  return (
    <button
      type="button"
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        openPlayerProfile({ playerId, playerName });
      }}
      className={`text-left hover:underline hover:text-[#c4b5fd] decoration-[#a855f7]/70 underline-offset-2 transition-colors cursor-pointer ${className}`}
      title={`View ${playerName} profile`}
    >
      {children ?? playerName}
    </button>
  );
}

function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  const v = Number(n);
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString();
}

export function PlayerProfileModal({
  target,
  onClose,
}: {
  target: PlayerProfileTarget;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<DeskPlayerProfile | null>(null);
  const [liveDetail, setLiveDetail] = useState<LiveDetail | null>(null);
  const [mightHistory, setMightHistory] = useState<MightSnapshotPoint[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setProfile(null);
    setLiveDetail(null);
    setMightHistory([]);

    async function load() {
      try {
        const params = new URLSearchParams();
        if (target.playerId) params.set("id", target.playerId);
        if (target.playerName) params.set("name", target.playerName);
        const res = await fetch(`/api/desk/player-profile?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "Failed to load player profile");
        if (cancelled) return;
        const p: DeskPlayerProfile = json.profile;
        setProfile(p);
        setLoading(false);

        const resolvedId = p.player_id || target.playerId;
        if (resolvedId) {
          const [detailRes, histRes] = await Promise.allSettled([
            fetch(`/api/player-detail?id=${encodeURIComponent(resolvedId)}`).then((r) =>
              r.ok ? r.json() : null
            ),
            fetch(`/api/player-might-history?id=${encodeURIComponent(resolvedId)}`).then((r) =>
              r.ok ? r.json() : null
            ),
          ]);
          if (cancelled) return;
          if (detailRes.status === "fulfilled" && detailRes.value?.player) {
            setLiveDetail(detailRes.value.player);
          } else if (detailRes.status === "fulfilled" && detailRes.value) {
            setLiveDetail(detailRes.value);
          }
          if (histRes.status === "fulfilled" && Array.isArray(histRes.value?.points)) {
            setMightHistory(histRes.value.points);
          } else if (histRes.status === "fulfilled" && Array.isArray(histRes.value?.history)) {
            setMightHistory(histRes.value.history);
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load profile");
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [target.playerId, target.playerName]);

  const displayName = profile?.player_name || target.playerName;
  const resolvedId = profile?.player_id || target.playerId;
  const mightVal = liveDetail?.power ?? profile?.might;
  const killsVal = liveDetail?.kills ?? profile?.kills;
  const castleVal = liveDetail?.castle ?? profile?.castle_level;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#120b22] border border-[#a855f7]/40 shadow-2xl text-white p-5 space-y-4"
        onClick={(e: React.MouseEvent<HTMLDivElement>) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-extrabold text-white truncate">{displayName}</h2>
              {(liveDetail?.alliance?.tag || profile?.alliance_tag) && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#a855f7]/25 text-[#d8b4fe] border border-[#a855f7]/40">
                  [{liveDetail?.alliance?.tag || profile?.alliance_tag}]
                </span>
              )}
              {profile?.troop_tier && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#f9a8d4]/15 text-[#f9a8d4] border border-[#f9a8d4]/30">
                  {profile.troop_tier}
                </span>
              )}
            </div>
            <div className="text-xs text-[#c4b5fd]/70 mt-1 flex items-center gap-3 flex-wrap">
              {resolvedId && <span>UID: {resolvedId}</span>}
              {profile?.alliance_name && <span>Alliance: {profile.alliance_name}</span>}
              {liveDetail?.city?.x != null && liveDetail?.city?.y != null && (
                <span>Coords: ({liveDetail.city.x}, {liveDetail.city.y})</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-bold text-white/80 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#c4b5fd]/70">Loading player profile...</div>
        ) : error ? (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-200">
            {error}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]/70">Might</div>
                <div className="text-base font-extrabold text-white mt-0.5">{fmtNum(mightVal)}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]/70">Kills</div>
                <div className="text-base font-extrabold text-white mt-0.5">{fmtNum(killsVal)}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]/70">Castle / VIP</div>
                <div className="text-base font-extrabold text-white mt-0.5">
                  {castleVal ? `Lv.${castleVal}` : "—"}
                  {liveDetail?.vip ? ` · VIP ${liveDetail.vip}` : ""}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]/70">Troop Tier</div>
                <div className="text-base font-extrabold text-[#f9a8d4] mt-0.5">
                  {profile?.troop_tier || "—"}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]/70">Duel Points</div>
                <div className="text-base font-extrabold text-[#d8b4fe] mt-0.5">
                  {fmtNum(profile?.total_duel_points ?? 0)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-[#c4b5fd]/70">Thefts / Follow-ups</div>
                <div className="text-base font-extrabold text-white mt-0.5">
                  {profile?.thefts.length ?? 0} / {profile?.followups.length ?? 0}
                </div>
              </div>
            </div>

            {resolvedId && <PlayerMightGraph30d points={mightHistory} />}

            {profile && profile.duel_history.length > 0 && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Recent Duel Contributions
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {profile.duel_history.slice(0, 6).map((d: DuelRow) => (
                    <div key={d.week_start_date} className="px-2.5 py-1.5 rounded-lg bg-black/30 text-xs flex justify-between">
                      <span className="text-white/70">{d.week_start_date}</span>
                      <span className="font-bold text-[#d8b4fe]">{fmtNum(d.points)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profile && profile.thefts.length > 0 && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#f9a8d4]">
                  Theft Records ({profile.thefts.length})
                </div>
                <div className="space-y-1.5">
                  {profile.thefts.slice(0, 5).map((t: TheftRow) => (
                    <div key={t.id} className="px-2.5 py-1.5 rounded-lg bg-black/30 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <span className="text-white/80">{t.incident_date || "—"}</span> ·{" "}
                        <span className="text-[#f9a8d4]">{t.attacker_name || "Unknown"}</span> →{" "}
                        <span className="text-[#c4b5fd]">{t.victim_name || "Unknown"}</span>
                      </span>
                      {t.status && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] uppercase">{t.status}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profile && profile.followups.length > 0 && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#c4b5fd]">
                  Follow-Ups ({profile.followups.length})
                </div>
                <div className="space-y-1.5">
                  {profile.followups.slice(0, 5).map((f: FollowupRow) => (
                    <div key={f.id} className="px-2.5 py-1.5 rounded-lg bg-black/30 text-xs flex items-center justify-between gap-2">
                      <span className="text-white/85 truncate">{f.reason || f.notes || "Follow-up"}</span>
                      {f.status && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] uppercase shrink-0">{f.status}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
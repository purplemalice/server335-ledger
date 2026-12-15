"use client";
import { PlayerLink } from "@/components/PlayerProfileModal";

import React, { useEffect, useMemo, useState } from "react";

type MemberRow = {
  id: string;
  player_id: string;
  player_name: string;
  might: number;
  kills: number;
  castle_level: number | null;
  troop_tier: string;
};

type SnapshotInfo = {
  id: string;
  captured_at: string;
  label?: string;
};

const TIER_ORDER = ["T10", "T9", "T8", "T7", "T6", "T5-", "Unlisted"] as const;

const TIER_STYLES: Record<string, { badge: string; border: string }> = {
  T10: { badge: "bg-[#f472b6] text-[#180713]", border: "border-[#f472b6]" },
  T9: { badge: "bg-[#c084fc] text-[#180713]", border: "border-[#8b5cf6]" },
  T8: { badge: "bg-[#34d399] text-[#180713]", border: "border-[#10b981]" },
  T7: { badge: "bg-[#60a5fa] text-[#180713]", border: "border-[#3b82f6]" },
  T6: { badge: "bg-[#94a3b8] text-[#180713]", border: "border-[#64748b]" },
  "T5-": { badge: "bg-[#6b7280] text-white", border: "border-[#4b5563]" },
  Unlisted: { badge: "bg-[#33142b] text-[#e4c7dc]", border: "border-[#5c274e]" },
};

function formatCompact(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function DeskTroopsPage() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [allianceTag, setAllianceTag] = useState("NODC");
  const [snapshot, setSnapshot] = useState<SnapshotInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedTiers, setExpandedTiers] = useState<Record<string, boolean>>({
    T10: true,
    T9: true,
  });
  const [copiedTier, setCopiedTier] = useState<string | null>(null);

  const [showAdminOverride, setShowAdminOverride] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  async function loadMembers() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/desk/members", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load troop counts.");
        return;
      }
      setMembers(Array.isArray(data.members) ? data.members : []);
      if (data.alliance_tag) setAllianceTag(data.alliance_tag);
      setSnapshot(data.snapshot || null);
    } catch {
      setError("Network error loading troop breakdown.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMembers();
  }, []);

  async function runSync(overridePassword?: string) {
    setSyncing(true);
    setError(null);
    setSyncStatus(null);
    try {
      const res = await fetch("/api/sync-lastasylum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(overridePassword ? { adminPassword: overridePassword } : {}),
          tags: [allianceTag],
          snapshotType: "desk-troops",
          fresh: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sync failed.");
        if (res.status === 429) {
          setShowAdminOverride(true);
        }
        return;
      }
      setAdminPassword("");
      setShowAdminOverride(false);
      setSyncStatus(`Synced ${data.members_synced ?? 0} members for [${allianceTag}].`);
      await loadMembers();
    } catch {
      setError("Network error while syncing squads.");
    } finally {
      setSyncing(false);
    }
  }

  const groupedByTier = useMemo(() => {
    const groups: Record<string, MemberRow[]> = {
      T10: [],
      T9: [],
      T8: [],
      T7: [],
      T6: [],
      "T5-": [],
      Unlisted: [],
    };

    for (const m of members) {
      const tier = groups[m.troop_tier] ? m.troop_tier : "Unlisted";
      groups[tier].push(m);
    }

    for (const key of Object.keys(groups)) {
      groups[key].sort((a, b) => (b.might || 0) - (a.might || 0));
    }

    return groups;
  }, [members]);

  function toggleTier(tier: string) {
    setExpandedTiers((prev) => ({
      ...prev,
      [tier]: !prev[tier],
    }));
  }

  function expandAll(open: boolean) {
    const next: Record<string, boolean> = {};
    for (const tier of TIER_ORDER) {
      next[tier] = open;
    }
    setExpandedTiers(next);
  }

  async function copyTierList(tier: string) {
    const list = groupedByTier[tier] || [];
    if (list.length === 0) return;
    const text =
      `[${allianceTag}] ${tier} Members (${list.length}):\n` +
      list.map((m, i) => `${i + 1}. ${m.player_name} (${formatCompact(m.might)})`).join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedTier(tier);
    setTimeout(() => setCopiedTier(null), 2000);
  }

  if (loading) {
    return (
      <div className="p-6 rounded-2xl bg-[#220d1c] border border-[#5c274e] text-xs text-[#e4c7dc]">
        Loading [{allianceTag}] squad troop breakdown...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-serif font-bold text-white">
            [{allianceTag}] Squad Troop Breakdown
          </h1>
          <p className="text-xs text-[#e4c7dc] mt-0.5">
            Highest troop tier detected in each member&apos;s active squads
            {snapshot?.captured_at
              ? ` · Synced ${new Date(snapshot.captured_at).toLocaleString()}`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => expandAll(true)}
            className="px-3 py-1.5 rounded-lg bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] text-[#e4c7dc] font-semibold"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={() => expandAll(false)}
            className="px-3 py-1.5 rounded-lg bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] text-[#e4c7dc] font-semibold"
          >
            Collapse All
          </button>
          <button
            type="button"
            onClick={() => runSync()}
            disabled={syncing}
            className="px-3 py-1.5 rounded-lg bg-[#8b5cf6] text-white font-bold hover:bg-[#a78bfa] disabled:opacity-50"
          >
            {syncing ? "Syncing Squads..." : "Sync Squads"}
          </button>
          <button
            type="button"
            onClick={() => setShowAdminOverride((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] text-[#f9a8d4] font-semibold"
          >
            {showAdminOverride ? "Hide Admin" : "Admin Override"}
          </button>
          <button
            type="button"
            onClick={loadMembers}
            className="px-3 py-1.5 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4]"
          >
            Refresh
          </button>
        </div>
      </div>

      {showAdminOverride && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (adminPassword.trim()) runSync(adminPassword);
          }}
          className="p-3 rounded-xl bg-[#220d1c] border border-[#5c274e] flex flex-wrap items-center gap-2 text-xs"
        >
          <input
            type="password"
            required
            placeholder="Admin Password (bypasses 6-hour cooldown)"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            className="flex-1 min-w-[220px] rounded-lg border border-[#5c274e] bg-[#33142b] px-3 py-1.5 text-white"
          />
          <button
            type="submit"
            disabled={syncing}
            className="px-3 py-1.5 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4] disabled:opacity-50"
          >
            {syncing ? "Syncing..." : `Force Sync [${allianceTag}]`}
          </button>
        </form>
      )}

      {syncStatus && (
        <div className="p-3 rounded-xl bg-[#220d1c] border border-[#10b981] text-xs text-[#6ee7b7]">
          {syncStatus}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-[#33142b] border border-[#f472b6] text-xs text-[#f9a8d4]">
          {error}
        </div>
      )}

      {/* Quick Top Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {TIER_ORDER.map((tier) => {
          const count = groupedByTier[tier]?.length || 0;
          const style = TIER_STYLES[tier] || TIER_STYLES.Unlisted;
          const isOpen = Boolean(expandedTiers[tier]);

          return (
            <button
              key={tier}
              type="button"
              onClick={() => toggleTier(tier)}
              className={`p-3 rounded-xl bg-[#220d1c] border text-left transition ${
                isOpen ? style.border : "border-[#5c274e] hover:border-[#f472b6]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${style.badge}`}>
                  {tier}
                </span>
                <span className="text-[11px] text-[#e4c7dc]">{isOpen ? "▲" : "▼"}</span>
              </div>
              <div className="text-2xl font-bold text-white mt-2">{count}</div>
              <div className="text-[11px] text-[#e4c7dc]">
                {count === 1 ? "member" : "members"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Expandable Tier Sections */}
      <div className="space-y-3">
        {TIER_ORDER.map((tier) => {
          const list = groupedByTier[tier] || [];
          const style = TIER_STYLES[tier] || TIER_STYLES.Unlisted;
          const isOpen = Boolean(expandedTiers[tier]);

          return (
            <div
              key={tier}
              className="rounded-2xl bg-[#220d1c] border border-[#5c274e] overflow-hidden"
            >
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-[#2b1024]">
                <div className="flex items-center gap-2.5">
                  <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${style.badge}`}>
                    {tier}
                  </span>
                  <span className="text-sm font-bold text-white">
                    {list.length} {list.length === 1 ? "Member" : "Members"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {list.length > 0 && (
                    <button
                      type="button"
                      onClick={() => copyTierList(tier)}
                      className="px-2.5 py-1 rounded-lg bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] text-[11px] font-semibold text-[#e4c7dc]"
                    >
                      {copiedTier === tier ? "Copied!" : "Copy Names"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleTier(tier)}
                    className="px-3 py-1 rounded-lg bg-[#f472b6] text-[#180713] text-xs font-bold hover:bg-[#f9a8d4]"
                  >
                    {isOpen ? "Hide Players ▲" : `Show Players (${list.length}) ▼`}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="p-4">
                  {list.length === 0 ? (
                    <div className="text-xs text-[#e4c7dc]">
                      No members currently listed with {tier} squads in this snapshot.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {list.map((m, idx) => (
                        <div
                          key={m.player_id}
                          className="px-3 py-2 rounded-xl bg-[#33142b] border border-[#5c274e] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              <span className="text-[#f9a8d4] mr-1.5">#{idx + 1}</span>
                      <PlayerLink playerId={m.player_id} playerName={m.player_name} />
                            </div>
                            <div className="text-[11px] text-[#e4c7dc]">
                              Power: {formatCompact(m.might)}
                              {m.castle_level ? ` · HQ ${m.castle_level}` : ""}
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${style.badge}`}>
                            {tier}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

"use client";
import { PlayerLink } from "@/components/PlayerProfileModal";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Member = {
  player_id: string;
  name: string;
  might: number;
  kills: number;
  last_seen: string | null;
  followup: { id: number; status: string; reason: string } | null;
};

function fmtNum(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function DeskMembersPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadMembers() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/desk/members");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setMembers(data.members || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMembers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.player_id.includes(q)
    );
  }, [members, search]);

  async function flagMember(m: Member) {
    if (!adminPassword) {
      setStatusMsg("❌ Enter your Admin Password at the top before flagging a member.");
      return;
    }
    const reason = window.prompt(`Reason for flagging ${m.name}:`, "Missed event / inactive");
    if (reason === null) return;

    setStatusMsg(`Flagging ${m.name}...`);
    const res = await fetch("/api/desk/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        adminPassword,
        player_id: m.player_id,
        player_name: m.name,
        reason,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`✅ ${data.message}`);
      loadMembers();
    } else {
      setStatusMsg(`❌ ${data.error}`);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">Members</h1>
          <p className="text-xs text-[#e4c7dc] mt-1">
            {members.length} tracked [NODC] members from Supabase.
          </p>
        </div>

        <input
          type="password"
          placeholder="Admin password (to flag)"
          value={adminPassword}
          onChange={(e) => setAdminPassword(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#33142b] border border-[#6b305b] text-xs text-white w-full sm:w-52"
        />
      </div>

      <input
        type="text"
        placeholder="Search by player name or ID..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full px-3 py-2 rounded-lg bg-[#33142b] border border-[#5c274e] text-xs text-white"
      />

      {statusMsg && (
        <div className="p-3 rounded-lg bg-[#33142b] border border-[#6b305b] text-xs text-[#f9a8d4]">
          {statusMsg}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-[#4a1228] border border-[#f472b6] text-xs text-white">
          Error loading members: {error}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-[#e4c7dc]">Loading roster...</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((m) => (
            <div
              key={m.player_id}
              className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/?player=${m.player_id}`}
                    className="font-bold text-sm text-white hover:text-[#f9a8d4] underline"
                  >
<PlayerLink playerId={m.player_id} playerName={m.name} />
                  </Link>
                  {m.followup && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f472b6] text-[#180713]">
                      {m.followup.status.toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                  ID {m.player_id} · Might {fmtNum(m.might)} · Kills {fmtNum(m.kills)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {m.followup ? (
                  <Link
                    href="/desk/follow-up"
                    className="px-3 py-1.5 rounded-lg bg-[#471d3c] text-xs text-[#f9a8d4] font-semibold"
                  >
                    View Follow-up
                  </Link>
                ) : (
                  <button
                    onClick={() => flagMember(m)}
                    className="px-3 py-1.5 rounded-lg bg-[#471d3c] hover:bg-[#5c274e] text-xs font-semibold"
                  >
                    Flag for Follow-up
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

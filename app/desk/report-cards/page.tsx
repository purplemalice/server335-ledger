"use client";
import { PlayerLink } from "@/components/PlayerProfileModal";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type ReportCard = {
  id: number;
  player_id: string;
  player_name: string;
  category: string;
  severity: string;
  details: string;
  week_start_date: string;
  reported_by: string;
  created_at: string;
};

type RosterMember = {
  player_id: string;
  player_name: string;
};

const CATEGORIES = [
  { value: "UNSHIELDED", label: "Unshielded / Hit During Kill Event" },
  { value: "DUEL_BELOW_18M", label: "Missed Weekly Duel Baseline (< 18M)" },
  { value: "LOW_DONATIONS", label: "Low Daily Tech / Honor Donations" },
  { value: "CHAT_CONDUCT", label: "Chat Conduct (Rude / Offensive)" },
  { value: "RULE_VIOLATION", label: "Territory / NAP Rule Violation" },
  { value: "POSITIVE_MVP", label: "Positive Recognition / Helpful" },
  { value: "OTHER", label: "Other" },
];

function getCurrentWeekMondayUtc() {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday)
  );
  return monday.toISOString().slice(0, 10);
}

export default function PlayerReportCardsPage() {
  const [reports, setReports] = useState<ReportCard[]>([]);
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Form state
  const [playerName, setPlayerName] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [category, setCategory] = useState("UNSHIELDED");
  const [severity, setSeverity] = useState("warning");
  const [weekStart, setWeekStart] = useState(getCurrentWeekMondayUtc());
  const [reportedBy, setReportedBy] = useState("");
  const [details, setDetails] = useState("");

  // Filter state
  const [searchFilter, setSearchFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/desk/report-cards");
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
        setRoster(data.roster || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pName = params.get("player_name");
    const pId = params.get("player_id");
    if (pName) setPlayerName(pName);
    if (pId) setPlayerId(pId);
    loadData();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!playerName.trim()) return;
    setSubmitting(true);
    setStatusMsg(null);

    const matched = roster.find(
      (r) => r.player_name.toLowerCase() === playerName.trim().toLowerCase()
    );

    try {
      const res = await fetch("/api/desk/report-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: matched ? matched.player_name : playerName.trim(),
          player_id: playerId || matched?.player_id || playerName.trim(),
          category,
          severity,
          week_start_date: weekStart,
          reported_by: reportedBy.trim() || "Officer",
          details: details.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ ${data.message}`);
        setDetails("");
        setPlayerName("");
        setPlayerId("");
        await loadData();
      } else {
        setStatusMsg(`❌ ${data.error}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Count repeat infractions per player
  const playerIncidentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of reports) {
      if (r.category === "POSITIVE_MVP") continue;
      const key = r.player_name.toLowerCase();
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (categoryFilter !== "ALL" && r.category !== categoryFilter) return false;
      if (searchFilter.trim()) {
        const q = searchFilter.toLowerCase();
        return (
          r.player_name.toLowerCase().includes(q) ||
          r.details.toLowerCase().includes(q) ||
          r.reported_by.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reports, categoryFilter, searchFilter]);

  return (
    <div className="space-y-6 text-xs text-white">
      <div>
        <h1 className="text-2xl font-serif font-bold">Player Report Cards</h1>
        <p className="text-[#e4c7dc] mt-1">
          Log officer conversations, warnings, chat conduct, or unshielded weeks.
          Logging <strong className="text-white">Unshielded</strong> two weeks in a row
          automatically flags the player in the Follow-up Queue.
        </p>
      </div>

      {/* Log New Report Card Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-4"
      >
        <div className="font-bold uppercase text-[#f9a8d4]">
          Log New Player Report Card
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Player Name
            </span>
            <input
              type="text"
              required
              list="nodc-roster-list"
              placeholder="Select or type player name..."
              value={playerName}
              onChange={(e) => {
                setPlayerName(e.target.value);
                setPlayerId("");
              }}
              className="w-full rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            />
            <datalist id="nodc-roster-list">
              {roster.map((m) => (
                <option key={m.player_name} value={m.player_name} />
              ))}
            </datalist>
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Incident / Topic
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Action / Severity
            </span>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            >
              <option value="note">Verbal Reminder / Note</option>
              <option value="warning">Official Warning</option>
              <option value="strike">Strike (Auto-Add to Follow-Ups)</option>
              <option value="commendation">Commendation / Good Standing</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Week (Monday UTC)
            </span>
            <input
              type="date"
              required
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value)}
              className="w-full rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Logged By (Officer)
            </span>
            <input
              type="text"
              placeholder="e.g. Nevermore / HamPanties"
              value={reportedBy}
              onChange={(e) => setReportedBy(e.target.value)}
              className="w-full rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
            Notes / What Was Discussed
          </span>
          <textarea
            rows={3}
            placeholder="e.g. Spoke with them about keeping shield up during Kill Event, or warned about language in alliance chat..."
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="w-full rounded-lg border border-[#6b305b] bg-[#220d1c] p-2.5 text-white placeholder-[#9d6e8f]"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4] disabled:opacity-50"
        >
          {submitting ? "Saving Report Card..." : "Save Report Card"}
        </button>
      </form>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-[#33142b] border border-[#6b305b] text-[#f9a8d4]">
          {statusMsg}
        </div>
      )}

      {/* Report Card History & Search */}
      <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="font-bold uppercase text-[#f9a8d4]">
            Report Card Log ({filteredReports.length})
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Search player or note..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            >
              <option value="ALL">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-[#e4c7dc]">Loading report cards...</div>
        ) : filteredReports.length === 0 ? (
          <div className="text-[#e4c7dc]">No report cards logged yet.</div>
        ) : (
          <div className="space-y-2.5">
            {filteredReports.map((r) => {
              const totalCount =
                playerIncidentCounts.get(r.player_name.toLowerCase()) || 0;
              const catLabel =
                CATEGORIES.find((c) => c.value === r.category)?.label || r.category;

              return (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-[#220d1c] border border-[#5c274e] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/?player=${encodeURIComponent(r.player_id)}`}
                        className="font-bold text-sm text-white hover:text-[#f9a8d4] underline"
                      >
                        <PlayerLink playerName={r.player_name} />
                      </Link>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#471d3c] text-[#f9a8d4]">
                        {catLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          r.severity === "strike"
                            ? "bg-rose-500/20 text-rose-300"
                            : r.severity === "warning"
                            ? "bg-amber-500/20 text-amber-300"
                            : r.severity === "commendation"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-500/20 text-slate-300"
                        }`}
                      >
                        {r.severity}
                      </span>
                      {totalCount > 1 && r.category !== "POSITIVE_MVP" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                          {totalCount} total reports on file
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] text-[#e4c7dc]">
                      Week of {r.week_start_date} · Logged by{" "}
                      <strong className="text-white">{r.reported_by}</strong>
                    </span>
                  </div>

                  {r.details && (
                    <p className="text-xs text-[#e4c7dc] pt-1">{r.details}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

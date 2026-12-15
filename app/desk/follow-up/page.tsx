"use client";
import { PlayerLink } from "@/components/PlayerProfileModal";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type FollowUp = {
  id: number;
  player_id: string;
  player_name: string;
  reason: string;
  status: string;
  officer_note: string;
  snooze_until?: string | null;
  updated_at: string;
};

type TabKey = "open" | "check_back" | "warned" | "excused" | "resolved";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "open", label: "Needs Attention" },
  { key: "check_back", label: "Check Back (1w)" },
  { key: "warned", label: "Warned" },
  { key: "excused", label: "Excused" },
  { key: "resolved", label: "Results / Resolved" },
];

export default function DeskFollowUpPage() {
  const [items, setItems] = useState<FollowUp[]>([]);
  const [filter, setFilter] = useState<TabKey>("open");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanningDuel, setScanningDuel] = useState(false);
  const [duelMode, setDuelMode] = useState<"daily" | "weekly">("daily");
  const [duelTargetM, setDuelTargetM] = useState<number>(3);

  async function loadFollowUps() {
    setLoading(true);
    try {
      const res = await fetch("/api/desk/followups");
      const data = await res.json();
      setItems(data.followups || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFollowUps();
  }, []);

  async function runAutoScan() {
    setScanning(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/desk/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "auto-scan" }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ ${data.message}`);
        loadFollowUps();
      } else {
        setStatusMsg(`❌ ${data.error}`);
      }
    } finally {
      setScanning(false);
    }
  }

  async function runDuelScan() {
    setScanningDuel(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/desk/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "scan-duel-18m",
          threshold_mode: duelMode,
          threshold_millions: duelTargetM,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ ${data.message}`);
        loadFollowUps();
      } else {
        setStatusMsg(`❌ ${data.error}`);
      }
    } finally {
      setScanningDuel(false);
    }
  }

  async function updateItem(
    item: FollowUp,
    nextStatus: string,
    nextNote: string,
    snoozeDays?: number
  ) {
    const snoozeUntil =
      snoozeDays && snoozeDays > 0
        ? new Date(Date.now() + snoozeDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const res = await fetch("/api/desk/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        reason: item.reason,
        status: nextStatus,
        officer_note: nextNote,
        snooze_until: snoozeUntil,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(
        `✅ Updated ${item.player_name} (${
          nextStatus === "check_back" ? "Check Back in 1 Week" : nextStatus
        })`
      );
      loadFollowUps();
    } else {
      setStatusMsg(`❌ ${data.error}`);
    }
  }

  function getEffectiveBucket(item: FollowUp): TabKey {
    const st = (item.status || "open").toLowerCase();
    if (st === "check_back") {
      if (item.snooze_until && new Date(item.snooze_until).getTime() > Date.now()) {
        return "check_back";
      }
      return "open";
    }
    if (st === "warned") return "warned";
    if (st === "excused") return "excused";
    if (st === "resolved") return "resolved";
    return "open";
  }

  const counts: Record<TabKey, number> = {
    open: 0,
    check_back: 0,
    warned: 0,
    excused: 0,
    resolved: 0,
  };
  for (const item of items) {
    counts[getEffectiveBucket(item)]++;
  }

  const visible = items.filter((i) => getEffectiveBucket(i) === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">Follow-up Queue</h1>
          <p className="text-xs text-[#e4c7dc] mt-1">
            Track inactive players, customizable weekly duel baselines, and officer warnings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#33142b] border border-[#f472b6]">
            <span className="text-[11px] font-bold text-[#f9a8d4]">Duel &lt;</span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={duelTargetM}
              onChange={(e) => setDuelTargetM(Number(e.target.value) || 0)}
              className="w-14 rounded bg-[#220d1c] border border-[#6b305b] px-1.5 py-0.5 text-center text-xs font-bold text-white"
            />
            <span className="text-[11px] font-bold text-[#f9a8d4]">M</span>
            <select
              value={duelMode}
              onChange={(e) => {
                const next = e.target.value as "daily" | "weekly";
                setDuelMode(next);
                setDuelTargetM(next === "daily" ? 3 : 18);
              }}
              className="rounded bg-[#220d1c] border border-[#6b305b] px-1.5 py-0.5 text-[11px] text-white"
            >
              <option value="daily">/ day</option>
              <option value="weekly">/ week</option>
            </select>
            <button
              onClick={runDuelScan}
              disabled={scanningDuel || scanning}
              className="ml-1 px-2.5 py-1 rounded bg-[#f472b6] text-[#180713] font-bold text-[11px] hover:bg-[#f9a8d4] disabled:opacity-50"
            >
              {scanningDuel ? "Scanning..." : "Scan"}
            </button>
          </div>

          <button
            onClick={runAutoScan}
            disabled={scanning || scanningDuel}
            className="px-3.5 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50"
          >
            {scanning ? "Scanning Roster..." : "Scan Inactive / 0 Donations"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              filter === tab.key
                ? "bg-[#f472b6] text-[#180713]"
                : "bg-[#33142b] text-[#e4c7dc] hover:bg-[#471d3c]"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                filter === tab.key
                  ? "bg-[#180713]/20 text-[#180713]"
                  : "bg-[#220d1c] text-[#f9a8d4]"
              }`}
            >
              {counts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-[#33142b] border border-[#6b305b] text-xs text-[#f9a8d4]">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-[#e4c7dc]">Loading follow-ups...</div>
      ) : visible.length === 0 ? (
        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] text-xs text-[#e4c7dc]">
          No follow-ups in{" "}
          <strong>{TABS.find((t) => t.key === filter)?.label}</strong> right now.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => {
            const effectiveStatus = getEffectiveBucket(item);
            return (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <Link
                        href={`/?player=${item.player_id}`}
                        className="font-bold text-sm text-white hover:text-[#f9a8d4] underline"
                      >
<PlayerLink playerName={item.player_name} />
                      </Link>
                      <Link
                        href={`/desk/report-cards?player_id=${encodeURIComponent(
                          item.player_id
                        )}&player_name=${encodeURIComponent(item.player_name)}`}
                        className="text-[11px] text-[#f9a8d4] hover:text-white underline"
                      >
                        + Report Card
                      </Link>
                    </div>
                    <div className="text-xs text-[#e4c7dc] mt-0.5">
                      Reason: {item.reason}
                    </div>
                    {effectiveStatus === "check_back" && item.snooze_until && (
                      <div className="text-[11px] text-amber-300 mt-1">
                        ⏰ Re-opens on{" "}
                        {new Date(item.snooze_until).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </div>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#471d3c] text-[#f9a8d4] uppercase">
                    {effectiveStatus === "check_back" ? "check back (1w)" : effectiveStatus}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(["open", "warned", "excused", "resolved"] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => {
                        const note =
                          window.prompt("Officer note:", item.officer_note || "") ??
                          item.officer_note;
                        updateItem(item, st, note);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize ${
                        effectiveStatus === st
                          ? "bg-[#f472b6] text-[#180713]"
                          : "bg-[#220d1c] text-[#e4c7dc] hover:bg-[#471d3c]"
                      }`}
                    >
                      Mark {st}
                    </button>
                  ))}

                  <button
                    onClick={() => {
                      const note =
                        window.prompt(
                          "Note before 1-week check back:",
                          item.officer_note || ""
                        ) ?? item.officer_note;
                      updateItem(item, "check_back", note, 7);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                      effectiveStatus === "check_back"
                        ? "bg-amber-400 text-[#180713]"
                        : "bg-[#220d1c] text-amber-300 border border-amber-500/40 hover:bg-[#471d3c]"
                    }`}
                  >
                    ⏰ Check Back (1w)
                  </button>
                </div>

                {item.officer_note && (
                  <div className="text-xs text-[#f9a8d4] bg-[#220d1c] p-2.5 rounded-lg border border-[#5c274e]">
                    Note: {item.officer_note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

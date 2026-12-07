"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type FollowUp = {
  id: number;
  player_id: string;
  player_name: string;
  reason: string;
  status: string;
  officer_note: string;
  updated_at: string;
};

export default function DeskFollowUpPage() {
  const [items, setItems] = useState<FollowUp[]>([]);
  const [filter, setFilter] = useState<"active" | "resolved">("active");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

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

  async function updateItem(item: FollowUp, nextStatus: string, nextNote: string) {
    const res = await fetch("/api/desk/followups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        reason: item.reason,
        status: nextStatus,
        officer_note: nextNote,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`✅ Updated ${item.player_name} (${nextStatus})`);
      loadFollowUps();
    } else {
      setStatusMsg(`❌ ${data.error}`);
    }
  }

  const visible = items.filter((i) =>
    filter === "active" ? i.status !== "resolved" : i.status === "resolved"
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-serif font-bold">Follow-up Queue</h1>
          <p className="text-xs text-[#e4c7dc] mt-1">
            Track inactive players, missed events, and officer warnings.
          </p>
        </div>

        <button
          onClick={runAutoScan}
          disabled={scanning}
          className="px-3.5 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50 shrink-0"
        >
          {scanning ? "Scanning Roster..." : "Scan Inactive / 0 Donations"}
        </button>
      </div>

      <div className="flex gap-2">
        {(["active", "resolved"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
              filter === tab
                ? "bg-[#f472b6] text-[#180713]"
                : "bg-[#33142b] text-[#e4c7dc] hover:bg-[#471d3c]"
            }`}
          >
            {tab}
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
          No {filter} follow-ups right now.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Link
                    href={`/?player=${item.player_id}`}
                    className="font-bold text-sm text-white hover:text-[#f9a8d4] underline"
                  >
                    {item.player_name}
                  </Link>
                  <div className="text-xs text-[#e4c7dc] mt-0.5">Reason: {item.reason}</div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#471d3c] text-[#f9a8d4] uppercase">
                  {item.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {["open", "warned", "excused", "resolved"].map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      const note =
                        window.prompt("Officer note:", item.officer_note || "") ??
                        item.officer_note;
                      updateItem(item, st, note);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize ${
                      item.status === st
                        ? "bg-[#f472b6] text-[#180713]"
                        : "bg-[#220d1c] text-[#e4c7dc] hover:bg-[#471d3c]"
                    }`}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>

              {item.officer_note && (
                <div className="text-xs text-[#f9a8d4] bg-[#220d1c] p-2.5 rounded-lg border border-[#5c274e]">
                  Note: {item.officer_note}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

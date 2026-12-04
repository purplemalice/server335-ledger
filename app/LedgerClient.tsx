"use client";

import React, { useState } from "react";
import { AllianceDelta } from "@/lib/ledger";

export interface KvkScoreInfo {
  kvkRank: number | null;
  kvkPoints: number;
  battlePoints: number;
  kvkWeek: string;
  kvkStage: string;
}

function formatCompact(num: number, exact = false): string {
  if (exact) return num.toLocaleString();
  const abs = Math.abs(num);
  const sign = num < 0 ? "−" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return `${sign}${abs}`;
}

export default function LedgerClient({
  events,
  selectedEventId,
  alliances,
  kvkByAlliance = {},
}: {
  events: Array<{ id: number; name: string }>;
  selectedEventId: number | null;
  alliances: AllianceDelta[];
  kvkByAlliance?: Record<string, KvkScoreInfo>;
}) {
  const [exactNumbers, setExactNumbers] = useState(false);
  const [expandedAlliance, setExpandedAlliance] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const [adminPassword, setAdminPassword] = useState("");
  const [eventName, setEventName] = useState("KvK · Round 1");
  const [snapshotType, setSnapshotType] = useState("start");
  const [kvkWeek, setKvkWeek] = useState("");
  const [csvText, setCsvText] = useState("");
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [syncingApi, setSyncingApi] = useState(false);

  async function handleLastAsylumSync() {
    if (!adminPassword.trim()) {
      setUploadStatus("Error: Enter your Admin Password first.");
      return;
    }
    if (!eventName.trim()) {
      setUploadStatus("Error: Enter an Event Name first.");
      return;
    }

    setSyncingApi(true);
    setUploadStatus("Pulling all Server 335 alliances, rosters, and KvK results from LastAsylum.gg...");

    try {
      const res = await fetch("/api/sync-lastasylum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminPassword,
          eventName,
          snapshotType,
          kvkWeek,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setUploadStatus(`Error: ${data.error || "LastAsylum sync failed"}`);
      } else {
        setUploadStatus(
          `Synced ${data.alliancesSynced} alliances, ${data.playersSynced} players, and ${data.kvkAlliancesSynced} KvK rankings! Refreshing...`
        );
        setTimeout(() => window.location.reload(), 1200);
      }
    } catch (err) {
      setUploadStatus(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setSyncingApi(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setUploadStatus(null);

    try {
      const lines = csvText
        .trim()
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0);
      if (lines.length < 2) {
        setUploadStatus("Error: Paste CSV with a header row plus at least 1 player row.");
        setSubmitting(false);
        return;
      }

      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(",").map((c) => c.trim());
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => {
          obj[h] = cols[i] ?? "";
        });
        return obj;
      });

      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword, eventName, snapshotType, rows }),
      });
      const data = await res.json();

      if (!res.ok) {
        setUploadStatus(`Error: ${data.error || "Upload failed"}`);
      } else {
        setUploadStatus(`Uploaded ${data.count} player rows! Refreshing...`);
        setTimeout(() => window.location.reload(), 1000);
      }
    } catch (err) {
      setUploadStatus(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4efe6] text-[#2c2520] font-serif">
      <header className="bg-[#5a2338] text-[#f4efe6] px-6 py-3 flex flex-wrap justify-between items-center gap-4">
        <div className="font-bold tracking-wide text-lg">
          Server 335 · Event Ledger
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={exactNumbers}
              onChange={(e) => setExactNumbers(e.target.checked)}
            />
            Exact numbers
          </label>
          <button
            onClick={() => setShowUpload(!showUpload)}
            className="px-3 py-1 text-xs bg-[#f4efe6] text-[#5a2338] font-sans font-semibold rounded hover:bg-[#e6dec8]"
          >
            {showUpload ? "Close Sync / Upload" : "+ Officer Sync / Upload"}
          </button>
        </div>
      </header>

      {showUpload && (
        <section className="max-w-3xl mx-auto mt-6 p-5 bg-[#faf6ee] border border-[#b8aa96] rounded shadow-sm font-sans text-sm space-y-5">
          <div>
            <h2 className="font-bold text-base mb-1 text-[#5a2338]">
              1. One-Click Sync from LastAsylum.gg (All Server 335 + KvK)
            </h2>
            <p className="text-xs text-[#6e6257] mb-3">
              Pulls all Server 335 alliances, full member rosters (Might & Kills), and KvK alliance & battle rankings automatically.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 mb-3">
              <input
                type="password"
                placeholder="Admin Password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
              />
              <input
                type="text"
                placeholder="Event Name (e.g. KvK 12/06)"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
              />
              <select
                value={snapshotType}
                onChange={(e) => setSnapshotType(e.target.value)}
                className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white"
              >
                <option value="start">START Snapshot</option>
                <option value="end">END Snapshot</option>
              </select>
              <input
                type="text"
                placeholder="KvK Week (optional YYYY-MM-DD)"
                value={kvkWeek}
                onChange={(e) => setKvkWeek(e.target.value)}
                className="border border-[#b8aa96] rounded px-2.5 py-1.5 bg-white text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleLastAsylumSync}
              disabled={syncingApi || submitting}
              className="px-4 py-2 bg-[#234d38] text-white rounded font-semibold hover:bg-[#1a3a2a] disabled:opacity-50"
            >
              {syncingApi
                ? "Syncing Server 335 & KvK..."
                : `Sync All Server 335 + KvK (${snapshotType.toUpperCase()})`}
            </button>
          </div>

          {uploadStatus && (
            <div className="p-2.5 rounded bg-[#efe8da] border border-[#d6cbb8] text-xs font-medium text-[#5a2338]">
              {uploadStatus}
            </div>
          )}

          <div className="border-t border-[#d6cbb8] pt-4">
            <h3 className="font-bold text-sm mb-1 text-[#5a2338]">
              2. Manual CSV Backup Upload
            </h3>
            <p className="text-xs text-[#6e6257] mb-2">
              Columns:{" "}
              <code className="bg-[#efe8da] px-1 rounded">
                alliance_tag,alliance_name,player_id,player_name,might,kills
              </code>
            </p>
            <form onSubmit={handleUpload} className="space-y-2.5">
              <textarea
                rows={4}
                required
                placeholder={`alliance_tag,alliance_name,player_id,player_name,might,kills\nNODC,NODC Alliance,101,HamPanties,125000000,4500000`}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full border border-[#b8aa96] rounded p-2 font-mono text-xs bg-white"
              />
              <button
                type="submit"
                disabled={submitting || syncingApi}
                className="px-4 py-1.5 bg-[#5a2338] text-white rounded font-semibold hover:bg-[#471b2c] disabled:opacity-50"
              >
                {submitting ? "Uploading..." : "Save Manual CSV Snapshot"}
              </button>
            </form>
          </div>
        </section>
      )}

      <main className="max-w-5xl mx-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6cbb8] pb-3 mb-4">
          <h1 className="text-2xl font-bold">
            {events.find((e) => e.id === selectedEventId)?.name ||
              "No Events Recorded Yet"}
          </h1>
          {events.length > 1 && (
            <select
              value={selectedEventId ?? ""}
              onChange={(e) => {
                window.location.href = `/?event=${e.target.value}`;
              }}
              className="border border-[#b8aa96] bg-[#faf6ee] rounded px-3 py-1 text-sm"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {alliances.length === 0 ? (
          <div className="p-8 text-center bg-[#faf6ee] border border-[#d6cbb8] rounded text-[#6e6257]">
            No snapshot data found for Server 335 yet. Click{" "}
            <strong>+ Officer Sync / Upload</strong> in the top right to pull
            your first live Server 335 + KvK snapshot from LastAsylum.gg.
          </div>
        ) : (
          <div className="divide-y divide-[#d6cbb8] border border-[#d6cbb8] bg-[#faf6ee] rounded">
            {alliances.map((a, idx) => {
              const hasRosterChange = a.membersJoined > 0 || a.membersLeft > 0;
              const mightPct =
                a.startMight > 0
                  ? ((a.totalMightDelta / a.startMight) * 100).toFixed(1)
                  : "0.0";
              const kvk = kvkByAlliance[a.allianceId];

              return (
                <div key={a.allianceId} className="p-4">
                  <div className="grid grid-cols-12 items-center gap-2">
                    <div className="col-span-5 font-semibold text-base">
                      <div>
                        <span className="text-[#7a6e63] mr-2">#{idx + 1}</span>
                        [{a.tag}] {a.name}
                      </div>
                      {kvk && kvk.kvkPoints > 0 && (
                        <div className="mt-1 flex flex-wrap gap-2 text-xs font-sans font-normal text-[#5a2338]">
                          <span className="bg-[#efe8da] px-2 py-0.5 rounded">
                            KvK{kvk.kvkRank ? ` #${kvk.kvkRank}` : ""}:{" "}
                            <strong>{formatCompact(kvk.kvkPoints, exactNumbers)}</strong> pts
                          </span>
                          {kvk.battlePoints > 0 && (
                            <span className="bg-[#efe8da] px-2 py-0.5 rounded">
                              Battle:{" "}
                              <strong>{formatCompact(kvk.battlePoints, exactNumbers)}</strong>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="col-span-3 text-right">
                      <div className="font-bold">
                        {formatCompact(a.endMight, exactNumbers)}
                      </div>
                      <div
                        className={`text-xs ${
                          a.totalMightDelta < 0
                            ? "text-red-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {a.totalMightDelta >= 0 ? "▲ +" : "▼ "}
                        {formatCompact(a.totalMightDelta, exactNumbers)} (
                        {mightPct}%)
                        {hasRosterChange && " *"}
                      </div>
                    </div>

                    <div className="col-span-2 text-right">
                      <div className="font-bold">
                        {formatCompact(a.endKills, exactNumbers)}
                      </div>
                      <div className="text-xs text-emerald-700">
                        ▲ +{formatCompact(a.organicKillsDelta, exactNumbers)}
                        {hasRosterChange && " *"}
                      </div>
                    </div>

                    <div className="col-span-2 text-right">
                      <button
                        onClick={() =>
                          setExpandedAlliance(
                            expandedAlliance === a.allianceId
                              ? null
                              : a.allianceId
                          )
                        }
                        className="px-3 py-1 text-xs border border-[#b8aa96] rounded hover:bg-[#ebe3d5]"
                      >
                        {expandedAlliance === a.allianceId
                          ? "Hide ▲"
                          : "Details ▾"}
                      </button>
                    </div>
                  </div>

                  {hasRosterChange && (
                    <div className="mt-2 text-xs text-[#6e6257] bg-[#efe8da] px-3 py-1.5 rounded">
                      * Roster change: {a.membersJoined} joined (
                      {formatCompact(a.joinedMightDelta, exactNumbers)} Might, +
                      {formatCompact(a.joinedKillsDelta, exactNumbers)} Kills) ·{" "}
                      {a.membersLeft} left (
                      {formatCompact(a.leftMightDelta, exactNumbers)} Might)
                    </div>
                  )}

                  {expandedAlliance === a.allianceId && (
                    <div className="mt-3 pt-3 border-t border-[#e0d6c5] max-h-64 overflow-y-auto text-xs">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[#7a6e63]">
                            <th className="py-1">Member</th>
                            <th className="py-1">Status</th>
                            <th className="py-1 text-right">Might Δ</th>
                            <th className="py-1 text-right">Kills Δ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ece3d5]">
                          {a.memberBreakdown.map((m) => (
                            <tr key={m.playerId}>
                              <td className="py-1 font-medium">
                                {m.playerName}
                              </td>
                              <td className="py-1 capitalize text-[#7a6e63]">
                                {m.status}
                              </td>
                              <td className="py-1 text-right">
                                {m.mightDelta >= 0 ? "+" : ""}
                                {formatCompact(m.mightDelta, exactNumbers)}
                              </td>
                              <td className="py-1 text-right font-semibold text-emerald-800">
                                +{formatCompact(m.killsDelta, exactNumbers)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

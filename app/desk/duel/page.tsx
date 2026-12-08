"use client";

import React, { useEffect, useMemo, useState } from "react";
import Tesseract from "tesseract.js";

type DuelEntry = {
  id?: number;
  player_name: string;
  points: number;
  week_start_date: string;
};

type ParsedDraftRow = {
  player_name: string;
  points: number;
};

function getCurrentWeekMondayUtc() {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday)
  );
  return monday.toISOString().slice(0, 10);
}

function parsePointsToken(raw: string): number {
  const clean = raw.replace(/,/g, "").trim();
  const match = clean.match(/^([0-9]+(?:\.[0-9]+)?)\s*([kKmMbB])?$/);
  if (!match) return 0;
  const base = Number(match[1]);
  if (Number.isNaN(base)) return 0;
  const suffix = (match[2] || "").toUpperCase();
  if (suffix === "B") return Math.round(base * 1_000_000_000);
  if (suffix === "M") return Math.round(base * 1_000_000);
  if (suffix === "K") return Math.round(base * 1_000);
  return Math.round(base);
}

function parseOcrLines(text: string): ParsedDraftRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: ParsedDraftRow[] = [];
  for (const line of lines) {
    const tokenMatch = line.match(/([0-9][0-9,\.]*\s*[kKmMbB]?)\s*$/);
    if (!tokenMatch) continue;
    const points = parsePointsToken(tokenMatch[1]);
    if (points <= 0) continue;

    const namePart = line
      .slice(0, tokenMatch.index)
      .replace(/^[#\-•*\d.\s]+/, "")
      .replace(/[|]+/g, " ")
      .trim();

    if (namePart.length >= 2) {
      rows.push({ player_name: namePart, points });
    }
  }
  return rows;
}

function formatPts(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function AllianceDuelPage() {
  const [weekStart, setWeekStart] = useState(getCurrentWeekMondayUtc());
  const [saveMode, setSaveMode] = useState<"set" | "add">("set");
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [draftRows, setDraftRows] = useState<ParsedDraftRow[]>([]);
  const [savedRows, setSavedRows] = useState<DuelEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function loadWeek(targetWeek: string) {
    const res = await fetch(
      `/api/desk/duel-points?week=${encodeURIComponent(targetWeek)}`
    );
    if (res.ok) {
      const data = await res.json();
      setSavedRows(Array.isArray(data.contributions) ? data.contributions : []);
    }
  }

  useEffect(() => {
    loadWeek(weekStart).catch(() => {});
  }, [weekStart]);

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setScanning(true);
    setStatus(null);
    const aggregated: ParsedDraftRow[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setScanProgress(`Scanning screenshot ${i + 1} of ${files.length} (${file.name})...`);
        const result = await Tesseract.recognize(file, "eng");
        const extracted = parseOcrLines(result.data.text || "");
        aggregated.push(...extracted);
      }

      setDraftRows((prev) => [...prev, ...aggregated]);
      setScanProgress(null);
      setStatus(
        `Extracted ${aggregated.length} rows from ${files.length} screenshot(s). Review or edit any name/points below before saving.`
      );
    } catch (err: any) {
      setScanProgress(null);
      setStatus(`Error scanning screenshot: ${err?.message || "OCR failed"}`);
    } finally {
      setScanning(false);
    }
  }

  async function handleSaveDraft() {
    if (draftRows.length === 0) return;
    setSaving(true);
    setStatus(null);

    try {
      const res = await fetch("/api/desk/duel-points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week_start_date: weekStart,
          mode: saveMode,
          entries: draftRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error || "Save failed"}`);
      } else {
        setDraftRows([]);
        setStatus(data.message);
        await loadWeek(weekStart);
      }
    } catch {
      setStatus("Network error saving duel points.");
    } finally {
      setSaving(false);
    }
  }

  const totalAlliancePoints = useMemo(
    () => savedRows.reduce((sum, r) => sum + Number(r.points || 0), 0),
    [savedRows]
  );

  return (
    <div className="space-y-6 text-xs text-white">
      <div>
        <h1 className="text-2xl font-serif font-bold">Weekly Alliance Duel Tracker</h1>
        <p className="text-[#e4c7dc] mt-1">
          Upload duel leaderboard screenshots, verify extracted point totals, and track member contributions for the week.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Duel Week (Monday UTC)
            </span>
            <input
              type="date"
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value)}
              className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              On Save Mode
            </span>
            <select
              value={saveMode}
              onChange={(e) => setSaveMode(e.target.value as "set" | "add")}
              className="rounded-lg border border-[#6b305b] bg-[#220d1c] px-3 py-1.5 text-white"
            >
              <option value="set">Set / Overwrite Week Total</option>
              <option value="add">Add Points to Existing Week Total</option>
            </select>
          </label>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
            Upload Leaderboard Screenshots
          </label>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={scanning}
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="text-xs text-[#e4c7dc] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#f472b6] file:text-[#180713] file:font-bold hover:file:bg-[#f9a8d4]"
          />
          {scanProgress && <div className="text-[#f9a8d4] animate-pulse">{scanProgress}</div>}
        </div>

        {draftRows.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-[#5c274e]">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase text-[#f9a8d4]">
                Review Extracted Entries ({draftRows.length})
              </span>
              <button
                type="button"
                onClick={() => setDraftRows((prev) => [...prev, { player_name: "", points: 0 }])}
                className="px-2.5 py-1 rounded bg-[#471d3c] hover:bg-[#5c274e] font-semibold"
              >
                + Add Row
              </button>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {draftRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Player name"
                    value={row.player_name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, player_name: val } : r))
                      );
                    }}
                    className="flex-1 rounded-lg border border-[#6b305b] bg-[#220d1c] px-2.5 py-1.5 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Points"
                    value={row.points}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setDraftRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, points: val } : r))
                      );
                    }}
                    className="w-36 rounded-lg border border-[#6b305b] bg-[#220d1c] px-2.5 py-1.5 text-white text-right"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraftRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="px-2 py-1.5 rounded bg-[#220d1c] border border-[#6b305b] text-rose-300"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveDraft}
                className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4] disabled:opacity-50"
              >
                {saving ? "Saving..." : `Save ${draftRows.length} Contributions`}
              </button>
              <button
                type="button"
                onClick={() => setDraftRows([])}
                className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-[#e4c7dc]"
              >
                Clear Draft
              </button>
            </div>
          </div>
        )}

        {status && (
          <div className="p-2.5 rounded-lg bg-[#220d1c] border border-[#6b305b] text-[#f9a8d4]">
            {status}
          </div>
        )}
      </div>

      <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold uppercase text-[#f9a8d4]">
            Week of {weekStart} Leaderboard ({savedRows.length} members)
          </div>
          <div className="text-emerald-300 font-bold">
            Alliance Total: {formatPts(totalAlliancePoints)} pts
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-[#5c274e] text-[#f9a8d4] uppercase text-[11px]">
                <th className="py-2">#</th>
                <th className="py-2">Member</th>
                <th className="py-2 text-right">Weekly Points</th>
                <th className="py-2 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#471d3c]">
              {savedRows.map((row, idx) => {
                const share =
                  totalAlliancePoints > 0
                    ? ((Number(row.points) / totalAlliancePoints) * 100).toFixed(1)
                    : "0.0";
                return (
                  <tr key={`${row.player_name}-${idx}`}>
                    <td className="py-2 text-[#f9a8d4]">{idx + 1}</td>
                    <td className="py-2 font-semibold">{row.player_name}</td>
                    <td className="py-2 text-right font-bold text-emerald-300">
                      {formatPts(Number(row.points || 0))}
                    </td>
                    <td className="py-2 text-right text-[#e4c7dc]">{share}%</td>
                  </tr>
                );
              })}
              {savedRows.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-[#e4c7dc]">
                    No Alliance Duel points logged for {weekStart} yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

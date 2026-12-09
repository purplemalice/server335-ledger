"use client";

import React, { useEffect, useMemo, useState } from "react";
import Tesseract from "tesseract.js";
import {
  matchExtractedDuelRows,
  type MatchedDuelRow as ParsedDraftRow,
  type RawDuelRow,
} from "@/lib/duelRosterMatcher";

type DuelEntry = {
  id?: number;
  player_name: string;
  points: number;
  week_start_date: string;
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

function isNoiseLine(line: string): boolean {
  const lower = line.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === "daily" ||
    lower === "weekly" ||
    lower === "rank" ||
    lower === "player" ||
    lower === "point" ||
    lower === "points" ||
    lower === "my alliance"
  ) {
    return true;
  }
  if (/^no\s*discord$/i.test(lower)) return true;
  return false;
}

function parseOcrLines(text: string): RawDuelRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: RawDuelRow[] = [];
  for (const line of lines) {
    if (isNoiseLine(line)) continue;

    const tokenMatch = line.match(/([0-9][0-9,\.]*\s*[kKmMbB]?)\s*$/);
    if (!tokenMatch) continue;
    const points = parsePointsToken(tokenMatch[1]);
    if (points <= 0) continue;

    const namePart = line
      .slice(0, tokenMatch.index)
      .replace(/^[#\-•*\d.\s]+/, "")
      .replace(/\[[^\]]*\].*$/, "")
      .replace(/no\s*discord.*$/i, "")
      .replace(/[|]+/g, " ")
      .trim();

    if (namePart.length >= 2 && !isNoiseLine(namePart)) {
      rows.push({ player_name: namePart, points });
    }
  }
  return rows;
}

function parseWordsIntoRows(
  words: Array<{
    text?: string;
    bbox?: { x0: number; y0: number; x1: number; y1: number };
  }>
): RawDuelRow[] {
  const cleanWords = words
    .map((w) => ({
      text: (w.text || "").trim(),
      x0: w.bbox?.x0 ?? 0,
      y0: w.bbox?.y0 ?? 0,
      x1: w.bbox?.x1 ?? 0,
      y1: w.bbox?.y1 ?? 0,
    }))
    .filter((w) => w.text.length > 0);

  if (cleanWords.length === 0) return [];

  const bands: Array<{ cy: number; items: typeof cleanWords }> = [];
  for (const w of cleanWords) {
    const cy = (w.y0 + w.y1) / 2;
    const band = bands.find((b) => Math.abs(b.cy - cy) <= 22);
    if (band) {
      band.items.push(w);
      band.cy =
        band.items.reduce((acc, it) => acc + (it.y0 + it.y1) / 2, 0) /
        band.items.length;
    } else {
      bands.push({ cy, items: [w] });
    }
  }

  bands.sort((a, b) => a.cy - b.cy);

  const rows: RawDuelRow[] = [];
  for (const band of bands) {
    const sorted = [...band.items].sort((a, b) => a.x0 - b.x0);

    let pts = 0;
    let ptsIdx = -1;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const candidatePts = parsePointsToken(sorted[i].text);
      if (candidatePts >= 1000) {
        pts = candidatePts;
        ptsIdx = i;
        break;
      }
    }
    if (pts <= 0 || ptsIdx <= 0) continue;

    const leftTokens = sorted
      .slice(0, ptsIdx)
      .map((t) => t.text)
      .filter((txt) => {
        const low = txt.toLowerCase();
        if (/^[#\-•*\d.,]+$/.test(txt)) return false;
        if (
          low === "rank" ||
          low === "player" ||
          low === "point" ||
          low === "points"
        ) {
          return false;
        }
        if (low.includes("discord") || low.includes("[nodc]") || low === "nodc") {
          return false;
        }
        return true;
      });

    const playerName = leftTokens.join(" ").replace(/[|]+/g, " ").trim();
    if (playerName.length >= 2 && !isNoiseLine(playerName)) {
      rows.push({ player_name: playerName, points: pts });
    }
  }

  return rows;
}

function parseQuickPasteLines(rawText: string): RawDuelRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: RawDuelRow[] = [];
  for (const line of lines) {
    const tokenMatch = line.match(/([0-9][0-9,\.]*\s*[kKmMbB]?)\s*$/);
    if (!tokenMatch) continue;
    const points = parsePointsToken(tokenMatch[1]);
    if (points <= 0) continue;

    const namePart = line
      .slice(0, tokenMatch.index)
      .replace(/^[#\-•*\d.\s]+/, "")
      .replace(/[,\t|]+/g, " ")
      .trim();

    if (namePart.length >= 1) {
      rows.push({ player_name: namePart, points });
    }
  }
  return rows;
}

async function prepareLeaderboardImageForOcr(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const sx = 0;
    const sy = Math.round(bitmap.height * 0.19);
    const sw = bitmap.width;
    const sh = Math.round(bitmap.height * 0.64);

    const scale = 2.5;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);

    const ctx = canvas.getContext("2d");
    if (!ctx) return URL.createObjectURL(file);

    ctx.filter = "contrast(1.45) brightness(1.05)";
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

function formatPts(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

const INITIAL_NODC_ROSTER = [
  "HamPanties",
  "Ksenie",
  "DrSicAmego",
  "summergrace93",
  "Msdubs",
  "12shadow0",
  "DrKohakuStone",
  "DrBubonicBouncer",
  "DrCinnamonBuns",
  "CJ412",
  "Señor-SnowbaLL",
  "Mollyb19",
  "Jannylbl",
  "Dunstable",
  "areeo",
  "Pablo-111",
  "DaGrinch",
  "Fullánk",
  "SaintMeliora",
  "azul-azul",
  "HelloClitty",
  "limoman",
  "Truckman",
  "WolframPlague",
  "GeneralDSolo",
  "HamBoxers",
  "nakiris",
  "Mewzu",
  "Clumsyhippo",
  "DrDoomfenshmirtzy",
  "JoMass",
  "WarriorM26",
  "DraCandle",
  "R€D•R€AP€R",
  "DenverDeeMarie",
  "SevoSays",
  "CanadianMom",
  "Pice",
  "Belze2678",
  "Fizzgig96",
  "clrprsntdngr",
  "Audimc",
  "TheGrayHawk",
  "Leviticor",
  "StealthRat",
  "Darkrider317",
  "CoffeeFerret",
  "Greensmoke",
  "NardthegiantDoctor",
  "DrRuriStone",
  "FlimFlam",
  "sinir",
  "Dru-15",
  "DrKlopek",
  "Dark8Angel8",
  "TheDuchessDoom",
  "ClassClown",
  "nilf",
  "TacticalDoom",
  "Winhobbes",
  "GobbleFreak",
  "Thalgaren",
  "RemiLee",
  "Krillerkruller",
  "SalvageDoctor",
  "PlaugeDoctorDude",
  "VOLKEYY",
  "DoctorEDM",
  "MzKellz",
  "Marremelad",
  "thorncherry",
  "GatDan",
  "DrKellyx",
  "6cTCUOjg",
  "HazelGreene",
  "WillMaFingaDo",
  "~Emrys",
  "coyotefreepile",
  "meathouse",
  "Jaffa58",
  "ChildStoneSpy27",
  "Anarazell",
  "DazzaC",
  "HekateHekate",
  "moon1990-2",
  "angelichellfire",
  "DrAbery",
  "StarChild77",
  "Win1102",
  "AFC1903",
  "krystalmoonstar",
  "breezy44801",
  "DoctorNix25",
];

export default function AllianceDuelPage() {
  const [weekStart, setWeekStart] = useState(getCurrentWeekMondayUtc());
  const [saveMode, setSaveMode] = useState<"set" | "add">("set");
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [knownRoster, setKnownRoster] = useState<string[]>(INITIAL_NODC_ROSTER);
  const [draftRows, setDraftRows] = useState<ParsedDraftRow[]>([]);
  const [savedRows, setSavedRows] = useState<DuelEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [showQuickPaste, setShowQuickPaste] = useState(false);
  const [quickPasteText, setQuickPasteText] = useState("");

  async function loadWeek(targetWeek: string) {
    const res = await fetch(
      `/api/desk/duel-points?week=${encodeURIComponent(targetWeek)}`
    );
    if (res.ok) {
      const data = await res.json();
      const contribs: DuelEntry[] = Array.isArray(data.contributions)
        ? data.contributions
        : [];
      setSavedRows(contribs);

      const rosterFromApi: string[] = Array.isArray(data.rosterNames)
        ? data.rosterNames
        : Array.isArray(data.roster)
        ? data.roster
        : [];
      setKnownRoster((prev) =>
        Array.from(
          new Set([
            ...prev,
            ...rosterFromApi,
            ...contribs.map((c) => c.player_name).filter(Boolean),
          ])
        )
      );
    }
  }

  useEffect(() => {
    loadWeek(weekStart).catch(() => {});
  }, [weekStart]);

  const unreviewedCount = useMemo(
    () => draftRows.filter((r) => r.match_status === "needs-review").length,
    [draftRows]
  );

  function addParsedRowsToDraft(rawExtracted: RawDuelRow[], sourceLabel: string) {
    const existingPoints = new Set<number>([
      ...draftRows.map((r) => Number(r.points) || 0),
    ]);
    const matched = matchExtractedDuelRows(
      rawExtracted,
      knownRoster,
      existingPoints,
      0.35
    );

    setDraftRows((prev) => [...prev, ...matched]);
    const needsReview = matched.filter(
      (m) => m.match_status === "needs-review"
    ).length;

    setStatus(
      needsReview > 0
        ? `${sourceLabel}: auto-matched ${
            matched.length - needsReview
          } rows and flagged ${needsReview} unknown/unclear name(s) below.`
        : `${sourceLabel}: extracted and auto-matched ${matched.length} rows.`
    );
  }

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setScanning(true);
    setStatus(null);
    const rawExtracted: RawDuelRow[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setScanProgress(
          `Auto-cropping & scanning ${i + 1} of ${files.length} (${file.name})...`
        );
        const preparedUrl = await prepareLeaderboardImageForOcr(file);
        const result = await Tesseract.recognize(preparedUrl, "eng");
        const wordRows = Array.isArray((result.data as any).words)
          ? parseWordsIntoRows((result.data as any).words)
          : [];
        rawExtracted.push(
          ...(wordRows.length > 0
            ? wordRows
            : parseOcrLines(result.data.text || ""))
        );
      }

      setScanProgress(null);
      addParsedRowsToDraft(rawExtracted, `Scanned ${files.length} screenshot(s)`);
    } catch (err: any) {
      setScanProgress(null);
      setStatus(`Error scanning screenshot: ${err?.message || "OCR failed"}`);
    } finally {
      setScanning(false);
    }
  }

  function handleApplyQuickPaste() {
    const parsed = parseQuickPasteLines(quickPasteText);
    if (parsed.length === 0) {
      setStatus("No valid lines found. Format each line as: PlayerName 12,345,678");
      return;
    }
    addParsedRowsToDraft(parsed, `Quick-pasted ${parsed.length} row(s)`);
    setQuickPasteText("");
    setShowQuickPaste(false);
  }

  async function handleSaveDraft() {
    if (draftRows.length === 0) return;
    setSaving(true);
    setStatus(null);

    const payloadEntries = draftRows.map(({ player_name, points }) => ({
      player_name: player_name.trim(),
      points: Number(points) || 0,
    }));

    try {
      const res = await fetch("/api/desk/duel-points", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          week_start_date: weekStart,
          mode: saveMode,
          entries: payloadEntries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error || "Save failed"}`);
      } else {
        setKnownRoster((prev) =>
          Array.from(
            new Set([
              ...prev,
              ...payloadEntries.map((e) => e.player_name).filter(Boolean),
            ])
          )
        );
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
        <h1 className="text-2xl font-serif font-bold">
          Weekly Alliance Duel Tracker
        </h1>
        <p className="text-[#e4c7dc] mt-1">
          Upload duel leaderboard screenshots (auto-cropped for names &amp;
          points), auto-match known alliance members, and confirm any new or
          unclear names before saving.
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-[11px] uppercase font-bold text-[#f9a8d4]">
              Upload Leaderboard Screenshots (Auto-Cropped)
            </label>
            <button
              type="button"
              onClick={() => setShowQuickPaste((prev) => !prev)}
              className="px-2.5 py-1 rounded bg-[#471d3c] hover:bg-[#5c274e] text-[11px] font-semibold text-[#f9a8d4]"
            >
              {showQuickPaste
                ? "Hide Quick Paste"
                : "⚡ Quick Paste List (100+ Members)"}
            </button>
          </div>

          <input
            type="file"
            accept="image/*"
            multiple
            disabled={scanning}
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="text-xs text-[#e4c7dc] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#f472b6] file:text-[#180713] file:font-bold hover:file:bg-[#f9a8d4]"
          />
          {scanProgress && (
            <div className="text-[#f9a8d4] animate-pulse">{scanProgress}</div>
          )}
        </div>

        {showQuickPaste && (
          <div className="p-3 rounded-lg bg-[#220d1c] border border-[#6b305b] space-y-2">
            <div className="text-[11px] text-[#e4c7dc]">
              Paste one player and point total per line (e.g.{" "}
              <code className="text-[#f9a8d4]">Msdubs 62,829,784</code>):
            </div>
            <textarea
              rows={6}
              value={quickPasteText}
              onChange={(e) => setQuickPasteText(e.target.value)}
              placeholder={"Msdubs 62,829,784\nKsenie 49,449,763"}
              className="w-full rounded-lg border border-[#6b305b] bg-[#190814] p-2.5 font-mono text-xs text-white placeholder-[#9d6e8f]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleApplyQuickPaste}
                className="px-3 py-1.5 rounded-lg bg-[#10b981] text-[#062419] font-bold hover:bg-[#34d399]"
              >
                Parse &amp; Match Lines
              </button>
              <button
                type="button"
                onClick={() => setQuickPasteText("")}
                className="px-3 py-1.5 rounded-lg bg-[#33142b] border border-[#6b305b] text-[#e4c7dc]"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {draftRows.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-[#5c274e]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold uppercase text-[#f9a8d4]">
                Review Extracted Entries ({draftRows.length})
                {unreviewedCount > 0 ? ` · ${unreviewedCount} need name check` : ""}
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraftRows((prev) => [
                    ...prev,
                    {
                      player_name: "",
                      points: 0,
                      match_status: "confirmed",
                      candidates: [],
                    },
                  ])
                }
                className="px-2.5 py-1 rounded bg-[#471d3c] hover:bg-[#5c274e] font-semibold"
              >
                + Add Row
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {draftRows.map((row, idx) => {
                const isUnknown = row.match_status === "needs-review";
                return (
                  <div
                    key={idx}
                    className={`p-2 rounded-lg border space-y-1.5 ${
                      isUnknown
                        ? "bg-[#2b1024] border-amber-400/70"
                        : "bg-[#220d1c] border-[#6b305b]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Player name"
                        value={row.player_name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    player_name: val,
                                    match_status: "confirmed",
                                  }
                                : r
                            )
                          );
                        }}
                        className="flex-1 rounded-lg border border-[#6b305b] bg-[#190814] px-2.5 py-1.5 text-white"
                      />
                      <input
                        type="number"
                        placeholder="Points"
                        value={row.points}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setDraftRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, points: val } : r
                            )
                          );
                        }}
                        className="w-36 rounded-lg border border-[#6b305b] bg-[#190814] px-2.5 py-1.5 text-white text-right"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-2 py-1.5 rounded bg-[#190814] border border-[#6b305b] text-rose-300"
                      >
                        ✕
                      </button>
                    </div>

                    {isUnknown ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
                        <span>
                          New or unclear OCR name:{" "}
                          <strong>
                            &ldquo;{row.raw_extracted_name || row.player_name}&rdquo;
                          </strong>
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {knownRoster.length > 0 && (
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (!e.target.value) return;
                                setDraftRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? {
                                          ...r,
                                          player_name: e.target.value,
                                          match_status: "confirmed",
                                        }
                                      : r
                                  )
                                );
                              }}
                              className="rounded border border-[#6b305b] bg-[#220d1c] px-2 py-1 text-[11px] text-white"
                            >
                              <option value="">Pick existing member...</option>
                              {(row.candidates && row.candidates.length > 0
                                ? row.candidates
                                : knownRoster
                              ).map((name) => (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setDraftRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, match_status: "confirmed" }
                                    : r
                                )
                              )
                            }
                            className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold"
                          >
                            Keep as New Name
                          </button>
                        </div>
                      </div>
                    ) : (
                      row.raw_extracted_name &&
                      row.raw_extracted_name !== row.player_name && (
                        <div className="text-[10px] text-[#c79bbd]">
                          Auto-matched from OCR &ldquo;{row.raw_extracted_name}&rdquo;
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveDraft}
                className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold hover:bg-[#f9a8d4] disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : `Save ${draftRows.length} Contributions`}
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
                    ? ((Number(row.points) / totalAlliancePoints) * 100).toFixed(
                        1
                      )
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

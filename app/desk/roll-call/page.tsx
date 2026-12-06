"use client";

import React, { useEffect, useState } from "react";

type Entry = {
  id: number;
  player_name: string;
  status: "in" | "maybe" | "out";
  role: string;
  note: string;
};

type RollCall = {
  id: number;
  title: string;
  event_date: string;
  event_time_utc: string;
  notes: string;
  is_open: boolean;
  entries: Entry[];
};

export default function DeskRollCallPage() {
  const [rollCalls, setRollCalls] = useState<RollCall[]>([]);
  const [adminPassword, setAdminPassword] = useState("");
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("00:00");
  const [notes, setNotes] = useState("");
  const [announceToDiscord, setAnnounceToDiscord] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Per-card RSVP inputs
  const [playerName, setPlayerName] = useState("");
  const [rsvpStatus, setRsvpStatus] = useState<"in" | "maybe" | "out">("in");
  const [role, setRole] = useState("");
  const [rsvpNote, setRsvpNote] = useState("");

  async function loadRollCalls() {
    const res = await fetch("/api/desk/roll-call");
    const data = await res.json();
    if (res.ok) setRollCalls(data.rollCalls || []);
  }

  useEffect(() => {
    loadRollCalls();
  }, []);

  async function createRollCall(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/desk/roll-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          adminPassword,
          title,
          event_date: eventDate,
          event_time_utc: eventTime,
          notes,
          announceToDiscord,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(`✅ ${data.message}`);
        setTitle("");
        setNotes("");
        loadRollCalls();
      } else {
        setStatusMsg(`❌ ${data.error}`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitRsvp(rollCallId: number) {
    if (!playerName.trim()) {
      setStatusMsg("❌ Enter your in-game name before submitting.");
      return;
    }
    const res = await fetch("/api/desk/roll-call", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "rsvp",
        roll_call_id: rollCallId,
        player_name: playerName,
        status: rsvpStatus,
        role,
        note: rsvpNote,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`✅ ${data.message}`);
      setRole("");
      setRsvpNote("");
      loadRollCalls();
    } else {
      setStatusMsg(`❌ ${data.error}`);
    }
  }

  async function officerAction(action: "toggle" | "delete", id: number, is_open?: boolean) {
    if (!adminPassword) {
      setStatusMsg("❌ Enter your Admin Password at the top first.");
      return;
    }
    const res = await fetch("/api/desk/roll-call", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, adminPassword, id, is_open }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(`✅ ${data.message}`);
      loadRollCalls();
    } else {
      setStatusMsg(`❌ ${data.error}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold">Roll Call</h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Track attendance for KvK, City Siege, Elixir Scramble, and alliance events.
        </p>
      </div>

      {/* Officer Create Form */}
      <form
        onSubmit={createRollCall}
        className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3"
      >
        <div className="text-xs font-bold uppercase text-[#f9a8d4]">Open New Roll Call</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            placeholder="Admin Password"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
          <input
            type="text"
            required
            placeholder="Event title (e.g. Saturday KvK)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <input
            type="date"
            required
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
          <input
            type="time"
            value={eventTime}
            onChange={(e) => setEventTime(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
        </div>

        <input
          type="text"
          placeholder="Optional instructions (e.g. Need 4 rally leads + fillers)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
        />

        <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
          <input
            type="checkbox"
            checked={announceToDiscord}
            onChange={(e) => setAnnounceToDiscord(e.target.checked)}
          />
          Announce in Discord Members&apos; Channel
        </label>

        {statusMsg && (
          <div className="p-2.5 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-[#f9a8d4]">
            {statusMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50"
        >
          {saving ? "Creating..." : "Create Roll Call"}
        </button>
      </form>

      {/* Active & Past Roll Calls */}
      <div className="space-y-4">
        {rollCalls.length === 0 ? (
          <div className="text-xs text-[#e4c7dc]">No roll calls created yet.</div>
        ) : (
          rollCalls.map((rc) => {
            const inCount = rc.entries.filter((e) => e.status === "in").length;
            const maybeCount = rc.entries.filter((e) => e.status === "maybe").length;
            const outCount = rc.entries.filter((e) => e.status === "out").length;

            return (
              <div
                key={rc.id}
                className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base text-white">{rc.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rc.is_open
                            ? "bg-[#f472b6] text-[#180713]"
                            : "bg-[#220d1c] text-[#e4c7dc]"
                        }`}
                      >
                        {rc.is_open ? "OPEN" : "CLOSED"}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                      {rc.event_date} · {rc.event_time_utc} ST (UTC) —{" "}
                      <span className="text-white font-semibold">{inCount} In</span> ·{" "}
                      {maybeCount} Maybe · {outCount} Out
                    </div>
                    {rc.notes && <div className="text-xs text-white/85 mt-1">{rc.notes}</div>}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => officerAction("toggle", rc.id, !rc.is_open)}
                      className="px-2.5 py-1 rounded-md bg-[#471d3c] hover:bg-[#5c274e] text-[11px] font-semibold"
                    >
                      {rc.is_open ? "Close" : "Reopen"}
                    </button>
                    <button
                      onClick={() => officerAction("delete", rc.id)}
                      className="text-[11px] text-[#f9a8d4] hover:text-white underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {rc.is_open && (
                  <div className="p-3 rounded-lg bg-[#220d1c] border border-[#5c274e] grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      placeholder="Your in-game name"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md bg-[#33142b] border border-[#6b305b] text-xs text-white"
                    />
                    <select
                      value={rsvpStatus}
                      onChange={(e) => setRsvpStatus(e.target.value as any)}
                      className="px-2.5 py-1.5 rounded-md bg-[#33142b] border border-[#6b305b] text-xs text-white"
                    >
                      <option value="in">In</option>
                      <option value="maybe">Maybe</option>
                      <option value="out">Out</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Role (Rally / Filler)"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md bg-[#33142b] border border-[#6b305b] text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Note (optional)"
                      value={rsvpNote}
                      onChange={(e) => setRsvpNote(e.target.value)}
                      className="px-2.5 py-1.5 rounded-md bg-[#33142b] border border-[#6b305b] text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => submitRsvp(rc.id)}
                      className="px-3 py-1.5 rounded-md bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4]"
                    >
                      Submit RSVP
                    </button>
                  </div>
                )}

                {rc.entries.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {rc.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#421a37] flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">{entry.player_name}</span>
                          {entry.role && (
                            <span className="text-[#f9a8d4] ml-1.5">· {entry.role}</span>
                          )}
                          {entry.note && (
                            <div className="text-[11px] text-[#e4c7dc]">{entry.note}</div>
                          )}
                        </div>
                        <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-[#471d3c] text-[#f9a8d4]">
                          {entry.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";

type CalEvent = {
  id: number;
  title: string;
  event_date: string;
  event_time_utc: string;
  category: string;
  notes: string;
  visible_to_members: boolean;
};

const CATEGORIES = [
  "Alliance Duel",
  "Cheese Trap",
  "Elixir Scramble",
  "City Siege",
  "KvK",
  "Origin of The Curse",
  "Royal City Scramble",
  "Shield",
  "Other",
];

export default function DeskCalendarPage() {
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("00:00");
  const [category, setCategory] = useState("Alliance Duel");
  const [notes, setNotes] = useState("");
  const [visibleToMembers, setVisibleToMembers] = useState(true);
  const [announceToDiscord, setAnnounceToDiscord] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadEvents() {
    const res = await fetch("/api/desk/calendar");
    const data = await res.json();
    if (res.ok) setEvents(data.events || []);
  }

  useEffect(() => {
    loadEvents();
  }, []);

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/desk/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          event_date: eventDate,
          event_time_utc: eventTime,
          category,
          notes,
          visible_to_members: visibleToMembers,
          announceToDiscord,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus(`✅ ${data.message}`);
        setTitle("");
        setNotes("");
        loadEvents();
      } else {
        setStatus(`❌ ${data.error}`);
      }
    } catch {
      setStatus("❌ Network error while saving event.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEvent(id: number) {
    const res = await fetch("/api/desk/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`✅ ${data.message}`);
      loadEvents();
    } else {
      setStatus(`❌ ${data.error}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold">Calendar (Server Time / UTC)</h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Schedule alliance events, shield reminders, and siege times in ST.
        </p>
      </div>

      <form
        onSubmit={addEvent}
        className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="text"
            required
            placeholder="Event title (e.g. Cheese Trap Wave 1)"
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
            type="text"
            inputMode="numeric"
            placeholder="HH:MM (24h ST, e.g. 18:30)"
            pattern="^([01]\d|2[0-3]):[0-5]\d$"
            value={eventTime}
            onChange={(e) => setEventTime(e.target.value)}
            onBlur={(e) => {
              const raw = e.target.value.trim();
              const match = raw.match(/^(\d{1,2}):(\d{2})$/);
              if (match) {
                const hh = Math.min(23, Math.max(0, Number(match[1])));
                const mm = Math.min(59, Math.max(0, Number(match[2])));
                setEventTime(
                  `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`
                );
              }
            }}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white font-mono"
          />
        </div>

        <input
          type="text"
          placeholder="Optional notes (e.g. Rally leads, lane assignments)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
        />

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={visibleToMembers}
              onChange={(e) => setVisibleToMembers(e.target.checked)}
            />
            Members can see this event
          </label>

          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={announceToDiscord}
              onChange={(e) => setAnnounceToDiscord(e.target.checked)}
            />
            Post live countdown to Discord
          </label>
        </div>

        {status && (
          <div className="p-2.5 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-[#f9a8d4]">
            {status}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50"
        >
          {saving ? "Adding..." : "Add Event"}
        </button>
      </form>

      <div className="space-y-2.5">
        <h2 className="text-sm font-bold uppercase text-[#f9a8d4]">Scheduled Events</h2>
        {events.length === 0 ? (
          <div className="text-xs text-[#e4c7dc]">No events scheduled yet.</div>
        ) : (
          events.map((ev) => (
            <div
              key={ev.id}
              className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e] flex items-start justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-white">{ev.title}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#471d3c] text-[#f9a8d4]">
                    {ev.category}
                  </span>
                  {!ev.visible_to_members && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#220d1c] text-[#e4c7dc]">
                      Officers Only
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                  {ev.event_date} · {ev.event_time_utc} ST (UTC)
                </div>
                {ev.notes && <div className="text-xs text-white/85 mt-1">{ev.notes}</div>}
              </div>

              <button
                onClick={() => removeEvent(ev.id)}
                className="text-[11px] text-[#f9a8d4] hover:text-white underline shrink-0"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";

type CalEvent = {
  id: number;
  title: string;
  event_date: string;
  event_time_utc: string;
  category: string;
  recurrence?: "none" | "daily" | "weekly";
  reminders?: number[];
  delete_after_hours?: number;
  notes: string;
  visible_to_members: boolean;
};

type RecurrenceOption = "none" | "daily" | "weekly";

const CATEGORIES = [
  "Alliance Duel",
  "Cheese Trap",
  "Elixir Scramble",
  "City Siege",
  "KvK",
  "Origin of The Curse",
  "Royal City Scramble",
  "SHIELD UP BUTTERCUP",
  "Other",
];

// Server Time is UTC-2
const SERVER_TIME_OFFSET_HOURS = -2;

function getDeleteAfterHours(category: string): number {
  return category === "SHIELD UP BUTTERCUP" ? 24 : 2;
}

function getCurrentServerTimeParts() {
  const now = new Date();
  const shifted = new Date(
    now.getTime() + SERVER_TIME_OFFSET_HOURS * 60 * 60 * 1000
  );
  const yyyy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const min = String(shifted.getUTCMinutes()).padStart(2, "0");
  return {
    date: `${yyyy}-${mm}-${dd}`,
    time: `${hh}:${min}`,
  };
}

export default function DeskCalendarPage() {
  const initialServer = getCurrentServerTimeParts();
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState(initialServer.date);
  const [eventTime, setEventTime] = useState(initialServer.time);
  const [category, setCategory] = useState("Alliance Duel");
  const [recurrence, setRecurrence] = useState<RecurrenceOption>("none");
  const [remind5h, setRemind5h] = useState(true);
  const [remind2h, setRemind2h] = useState(true);
  const [remind1h, setRemind1h] = useState(true);
  const [remind30m, setRemind30m] = useState(true);
  const [remind15m, setRemind15m] = useState(true);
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
      const reminderMinutes: number[] = [];
      if (remind5h) reminderMinutes.push(300);
      if (remind2h) reminderMinutes.push(120);
      if (remind1h) reminderMinutes.push(60);
      if (remind30m) reminderMinutes.push(30);
      if (remind15m) reminderMinutes.push(15);

      const deleteAfterHours = getDeleteAfterHours(category);

      const res = await fetch("/api/desk/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          event_date: eventDate,
          event_time_utc: eventTime,
          server_timezone_offset_hours: SERVER_TIME_OFFSET_HOURS,
          category,
          recurrence,
          rollover_only: true,
          post_all_at_once: false,
          delete_after_hours: deleteAfterHours,
          reminder_minutes: reminderMinutes,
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
        setRecurrence("none");
        await loadEvents();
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
        <h1 className="text-2xl font-serif font-bold">
          Calendar (Server Time / UTC-2)
        </h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Schedule alliance events, shield reminders, and siege times in ST (UTC-2).
        </p>
      </div>

      <form
        onSubmit={addEvent}
        className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

          <select
            value={recurrence}
            onChange={(e) => setRecurrence(e.target.value as RecurrenceOption)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          >
            <option value="none">One-Time Event</option>
            <option value="daily">Rollover Daily</option>
            <option value="weekly">Rollover Weekly</option>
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
            maxLength={5}
            placeholder="HH:MM (24h ST, e.g. 22:25)"
            value={eventTime}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
              const formatted =
                digits.length > 2
                  ? `${digits.slice(0, 2)}:${digits.slice(2)}`
                  : digits;
              setEventTime(formatted);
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

          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={remind5h}
              onChange={(e) => setRemind5h(e.target.checked)}
            />
            5h reminder
          </label>

          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={remind2h}
              onChange={(e) => setRemind2h(e.target.checked)}
            />
            2h reminder
          </label>

          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={remind1h}
              onChange={(e) => setRemind1h(e.target.checked)}
            />
            1h reminder
          </label>

          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={remind30m}
              onChange={(e) => setRemind30m(e.target.checked)}
            />
            30m reminder
          </label>

          <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
            <input
              type="checkbox"
              checked={remind15m}
              onChange={(e) => setRemind15m(e.target.checked)}
            />
            15m reminder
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
        <h2 className="text-sm font-bold uppercase text-[#f9a8d4]">
          Scheduled Events
        </h2>
        {events.length === 0 ? (
          <div className="text-xs text-[#e4c7dc]">No events scheduled yet.</div>
        ) : (
          events.map((ev) => {
            const deleteHrs =
              typeof ev.delete_after_hours === "number"
                ? ev.delete_after_hours
                : getDeleteAfterHours(ev.category);

            return (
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
                    {ev.recurrence && ev.recurrence !== "none" && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#220d1c] text-emerald-300">
                        {ev.recurrence === "weekly" ? "Weekly Rollover" : "Daily Rollover"}
                      </span>
                    )}
                    {Array.isArray(ev.reminders) && ev.reminders.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#220d1c] text-[#f9a8d4]">
                        {ev.reminders
                          .map((m) =>
                            m >= 60 && m % 60 === 0 ? `${m / 60}h` : `${m}m`
                          )
                          .join(" + ")}{" "}
                        reminders
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#220d1c] text-[#e4c7dc]">
                      Auto-del +{deleteHrs}h
                    </span>
                    {!ev.visible_to_members && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#220d1c] text-[#e4c7dc]">
                        Officers Only
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                    {ev.event_date} · {ev.event_time_utc} ST (UTC-2)
                  </div>
                  {ev.notes && (
                    <div className="text-xs text-white/85 mt-1">{ev.notes}</div>
                  )}
                </div>

                <button
                  onClick={() => removeEvent(ev.id)}
                  className="text-[11px] text-[#f9a8d4] hover:text-white underline shrink-0"
                >
                  Delete
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

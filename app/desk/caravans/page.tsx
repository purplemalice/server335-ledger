"use client";

import React, { useEffect, useState } from "react";

type Caravan = {
  id: number;
  player_name: string;
  run_date: string;
  status: string;
  escort_name: string;
  notes: string;
};

export default function DeskCaravansPage() {
  const [items, setItems] = useState<Caravan[]>([]);
  const [adminPassword, setAdminPassword] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [runDate, setRunDate] = useState("");
  const [statusVal, setStatusVal] = useState("completed");
  const [escortName, setEscortName] = useState("");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/desk/caravans");
    const data = await res.json();
    if (res.ok) setItems(data.caravans || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/desk/caravans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminPassword,
          player_name: playerName,
          run_date: runDate,
          status: statusVal,
          escort_name: escortName,
          notes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`✅ ${data.message}`);
        setPlayerName("");
        setEscortName("");
        setNotes("");
        load();
      } else {
        setMsg(`❌ ${data.error}`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!adminPassword) {
      setMsg("❌ Enter your Admin Password first.");
      return;
    }
    const res = await fetch("/api/desk/caravans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPassword, action: "delete", id }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`✅ ${data.message}`);
      load();
    } else {
      setMsg(`❌ ${data.error}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold">Caravans</h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Log alliance caravan runs, escorts, and plunder outcomes.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3"
      >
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
            placeholder="Member name"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="date"
            required
            value={runDate}
            onChange={(e) => setRunDate(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
          <select
            value={statusVal}
            onChange={(e) => setStatusVal(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          >
            <option value="completed">Completed</option>
            <option value="escorted">Escorted</option>
            <option value="plundered">Plundered</option>
            <option value="scheduled">Scheduled</option>
          </select>
          <input
            type="text"
            placeholder="Escort (optional)"
            value={escortName}
            onChange={(e) => setEscortName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
        </div>

        <input
          type="text"
          placeholder="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
        />

        {msg && (
          <div className="p-2.5 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-[#f9a8d4]">
            {msg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Log Caravan"}
        </button>
      </form>

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <div className="text-xs text-[#e4c7dc]">No caravan runs logged yet.</div>
        ) : (
          items.map((c) => (
            <div
              key={c.id}
              className="p-3.5 rounded-xl bg-[#33142b] border border-[#5c274e] flex items-start justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-white">{c.player_name}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#471d3c] text-[#f9a8d4]">
                    {c.status}
                  </span>
                </div>
                <div className="text-[11px] text-[#e4c7dc] mt-0.5">
                  {c.run_date}
                  {c.escort_name ? ` · Escort: ${c.escort_name}` : ""}
                </div>
                {c.notes && <div className="text-xs text-white/85 mt-1">{c.notes}</div>}
              </div>
              <button
                onClick={() => handleDelete(c.id)}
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

"use client";

import React, { useEffect, useState } from "react";

type Theft = {
  id: number;
  victim_name: string;
  attacker_name: string;
  attacker_alliance: string;
  incident_date: string;
  status: string;
  notes: string;
};

export default function DeskTheftsPage() {
  const [items, setItems] = useState<Theft[]>([]);
  const [adminPassword, setAdminPassword] = useState("");
  const [victimName, setVictimName] = useState("");
  const [attackerName, setAttackerName] = useState("");
  const [attackerAlliance, setAttackerAlliance] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [notes, setNotes] = useState("");
  const [alertLeaders, setAlertLeaders] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/desk/thefts");
    const data = await res.json();
    if (res.ok) setItems(data.thefts || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/desk/thefts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminPassword,
          victim_name: victimName,
          attacker_name: attackerName,
          attacker_alliance: attackerAlliance,
          incident_date: incidentDate,
          notes,
          alertLeaders,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`✅ ${data.message}`);
        setVictimName("");
        setAttackerName("");
        setAttackerAlliance("");
        setNotes("");
        load();
      } else {
        setMsg(`❌ ${data.error}`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: number, status: string) {
    if (!adminPassword) {
      setMsg("❌ Enter your Admin Password first.");
      return;
    }
    const res = await fetch("/api/desk/thefts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPassword, action: "status", id, status }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`✅ ${data.message}`);
      load();
    } else {
      setMsg(`❌ ${data.error}`);
    }
  }

  async function handleDelete(id: number) {
    if (!adminPassword) {
      setMsg("❌ Enter your Admin Password first.");
      return;
    }
    const res = await fetch("/api/desk/thefts", {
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
        <h1 className="text-2xl font-serif font-bold">Thefts Log</h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Track caravan plunders, tile hits, and diplomatic follow-ups.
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
            type="date"
            required
            value={incidentDate}
            onChange={(e) => setIncidentDate(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="NODC Victim"
            value={victimName}
            onChange={(e) => setVictimName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
          <input
            type="text"
            required
            placeholder="Attacker name"
            value={attackerName}
            onChange={(e) => setAttackerName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
          <input
            type="text"
            placeholder="Attacker alliance tag"
            value={attackerAlliance}
            onChange={(e) => setAttackerAlliance(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          />
        </div>

        <input
          type="text"
          placeholder="Notes (coords, RSS lost, diplomatic response)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
        />

        <label className="flex items-center gap-2 text-xs text-[#e4c7dc]">
          <input
            type="checkbox"
            checked={alertLeaders}
            onChange={(e) => setAlertLeaders(e.target.checked)}
          />
          Post alert to Discord Leaders&apos; Channel
        </label>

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
          {saving ? "Logging..." : "Log Theft"}
        </button>
      </form>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="text-xs text-[#e4c7dc]">No thefts logged.</div>
        ) : (
          items.map((t) => (
            <div
              key={t.id}
              className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-white">
                    {t.victim_name} ←{" "}
                    {t.attacker_alliance ? `[${t.attacker_alliance}] ` : ""}
                    {t.attacker_name}
                  </div>
                  <div className="text-[11px] text-[#e4c7dc]">{t.incident_date}</div>
                </div>
                <button
                  onClick={() => handleDelete(t.id)}
                  className="text-[11px] text-[#f9a8d4] hover:text-white underline shrink-0"
                >
                  Delete
                </button>
              </div>

              {t.notes && <div className="text-xs text-white/85">{t.notes}</div>}

              <div className="flex flex-wrap gap-2">
                {["open", "retaliated", "resolved"].map((st) => (
                  <button
                    key={st}
                    onClick={() => updateStatus(t.id, st)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize ${
                      t.status === st
                        ? "bg-[#f472b6] text-[#180713]"
                        : "bg-[#220d1c] text-[#e4c7dc] hover:bg-[#471d3c]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

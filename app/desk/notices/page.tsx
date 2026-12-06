"use client";

import React, { useEffect, useState } from "react";

type Notice = {
  id: number;
  title: string;
  body: string;
  channel: string;
  published_to_discord: boolean;
  created_at: string;
};

export default function DeskNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [adminPassword, setAdminPassword] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [channel, setChannel] = useState("none");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadNotices() {
    const res = await fetch("/api/desk/notices");
    const data = await res.json();
    if (res.ok) setNotices(data.notices || []);
  }

  useEffect(() => {
    loadNotices();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/desk/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword, title, content, channel }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus(`✅ ${data.message}`);
        setTitle("");
        setContent("");
        loadNotices();
      } else {
        setStatus(`❌ ${data.error}`);
      }
    } catch {
      setStatus("❌ Network error while publishing.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteNotice(id: number) {
    if (!adminPassword) {
      setStatus("❌ Enter your Admin Password first to delete a notice.");
      return;
    }
    const res = await fetch("/api/desk/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPassword, action: "delete", id }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus(`✅ ${data.message}`);
      loadNotices();
    } else {
      setStatus(`❌ ${data.error}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold">Notices</h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Draft alliance announcements and publish them straight to Discord.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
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
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
          >
            <option value="none">Save to Desk only (no Discord post)</option>
            <option value="members">Publish to Members&apos; Channel</option>
            <option value="leaders">Publish to Leaders&apos; Channel</option>
            <option value="shield">Publish to Raid Shield Channel</option>
          </select>
        </div>

        <input
          type="text"
          required
          placeholder="Notice title (e.g. Friday Shield Reminder)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
        />

        <textarea
          required
          rows={4}
          placeholder="Write your announcement..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
        />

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
          {saving ? "Publishing..." : channel === "none" ? "Save Notice" : "Save & Post to Discord"}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-sm font-bold uppercase text-[#f9a8d4]">Recent Notices</h2>
        {notices.length === 0 ? (
          <div className="text-xs text-[#e4c7dc]">No notices posted yet.</div>
        ) : (
          notices.map((n) => (
            <div
              key={n.id}
              className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-white">{n.title}</div>
                  <div className="text-[11px] text-[#e4c7dc]">
                    {new Date(n.created_at).toLocaleString()} ·{" "}
                    {n.published_to_discord ? `Posted to ${n.channel}` : "Desk only"}
                  </div>
                </div>
                <button
                  onClick={() => deleteNotice(n.id)}
                  className="text-[11px] text-[#f9a8d4] hover:text-white underline shrink-0"
                >
                  Delete
                </button>
              </div>
              <p className="text-xs text-white/90 whitespace-pre-wrap">{n.body}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

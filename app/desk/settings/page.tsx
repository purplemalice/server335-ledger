"use client";

import React, { useEffect, useState } from "react";

export default function DeskSettingsPage() {
  const [allianceTag, setAllianceTag] = useState("");
  const [allianceName, setAllianceName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [leadersWebhook, setLeadersWebhook] = useState("");
  const [membersWebhook, setMembersWebhook] = useState("");
  const [shieldWebhook, setShieldWebhook] = useState("");
  const [caravanWebhook, setCaravanWebhook] = useState("");
  const [theftsWebhook, setTheftsWebhook] = useState("");
  const [duelWebhook, setDuelWebhook] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/desk/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || d.error) return;
        setAllianceTag(d.alliance_tag || "");
        setAllianceName(d.alliance_name || "");
        setLeadersWebhook(d.leaders_webhook || "");
        setMembersWebhook(d.members_webhook || "");
        setShieldWebhook(d.shield_webhook || "");
        setCaravanWebhook(d.caravan_webhook || "");
        setTheftsWebhook(d.thefts_webhook || "");
        setDuelWebhook(d.duel_webhook || "");
      })
      .catch(() => {});
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const [res, duelRes] = await Promise.all([
        fetch("/api/desk/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            alliance_name: allianceName,
            newPassword: newPassword || undefined,
            leaders_webhook: leadersWebhook,
            members_webhook: membersWebhook,
            shield_webhook: shieldWebhook,
            caravan_webhook: caravanWebhook,
            thefts_webhook: theftsWebhook,
          }),
        }),
        fetch("/api/desk/duel-points", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save-webhook",
            webhook_url: duelWebhook,
          }),
        }),
      ]);
      const data = await res.json();
      const duelData = await duelRes.json();
      if (res.ok && duelRes.ok) {
        setNewPassword("");
        setStatus(`✅ ${data.message}`);
      } else {
        setStatus(`❌ ${!res.ok ? data.error : duelData.error}`);
      }
    } catch {
      setStatus("❌ Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function testWebhook(url: string, label: string) {
    setStatus(`Sending test to ${label}...`);
    try {
      const res = await fetch("/api/desk/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test-webhook", webhookUrl: url }),
      });
      const data = await res.json();
      setStatus(res.ok ? `✅ ${label}: ${data.message}` : `❌ ${data.error}`);
    } catch {
      setStatus("❌ Failed to send test message.");
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold">
          {allianceTag ? `[${allianceTag}] Alliance Settings` : "Alliance Settings"}
        </h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          Configure your Officers&apos; Desk password and Discord channel webhooks.
        </p>
      </div>

      <form onSubmit={saveSettings} className="space-y-5">
        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3">
          <div className="text-xs font-bold uppercase text-[#f9a8d4]">Alliance Identity &amp; Password</div>
          <div className="space-y-1">
            <label className="text-xs text-[#e4c7dc] block">Alliance Name</label>
            <input
              type="text"
              value={allianceName}
              onChange={(e) => setAllianceName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#e4c7dc] block">
              Change Desk Password (leave blank to keep current)
            </label>
            <input
              type="password"
              placeholder="New password (min 4 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-3">
          <div className="text-xs font-bold uppercase text-[#f9a8d4]">Discord Webhooks</div>
          {[
            { label: "Leaders' Channel Webhook", value: leadersWebhook, setter: setLeadersWebhook },
            { label: "Members' Channel Webhook", value: membersWebhook, setter: setMembersWebhook },
            { label: "Raid Shield Channel Webhook", value: shieldWebhook, setter: setShieldWebhook },
            { label: "Caravans Channel Webhook", value: caravanWebhook, setter: setCaravanWebhook },
            { label: "Thefts Channel Webhook", value: theftsWebhook, setter: setTheftsWebhook },
            { label: "Duel Recap Channel Webhook", value: duelWebhook, setter: setDuelWebhook },
          ].map((item) => (
            <div key={item.label} className="space-y-1">
              <label className="text-xs text-[#e4c7dc] block">{item.label}</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://discord.com/api/webhooks/..."
                  value={item.value}
                  onChange={(e) => item.setter(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => testWebhook(item.value, item.label)}
                  className="px-3 py-2 rounded-lg bg-[#471d3c] hover:bg-[#5c274e] text-xs font-semibold shrink-0"
                >
                  Test
                </button>
              </div>
            </div>
          ))}
        </div>

        {status && (
          <div className="p-3 rounded-lg bg-[#33142b] border border-[#6b305b] text-xs text-[#f9a8d4]">
            {status}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </div>
  );
}

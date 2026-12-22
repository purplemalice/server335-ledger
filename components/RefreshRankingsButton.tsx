"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RefreshRankingsButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  async function handleRefresh(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim()) return;

    setLoading(true);
    setStatus(null);

    try {
      const res = await fetch("/api/sync-lastasylum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminPassword: password,
          eventName: `Manual Ranking Refresh ${new Date().toISOString().slice(0, 10)}`,
          snapshotType: "manual",
          fresh: true,        // Pull latest alliance data immediately
          topCount: 100,      // Refresh top 100 player details
          batchLimit: 0,      // Skip the 650 background rotation to keep it fast & save quota
          minQuotaBuffer: 50,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatus({
          type: "error",
          text: data?.error || `Sync failed (${res.status})`,
        });
        return;
      }

      setStatus({
        type: "ok",
        text: `Synced ${data.alliances_synced} alliances (${data.members_synced} members). Quota left: ${data.quota_remaining ?? "n/a"}.`,
      });
      setPassword("");

      // Refresh Server Component data so updated rankings show immediately
      router.refresh();
    } catch (err: any) {
      setStatus({
        type: "error",
        text: err?.message || "Network error while syncing",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-block">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setStatus(null);
          }}
          className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500"
        >
          Refresh Rankings
        </button>
      ) : (
        <form
          onSubmit={handleRefresh}
          className="flex flex-wrap items-center gap-2 rounded-md border border-neutral-700 bg-neutral-900 p-2"
        >
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            disabled={loading}
            autoFocus
            className="rounded border border-neutral-600 bg-neutral-800 px-2.5 py-1 text-sm text-white placeholder-neutral-400 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !password.trim()}
            className="rounded bg-amber-600 px-3 py-1 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-50"
          >
            {loading ? "Syncing..." : "Run Sync"}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setPassword("");
              setStatus(null);
            }}
            disabled={loading}
            className="rounded px-2 py-1 text-sm text-neutral-400 hover:text-white"
          >
            Cancel
          </button>
        </form>
      )}

      {status && (
        <p
          className={`mt-1.5 text-xs ${
            status.type === "ok" ? "text-emerald-400" : "text-red-400"
          }`}
        >
          {status.text}
        </p>
      )}
    </div>
  );
}

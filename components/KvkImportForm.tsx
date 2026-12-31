"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function KvkImportForm() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setLoading(true);

    try {
      const parsed = JSON.parse(jsonText);
      const res = await fetch("/api/kvk/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus(`Error: ${data.error ?? res.status}`);
      } else {
        setStatus(
          `Synced ${data.day}: ${data.totalS335Players} S335 players across ${data.alliances} alliances.`
        );
        setJsonText("");
        router.refresh();
      }
    } catch (err) {
      setStatus(
        err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:border-amber-400/40 hover:text-amber-200"
        >
          🔒 Admin Import
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleImport}
      className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Admin · Import KvK Battle JSON
          </h2>
          <p className="text-xs text-zinc-400">
            Open{" "}
            <a
              href="https://lastasylumtracker.com/api/servers/catalog/335/kvk?day=2026-12-26"
              target="_blank"
              rel="noreferrer"
              className="text-amber-300 underline"
            >
              lastasylumtracker.com/api/servers/catalog/335/kvk
            </a>
            , copy all, and paste below.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:text-white"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={loading || !jsonText.trim() || !password}
            className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-4 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
          >
            {loading ? "Importing..." : "Import Battle"}
          </button>
        </div>
      </div>

      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Admin password"
        className="w-full rounded-lg border border-zinc-700 bg-black/40 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-amber-400/50 sm:w-64"
      />

      <textarea
        value={jsonText}
        onChange={(e) => setJsonText(e.target.value)}
        placeholder='Paste {"day":"2026-12-26", ...} JSON here'
        rows={4}
        className="w-full rounded-lg border border-zinc-700 bg-black/40 p-2.5 text-xs font-mono text-zinc-200 outline-none focus:border-amber-400/50"
      />

      {status && <p className="text-xs text-amber-300">{status}</p>}
    </form>
  );
}

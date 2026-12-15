"use client";
import { PlayerProfileProvider } from "@/components/PlayerProfileModal";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ServerTimeClock } from "@/components/ServerTimeClock";

type AllianceOption = {
  alliance_tag: string;
  alliance_name?: string;
};

const NAV_ITEMS = [
  { href: "/desk", label: "Home" },
  { href: "/desk/members", label: "Members" },
  { href: "/desk/troops", label: "Troops" },
  { href: "/desk/duel", label: "Duel" },
  { href: "/desk/calendar", label: "Calendar" },
  { href: "/desk/notices", label: "Notices" },
  { href: "/desk/follow-up", label: "Follow-up" },
  { href: "/desk/report-cards", label: "Report Cards" },
  { href: "/desk/caravans", label: "Caravans" },
  { href: "/desk/thefts", label: "Thefts" },
  { href: "/desk/settings", label: "Settings" },
];

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [activeTag, setActiveTag] = useState("");
  const [alliances, setAlliances] = useState<AllianceOption[]>([]);
  const [selectedTag, setSelectedTag] = useState("NODC");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function checkSession() {
    setChecking(true);
    try {
      const res = await fetch("/api/desk/auth");
      const data = await res.json();
      if (Array.isArray(data.alliances)) {
        setAlliances(data.alliances);
        if (data.alliances.length > 0 && !data.allianceTag) {
          setSelectedTag(data.alliances[0].alliance_tag);
        }
      }
      if (res.ok && data.unlocked && data.allianceTag) {
        setUnlocked(true);
        setActiveTag(data.allianceTag);
      } else {
        setUnlocked(false);
        setActiveTag("");
      }
    } catch {
      setUnlocked(false);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    checkSession();
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/desk/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alliance_tag: selectedTag,
          password,
        }),
      });
      const data = await res.json();
      if (res.ok && data.unlocked) {
        setUnlocked(true);
        setActiveTag(data.allianceTag || selectedTag);
        setPassword("");
      } else {
        setErrorMsg(data.error || "Invalid alliance password.");
      }
    } catch {
      setErrorMsg("Network error while unlocking desk.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLock() {
    await fetch("/api/desk/auth", { method: "DELETE" });
    setUnlocked(false);
    setActiveTag("");
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-[#180713] text-white flex items-center justify-center p-6">
        <div className="text-xs text-[#e4c7dc]">Checking Officers&apos; Desk session...</div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#180713] text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm p-6 rounded-2xl bg-[#33142b] border border-[#5c274e] space-y-4 shadow-xl"
        >
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#f9a8d4]">
              Nevermore&apos;s 335 Watch
            </div>
            <h1 className="text-2xl font-serif font-bold mt-1">Officers&apos; Desk</h1>
            <p className="text-xs text-[#e4c7dc] mt-1">
              Select your alliance and enter your officer password to unlock.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase text-[#f9a8d4]">
              Alliance
            </label>
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              className="w-full rounded-lg border border-[#5c274e] bg-[#220d1c] px-3 py-2 text-sm text-white"
            >
              {alliances.length > 0 ? (
                alliances.map((a) => (
                  <option key={a.alliance_tag} value={a.alliance_tag}>
                    [{a.alliance_tag}] {a.alliance_name || ""}
                  </option>
                ))
              ) : (
                <option value="NODC">[NODC]</option>
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase text-[#f9a8d4]">
              Officer Password
            </label>
            <input
              type="password"
              required
              placeholder="Enter alliance password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[#5c274e] bg-[#220d1c] px-3 py-2 text-sm text-white"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-[#220d1c] border border-[#6b305b] text-xs text-[#f9a8d4]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#f472b6] text-[#180713] font-bold text-xs hover:bg-[#f9a8d4] disabled:opacity-50"
          >
            {submitting ? "Unlocking..." : "Unlock Desk"}
          </button>

          <div className="text-center">
            <Link href="/" className="text-[11px] text-[#e4c7dc] hover:text-white underline">
              ← Back to Nevermore&apos;s 335 Watch
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#180713] text-white">
      <header className="border-b border-[#5c274e] bg-[#220d1c]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-[#f472b6] text-[#180713] font-bold text-xs">
              [{activeTag}]
            </span>
            <span className="font-serif font-bold text-sm">Officers&apos; Desk</span>
            <ServerTimeClock />
          </div>

          <div className="flex items-center gap-3 text-xs">
            <Link href="/" className="text-[#e4c7dc] hover:text-white underline">
              Watch
            </Link>
            <button
              onClick={handleLock}
              className="px-2.5 py-1 rounded-md bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] text-[#f9a8d4] font-semibold"
            >
              Switch / Lock
            </button>
          </div>
        </div>

        <nav className="max-w-5xl mx-auto px-4 pb-2 flex gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? "bg-[#f472b6] text-[#180713]"
                    : "bg-[#33142b] text-[#e4c7dc] hover:bg-[#471d3c]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6"><PlayerProfileProvider>{children}</PlayerProfileProvider></main>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CuteLighthouse } from "@/components/CuteIcons";

const NAV_ITEMS = [
  { href: "/desk", label: "Home" },
  { href: "/desk/members", label: "Members" },
  { href: "/desk/roll-call", label: "Roll call" },
  { href: "/desk/calendar", label: "Calendar" },
  { href: "/desk/notices", label: "Notices" },
  { href: "/desk/follow-up", label: "Follow-up" },
  { href: "/desk/caravans", label: "Caravans" },
  { href: "/desk/thefts", label: "Thefts" },
  { href: "/desk/settings", label: "Settings" },
];

type AllianceOption = { alliance_tag: string; alliance_name: string | null };

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [allianceTag, setAllianceTag] = useState<string | null>(null);
  const [alliances, setAlliances] = useState<AllianceOption[]>([]);
  const [selectedTag, setSelectedTag] = useState("NODC");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function checkAuth() {
    try {
      const res = await fetch("/api/desk/auth");
      const data = await res.json();
      setAlliances(data.alliances || []);
      if (data.authenticated && data.allianceTag) {
        setAllianceTag(data.allianceTag);
      } else if (
        data.alliances?.length &&
        !data.alliances.some((a: AllianceOption) => a.alliance_tag === "NODC")
      ) {
        setSelectedTag(data.alliances[0].alliance_tag);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    checkAuth();
  }, []);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await fetch("/api/desk/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ allianceTag: selectedTag, password }),
    });
    const data = await res.json();
    setSubmitting(false);

    if (!res.ok) {
      setError(data.error || "Invalid password");
      return;
    }
    setAllianceTag(data.allianceTag);
    setPassword("");
  }

  async function handleLock() {
    await fetch("/api/desk/auth", { method: "DELETE" });
    setAllianceTag(null);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#220d1c] text-[#e4c7dc] flex items-center justify-center text-sm">
        Checking desk access...
      </div>
    );
  }

  if (!allianceTag) {
    return (
      <div className="min-h-screen bg-[#220d1c] text-white font-sans flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm rounded-2xl border border-[#5c274e] bg-[#160612] p-6 space-y-4 shadow-xl"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#5c274e]">
            <CuteLighthouse className="w-8 h-8 shrink-0" />
            <div>
              <h1 className="font-serif font-bold text-base text-white">
                Server 335 Officers&apos; Desk
              </h1>
              <p className="text-[11px] text-[#e4c7dc]">
                Select your alliance and enter your desk password.
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#e4c7dc]">
              Alliance (Top 32)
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

          <div className="space-y

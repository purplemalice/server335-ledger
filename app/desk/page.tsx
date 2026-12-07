"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type FollowUp = { id: number; status: string };
type CalEvent = {
  id: number;
  title: string;
  event_date: string;
  event_time_utc: string;
  category: string;
};
type RollCall = {
  id: number;
  title: string;
  event_date: string;
  is_open: boolean;
  entries?: { status: string }[];
};
type Notice = {
  id: number;
  title: string;
  body: string;
  created_at: string;
};

export default function DeskHomePage() {
  const [loading, setLoading] = useState(true);
  const [allianceTag, setAllianceTag] = useState("");
  const [allianceName, setAllianceName] = useState("");
  const [openFollowUps, setOpenFollowUps] = useState(0);
  const [upcomingEvents, setUpcomingEvents] = useState<CalEvent[]>([]);
  const [openRollCalls, setOpenRollCalls] = useState<RollCall[]>([]);
  const [recentNotices, setRecentNotices] = useState<Notice[]>([]);

  useEffect(() => {
    const todayUtc = new Date().toISOString().slice(0, 10);

    Promise.all([
      fetch("/api/desk/settings").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/desk/followups").then((r) => (r.ok ? r.json() : { followups: [] })),
      fetch("/api/desk/calendar").then((r) => (r.ok ? r.json() : { events: [] })),
      fetch("/api/desk/roll-call").then((r) => (r.ok ? r.json() : { rollCalls: [] })),
      fetch("/api/desk/notices").then((r) => (r.ok ? r.json() : { notices: [] })),
    ])
      .then(([sData, fData, cData, rData, nData]) => {
        if (sData?.alliance_tag) setAllianceTag(sData.alliance_tag);
        if (sData?.alliance_name) setAllianceName(sData.alliance_name);

        const followups: FollowUp[] = fData.followups || [];
        const events: CalEvent[] = cData.events || [];
        const rollCalls: RollCall[] = rData.rollCalls || [];
        const notices: Notice[] = nData.notices || [];

        setOpenFollowUps(followups.filter((f) => f.status !== "resolved").length);
        setUpcomingEvents(events.filter((e) => e.event_date >= todayUtc));
        setOpenRollCalls(rollCalls.filter((rc) => rc.is_open));
        setRecentNotices(notices);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      href: "/desk/follow-up",
      label: "Open Follow-ups",
      count: openFollowUps,
      sub: openFollowUps === 1 ? "member needs review" : "members need review",
    },
    {
      href: "/desk/calendar",
      label: "Upcoming Events",
      count: upcomingEvents.length,
      sub: "scheduled in ST (UTC)",
    },
    {
      href: "/desk/roll-call",
      label: "Open Roll Calls",
      count: openRollCalls.length,
      sub: "accepting RSVPs",
    },
    {
      href: "/desk/notices",
      label: "Recent Notices",
      count: recentNotices.length,
      sub: "saved announcements",
    },
  ];

  const nextEvent = upcomingEvents[0] || null;
  const latestNotice = recentNotices[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold">
            {allianceTag ? `[${allianceTag}] Officers' Desk` : "Officers' Desk"}
          </h1>
          <p className="text-xs text-[#e4c7dc] mt-1">
            {allianceTag
              ? `${allianceName ? `${allianceName} · ` : ""}Server 335 command center — live overview.`
              : "Server 335 command center — live overview."}
          </p>
        </div>
        <Link
          href="/desk/settings"
          className="px-3 py-1.5 rounded-lg bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] text-xs font-semibold text-[#f9a8d4]"
        >
          Alliance Settings
        </Link>
      </div>

      {/* Live Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] transition flex flex-col justify-between"
          >
            <div className="text-[11px] uppercase font-bold text-[#f9a8d4]">
              {card.label}
            </div>
            <div className="text-3xl font-serif font-bold text-white mt-2">
              {loading ? "—" : card.count}
            </div>
            <div className="text-[11px] text-[#e4c7dc] mt-1">{card.sub}</div>
          </Link>
        ))}
      </div>

      {/* Quick Previews */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-[#f9a8d4]">Next Scheduled Event</span>
            <Link href="/desk/calendar" className="text-[11px] text-[#f9a8d4] underline">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="text-xs text-[#e4c7dc]">Loading...</div>
          ) : nextEvent ? (
            <div>
              <div className="font-bold text-sm text-white">{nextEvent.title}</div>
              <div className="text-xs text-[#e4c7dc] mt-0.5">
                {nextEvent.event_date} · {nextEvent.event_time_utc} ST (UTC) · {nextEvent.category}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#e4c7dc]">No upcoming events scheduled.</div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-[#f9a8d4]">Latest Notice</span>
            <Link href="/desk/notices" className="text-[11px] text-[#f9a8d4] underline">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="text-xs text-[#e4c7dc]">Loading...</div>
          ) : latestNotice ? (
            <div>
              <div className="font-bold text-sm text-white">{latestNotice.title}</div>
              <p className="text-xs text-[#e4c7dc] mt-0.5 line-clamp-2">{latestNotice.body}</p>
            </div>
          ) : (
            <div className="text-xs text-[#e4c7dc]">No notices posted yet.</div>
          )}
        </div>
      </div>
    </div>
  );
}

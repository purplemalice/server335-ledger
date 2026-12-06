"use client";

import React from "react";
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

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#220d1c] text-white font-sans flex flex-col md:flex-row">
      <aside className="w-full md:w-60 bg-[#160612] border-b md:border-b-0 md:border-r border-[#5c274e] p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-[#5c274e]">
            <CuteLighthouse className="w-8 h-8 shrink-0" />
            <div>
              <div className="font-serif font-bold text-sm leading-tight">[NODC] Desk</div>
              <div className="text-[11px] text-[#e4c7dc]">Server 335 Officers</div>
            </div>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? "bg-[#f472b6] text-[#180713]"
                      : "text-[#e4c7dc] hover:bg-[#33142b] hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 mt-4 border-t border-[#5c274e] hidden md:block">
          <Link
            href="/"
            className="text-xs text-[#f9a8d4] hover:text-white underline"
          >
            ← Back to Event Ledger
          </Link>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 max-w-4xl w-full">{children}</main>
    </div>
  );
}

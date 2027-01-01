"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function MapModeToggle() {
  const pathname = usePathname();
  const isFrozen = pathname.includes("frozen-map");

  return (
    <div className="inline-flex items-center p-1 rounded-full bg-[#120b10] border border-[#4a2e3e] shadow-inner">
      <Link
        href="/city-distributor"
        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
          !isFrozen
            ? "bg-amber-500 text-[#120b10] shadow"
            : "text-[#b8a3b0] hover:text-white"
        }`}
      >
        Normal Map
      </Link>
      <Link
        href="/frozen-map"
        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
          isFrozen
            ? "bg-amber-500 text-[#120b10] shadow"
            : "text-[#b8a3b0] hover:text-white"
        }`}
      >
        ❄️ Frozen Era Map
      </Link>
    </div>
  );
}

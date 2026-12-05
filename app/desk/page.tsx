import Link from "next/link";

export default function DeskHomePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold">Officers&apos; Desk</h1>
        <p className="text-xs text-[#e4c7dc] mt-1">
          NODC command center for Server 335 — notices, roll call, calendar, and Discord webhooks.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/desk/settings"
          className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] hover:border-[#f472b6] transition"
        >
          <div className="text-xs uppercase font-bold text-[#f9a8d4]">Step 1</div>
          <div className="text-base font-bold mt-1">Alliance Settings &amp; Webhooks</div>
          <p className="text-xs text-[#e4c7dc] mt-1">
            Connect your Leaders&apos;, Members&apos;, and Raid Shield Discord channels.
          </p>
        </Link>

        <div className="p-4 rounded-xl bg-[#33142b] border border-[#5c274e] opacity-75">
          <div className="text-xs uppercase font-bold text-[#f9a8d4]">Coming in Phase 2</div>
          <div className="text-base font-bold mt-1">Members &amp; Follow-up</div>
          <p className="text-xs text-[#e4c7dc] mt-1">
            Track joins, leaves, and inactive members from your Server 335 snapshots.
          </p>
        </div>
      </div>
    </div>
  );
}

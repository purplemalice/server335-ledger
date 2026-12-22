import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const secret = process.env.CRON_SECRET;

    if (secret && authHeader !== `Bearer ${secret}`) {
      console.error("[cron-sync] Unauthorized request");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : new URL(req.url).origin);

    const today = new Date().toISOString().slice(0, 10);
    console.log(`[cron-sync] Starting daily sync for ${today} via ${baseUrl}`);

    const res = await fetch(`${baseUrl}/api/sync-lastasylum`, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        adminPassword: process.env.ADMIN_PASSWORD,
        eventName: `Daily Auto-Sync ${today}`,
        snapshotType: "auto",
        fresh: false,       // Uses cached copy first (fast, avoids 60s timeout)
        syncAll: false,     // Prevents blowing the 1,000/day API limit at once
        topCount: 100,      // Always refresh top 100 players daily
        batchLimit: 650,    // Then refresh up to 650 oldest-synced players
        minQuotaBuffer: 150 // Stop early when X-RateLimit-Remaining <= 150
      }),
    });

    const rawText = await res.text();
    let data: any;
    try {
      data = JSON.parse(rawText);
    } catch {
      console.error("[cron-sync] Non-JSON response:", res.status, rawText.slice(0, 300));
      return NextResponse.json(
        {
          error: "sync-lastasylum returned non-JSON",
          status: res.status,
          body: rawText.slice(0, 300),
        },
        { status: 502 }
      );
    }

    if (!res.ok) {
      console.error("[cron-sync] sync-lastasylum failed:", res.status, data);
      return NextResponse.json(
        { error: data.error || "Cron sync failed", data },
        { status: res.status }
      );
    }

    console.log("[cron-sync] Sync completed:", data);
    return NextResponse.json({ ok: true, ...data });
  } catch (err: any) {
    console.error("[cron-sync] Unhandled error:", err);
    return NextResponse.json(
      { error: err?.message || "Cron sync failed" },
      { status: 500 }
    );
  }
}

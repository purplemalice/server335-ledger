import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const secret = process.env.CRON_SECRET;
    if (secret && authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { origin } = new URL(req.url);
    const today = new Date().toISOString().slice(0, 10);

    const res = await fetch(`${origin}/api/sync-lastasylum`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        adminPassword: process.env.ADMIN_PASSWORD,
        eventName: `Daily Auto-Sync ${today}`,
        snapshotType: "auto",
        fresh: false,
          syncAll: true,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ error: data.error || "Cron sync failed", data }, { status: res.status });
    }

    return NextResponse.json({ ok: true, ...data });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Cron sync failed" }, { status: 500 });
  }
}

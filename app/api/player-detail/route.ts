import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const playerId = searchParams.get("id");
  if (!playerId) {
    return NextResponse.json({ error: "Missing player id" }, { status: 400 });
  }

  const laKey = (process.env.LASTASYLUM_API_KEY || "").trim();
  if (!laKey) {
    return NextResponse.json({ error: "Missing LASTASYLUM_API_KEY" }, { status: 500 });
  }

  const res = await fetch(
    `https://lastasylum.gg/api/v1/players/${encodeURIComponent(playerId)}`,
    {
      headers: { "X-API-Key": laKey, Accept: "application/json" },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    return NextResponse.json(
      { error: `LastAsylum player lookup failed (${res.status})` },
      { status: res.status }
    );
  }

  const data = await res.json();

  // Strip map coordinates for NODC members so they are never exposed over the API
  const allianceTag = String(data?.alliance?.tag || "").trim().toUpperCase();
  if (allianceTag === "NODC" && data.city) {
    data.city = null;
  }

  return NextResponse.json(data);
}

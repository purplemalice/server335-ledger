import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = (searchParams.get("id") || "").trim();

    if (!id) {
      return NextResponse.json({ error: "Missing player id" }, { status: 400 });
    }

    const laKey = (process.env.LASTASYLUM_API_KEY || "").trim();
    if (!laKey) {
      return NextResponse.json(
        { error: "LASTASYLUM_API_KEY not configured" },
        { status: 500 }
      );
    }

    const res = await fetch(
      `https://lastasylum.gg/api/v1/players/${encodeURIComponent(id)}`,
      {
        headers: { "X-API-Key": laKey, Accept: "application/json" },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json(
        { error: `LastAsylum player error (${res.status}): ${txt}` },
        { status: 502 }
      );
    }

    const data = await res.json();

    // Strip map coordinates for privacy
    if (data && typeof data === "object") {
      delete data.x;
      delete data.y;
      delete data.coords;
      delete data.coordinates;
      delete data.location;
      if (data.city && typeof data.city === "object") {
        delete data.city.x;
        delete data.city.y;
        delete data.city.coords;
      }
    }

    const rawSquads = Array.isArray(data?.squads) ? data.squads : [];
    const enrichedSquads = rawSquads.map(
      (sq: Record<string, unknown>, idx: number) => {
        const teamNum = Number(sq.team ?? idx + 1);
        let label = `Squad ${teamNum > 0 ? teamNum : idx + 1}`;
        if (teamNum >= 200) label = `Alliance Caravan Def #${teamNum - 200}`;
        else if (teamNum >= 100) label = `Personal Caravan Def #${teamNum - 100}`;
        else if (teamNum === 0) label = `Formation #${idx + 1}`;

        const heroesRaw = Array.isArray(sq.heroes) ? sq.heroes : [];
        const heroes = heroesRaw.map((h: Record<string, unknown>) => ({
          id: Number(h.id ?? 0),
          level: h.level != null ? Number(h.level) : null,
          star: h.star != null ? Number(h.star) : 0,
          quality: h.quality != null ? Number(h.quality) : 0,
          awaken: h.awaken != null ? Number(h.awaken) : 0,
          exclusiveStar:
            h.exclusiveStar != null ? Number(h.exclusiveStar) : -1,
        }));

        const troopsRaw = Array.isArray(sq.troops) ? sq.troops : [];
        const totalTroops = troopsRaw.reduce(
          (sum: number, t: Record<string, unknown>) =>
            sum + (Number(t.count) || 0),
          0
        );

        return {
          team: teamNum,
          label,
          power: sq.power != null ? Number(sq.power) : null,
          seen: sq.seen ?? null,
          raven: sq.raven != null ? Number(sq.raven) : null,
          totalTroops,
          troops: troopsRaw,
          heroes,
        };
      }
    );

    return NextResponse.json({
      ...data,
      squads: enrichedSquads,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

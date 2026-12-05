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

    const headers = { "X-API-Key": laKey, Accept: "application/json" };

    const [playerRes, squadsRes] = await Promise.all([
      fetch(`https://lastasylum.gg/api/v1/players/${encodeURIComponent(id)}`, {
        headers,
        cache: "no-store",
      }),
      fetch(
        `https://lastasylum.gg/api/v1/players/${encodeURIComponent(id)}/squads`,
        { headers, cache: "no-store" }
      ).catch(() => null),
    ]);

    if (!playerRes.ok) {
      const txt = await playerRes.text();
      return NextResponse.json(
        { error: `LastAsylum player error (${playerRes.status}): ${txt}` },
        { status: 502 }
      );
    }

    const data = await playerRes.json();
    const squadsPayload =
      squadsRes && squadsRes.ok ? await squadsRes.json() : null;

    // Strip any map coordinates for privacy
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

    // Merge rich squad & hero details when available
    const rawSquads = Array.isArray(squadsPayload)
      ? squadsPayload
      : squadsPayload?.squads ??
        squadsPayload?.rows ??
        data?.squads ??
        [];

    const enrichedSquads = (Array.isArray(rawSquads) ? rawSquads : []).map(
      (sq: Record<string, unknown>, idx: number) => {
        const heroesRaw = Array.isArray(sq.heroes)
          ? sq.heroes
          : Array.isArray(sq.lineup)
          ? sq.lineup
          : Array.isArray(sq.members)
          ? sq.members
          : [];

        const heroes = heroesRaw.map((h: Record<string, unknown>) => ({
          id: h.id ?? h.heroId ?? h.hero_id ?? null,
          name: String(h.name || h.heroName || h.hero_name || "Hero"),
          level: h.level != null ? Number(h.level) : null,
          stars:
            h.stars != null
              ? Number(h.stars)
              : h.star != null
              ? Number(h.star)
              : h.rank != null
              ? Number(h.rank)
              : null,
          rarity: h.rarity ? String(h.rarity) : h.tier ? String(h.tier) : null,
          role: h.role ? String(h.role) : h.type ? String(h.type) : null,
        }));

        return {
          ...sq,
          slot: Number(sq.slot ?? sq.index ?? idx + 1),
          power: Number(sq.power ?? sq.might ?? 0),
          vehicle:
            typeof sq.vehicle === "object" && sq.vehicle !== null
              ? sq.vehicle
              : sq.vehicleName
              ? { name: sq.vehicleName, level: sq.vehicleLevel }
              : sq.vehicle ?? null,
          troopType: sq.troopType ?? sq.troop_type ?? sq.unitType ?? null,
          heroesCount:
            heroes.length > 0
              ? heroes.length
              : Number(sq.heroesCount ?? sq.heroCount ?? 0),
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

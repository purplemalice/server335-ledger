import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getLapAlliance, getLapPlayer } from "@/lib/lapApi";
import { getDeskAllianceTag } from "@/lib/deskAuth";

const SERVER_ID = 335;
const OFFICER_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours
const TIER_ORDER = ["T10", "T9", "T8", "T7", "T6", "T5-"] as const;
type TroopTier = (typeof TIER_ORDER)[number];

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

function normalizeTier(raw: unknown): TroopTier | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const match = String(raw).toUpperCase().match(/T?\s*(\d+)/);
  if (!match) return null;
  const n = Number(match[1]);
  if (n >= 10) return "T10";
  if (n === 9) return "T9";
  if (n === 8) return "T8";
  if (n === 7) return "T7";
  if (n === 6) return "T6";
  if (n >= 1) return "T5-";
  return null;
}

function extractHighestSquadTier(playerPayload: any): TroopTier | null {
  const p = playerPayload?.player || playerPayload?.data || playerPayload;
  const squads = Array.isArray(p?.squads)
    ? p.squads
    : Array.isArray(p?.marches)
      ? p.marches
      : Array.isArray(p?.formations)
        ? p.formations
        : Array.isArray(p?.troops)
          ? p.troops
          : [];

  const found = new Set<TroopTier>();

  for (const sq of squads) {
    const direct =
      normalizeTier(sq?.troop_tier) ??
      normalizeTier(sq?.tier) ??
      normalizeTier(sq?.troop_level) ??
      normalizeTier(sq?.soldier_level) ??
      normalizeTier(sq?.level) ??
      normalizeTier(sq?.grade);
    if (direct) found.add(direct);

    const units = Array.isArray(sq?.units)
      ? sq.units
      : Array.isArray(sq?.troops)
        ? sq.troops
        : Array.isArray(sq?.soldiers)
          ? sq.soldiers
          : [];

    for (const u of units) {
      const unitTier =
        normalizeTier(u?.troop_tier) ??
        normalizeTier(u?.tier) ??
        normalizeTier(u?.level) ??
        normalizeTier(u?.grade) ??
        normalizeTier(u?.name);
      if (unitTier) found.add(unitTier);
    }
  }

  for (const tier of TIER_ORDER) {
    if (found.has(tier)) return tier;
  }
  return null

import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { lapFetch } from "@/lib/lapApi";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

function makePassword(tag: string) {
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase(); // e.g. A3F91C
  return `${tag}-${rand}`;
}

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const master = process.env.MASTER_DESK_PASSWORD?.trim();
  if (!master || auth !== `Bearer ${master}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = await lapFetch("/v1/alliances/335", true);
  const list = Array.isArray(raw.alliances) ? raw.alliances : Array.isArray(raw.data) ? raw.data : [];
  const top32 = list.slice(0, 32);

  const supabase = getSupabase();
  const results: { tag: string; name: string; password: string }[] = [];

  for (const a of top32) {
    const tag = String(a.abbreviation ?? a.tag ?? "").trim().toUpperCase();
    const name = String(a.name ?? tag).trim();
    if (!tag) continue;

    // Keep existing password if already seeded
    const { data: existing } = await supabase
      .from("desk_settings")
      .select("alliance_tag, desk_password")
      .eq("alliance_tag", tag)
      .maybeSingle();

    if (existing) {
      results.push({ tag, name, password: existing.desk_password });
      continue;
    }

    const password = makePassword(tag);
    await supabase.from("desk_settings").insert({
      alliance_tag: tag,
      alliance_name: name,
      desk_password: password,
    });
    results.push({ tag, name, password });
  }

  return NextResponse.json({ count: results.length, alliances: results });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key") || "";
  const proxyReq = new Request(req.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
  });
  return POST(proxyReq);
}

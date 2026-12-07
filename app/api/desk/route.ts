import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { COOKIE_NAME, getDeskAllianceTag, signDeskToken } from "@/lib/deskAuth";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

// GET: returns unlocked allianceTag + Top 32 alliance list for the login dropdown
export async function GET() {
  const supabase = getSupabase();
  const currentTag = await getDeskAllianceTag();

  const { data: alliances } = await supabase
    .from("desk_settings")
    .select("alliance_tag, alliance_name")
    .order("alliance_tag", { ascending: true });

  return NextResponse.json({
    authenticated: Boolean(currentTag),
    allianceTag: currentTag,
    alliances: alliances || [],
  });
}

// POST: verify alliance password (or MASTER_DESK_PASSWORD) and set session cookie
export async function POST(req: Request) {
  const { allianceTag, password } = await req.json();
  const tag = String(allianceTag || "").trim().toUpperCase();
  const pass = String(password || "").trim();

  if (!tag || !pass) {
    return NextResponse.json({ error: "Select an alliance and enter password." }, { status: 400 });
  }

  const supabase = getSupabase();
  const { data: row } = await supabase
    .from("desk_settings")
    .select("alliance_tag, desk_password")
    .eq("alliance_tag", tag)
    .single();

  if (!row) {
    return NextResponse.json({ error: "Alliance desk not found." }, { status: 404 });
  }

  const masterPass = process.env.MASTER_DESK_PASSWORD?.trim();
  const isValid = pass === row.desk_password || (Boolean(masterPass) && pass === masterPass);

  if (!isValid) {
    return NextResponse.json({ error: "Incorrect desk password." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, allianceTag: tag });
  res.cookies.set(COOKIE_NAME, signDeskToken(tag), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  });
  return res;
}

// DELETE: lock / log out of desk
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(COOKIE_NAME);
  return res;
}

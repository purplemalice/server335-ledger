import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  COOKIE_NAME,
  getDeskAllianceTag,
  signDeskToken,
} from "@/lib/deskAuth";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key);
}

export async function GET() {
  try {
    const activeTag = await getDeskAllianceTag();
    const supabase = getSupabase();

    const { data: rows, error } = await supabase
      .from("desk_settings")
      .select("alliance_tag, alliance_name")
      .order("alliance_tag", { ascending: true });

    const alliances = error
      ? []
      : (rows || []).filter((r) => Boolean(r.alliance_tag));

    return NextResponse.json({
      unlocked: Boolean(activeTag),
      allianceTag: activeTag,
      alliances,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to check desk session", alliances: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const tag = String(body.alliance_tag || body.allianceTag || "")
      .trim()
      .toUpperCase();
    const password = String(body.password || "").trim();

    if (!tag || !password) {
      return NextResponse.json(
        { error: "Alliance and password are required." },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    const { data: setting, error } = await supabase
      .from("desk_settings")
      .select("alliance_tag, desk_password")
      .eq("alliance_tag", tag)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const masterPassword = (
      process.env.MASTER_DESK_PASSWORD ||
      process.env.ADMIN_PASSWORD ||
      ""
    ).trim();
    const alliancePassword = String(setting?.desk_password || "").trim();

    const isMasterMatch = Boolean(masterPassword && password === masterPassword);
    const isAllianceMatch = Boolean(alliancePassword && password === alliancePassword);

    if (!isMasterMatch && !isAllianceMatch) {
      return NextResponse.json(
        { error: "Invalid password for that alliance." },
        { status: 401 }
      );
    }

    const token = signDeskToken(tag);
    const res = NextResponse.json({
      ok: true,
      unlocked: true,
      allianceTag: tag,
    });

    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });

    return res;
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to unlock desk" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, unlocked: false });
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

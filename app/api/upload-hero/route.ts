import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const heroId = String(formData.get("heroId") || "").trim().replace(/[^0-9]/g, "");
    const file = formData.get("file") as File | null;

    if (!heroId || !file) {
      return NextResponse.json(
        { error: "Please enter a numeric Hero ID (e.g. 30006) and select an image." },
        { status: 400 }
      );
    }

    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Supabase service credentials are not configured on Vercel." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadErr } = await supabase.storage
      .from("heroes")
      .upload(`${heroId}.png`, buffer, {
        contentType: file.type || "image/png",
        upsert: true,
        cacheControl: "60",
      });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: pub } = supabase.storage.from("heroes").getPublicUrl(`${heroId}.png`);
    return NextResponse.json({
      ok: true,
      heroId,
      url: `${pub.publicUrl}?t=${Date.now()}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "desk_session";

function getSecret() {
  return (
    process.env.MASTER_DESK_PASSWORD ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "server335-desk-secret"
  );
}

export function signDeskToken(allianceTag: string): string {
  const payload = Buffer.from(
    JSON.stringify({ tag: allianceTag.toUpperCase(), exp: Date.now() + 1000 * 60 * 60 * 24 * 14 })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDeskToken(token?: string | null): string | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  if (sig !== expected) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed?.tag || Date.now() > Number(parsed.exp)) return null;
    return String(parsed.tag).toUpperCase();
  } catch {
    return null;
  }
}

export async function getDeskAllianceTag(): Promise<string | null> {
  const cookieStore = await cookies();
  return verifyDeskToken(cookieStore.get(COOKIE_NAME)?.value);
}

export { COOKIE_NAME };

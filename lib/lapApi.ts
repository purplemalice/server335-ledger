const BASE_URL = (
  process.env.LAP_API_BASE_URL || "https://lastasylumtracker.com"
).replace(/\/+$/, "");

function getHeaders(): HeadersInit {
  const key = process.env.LAP_API_KEY;
  if (!key) throw new Error("LAP_API_KEY is not configured in environment variables.");
  return {
    Authorization: `Bearer ${key}`,
    "X-API-Key": key,
    "User-Agent": "Server335Ledger/1.0 (+https://server335-ledger.vercel.app)",
    Accept: "application/json",
  };
}

export async function lapFetch<T = any>(path: string, fresh = false): Promise<T> {
  const sep = path.includes("?") ? "&" : "?";
  const url = `${BASE_URL}${path}${fresh ? `${sep}fresh=1` : ""}`;
  const res = await fetch(url, {
    headers: getHeaders(),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`LAP API ${res.status} on ${path}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

export async function getLapPlayer(uid: string | number, fresh = false) {
  return lapFetch(`/v1/players/${encodeURIComponent(String(uid))}`, fresh);
}

export async function getLapAlliance(server: number, tag: string, fresh = false) {
  return lapFetch(
    `/v1/alliances/${server}/${encodeURIComponent(tag.replace(/^\[|\]$/g, ""))}`,
    fresh
  );
}

export async function getLapQuota() {
  return lapFetch("/v1/quota");
}

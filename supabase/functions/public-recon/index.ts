const allowedOrigins = new Set([
  "https://pentrasec.app",
  "https://www.pentrasec.app",
  "https://tweak-13.github.io"
]);
const rateBuckets = new Map<string, number[]>();
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://pentrasec.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

function normaliseDomain(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 253) return null;
  let value = input.trim().toLowerCase();
  value = value.replace(/^https?:\/\//, "").split(/[/?#]/, 1)[0].replace(/:\d+$/, "").replace(/\.$/, "");
  if (!value || value.includes("@") || value.includes(":") || value === "localhost" || value.endsWith(".local")) return null;
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value) || value.includes("..")) return null;
  const labels = value.split(".");
  if (labels.length < 2 || labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  if (labels[labels.length - 1].length < 2) return null;
  return value;
}
async function fetchJson(url: string, accept = "application/json") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { headers: { Accept: accept, "User-Agent": "PentraSec-Public-Recon/1.0" }, signal: controller.signal });
    if (!response.ok) throw new Error("upstream_http_" + response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}
function rateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (rateBuckets.get(ip) ?? []).filter((stamp) => now - stamp < 60_000);
  if (recent.length >= 4) return false;
  recent.push(now);
  rateBuckets.set(ip, recent);
  if (rateBuckets.size > 5000) rateBuckets.clear();
  return true;
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return reply({ error: "origin_not_allowed" }, 403, origin);
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(ip)) return reply({ error: "rate_limited", message: "Please wait one minute before running another public lookup." }, 429, origin);
  try {
    const body = await req.json();
    const domain = normaliseDomain(body?.target);
    if (!domain) return reply({ error: "invalid_domain", message: "Enter a public domain name such as example.com. IP addresses and local hostnames are not supported by public domain reconnaissance." }, 400, origin);
    const types = ["A", "AAAA", "MX", "NS", "TXT", "CAA"];
    const jobs = types.map(async (type) => {
      const data = await fetchJson("https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(domain) + "&type=" + type, "application/dns-json");
      return { type, status: data.Status, records: (data.Answer ?? []).slice(0, 30).map((record: any) => ({ name: record.name, type: record.type, ttl: record.TTL, value: record.data })) };
    });
    const dnsSettled = await Promise.allSettled(jobs);
    const dns = dnsSettled.map((item, index) => item.status === "fulfilled" ? item.value : ({ type: types[index], error: "lookup_failed" }));
    const [certResult, rdapResult] = await Promise.allSettled([
      fetchJson("https://crt.sh/?q=%25." + encodeURIComponent(domain) + "&output=json"),
      fetchJson("https://rdap.org/domain/" + encodeURIComponent(domain))
    ]);
    const hostSet = new Set<string>();
    if (certResult.status === "fulfilled" && Array.isArray(certResult.value)) {
      for (const cert of certResult.value.slice(0, 1000)) {
        for (const raw of String(cert.name_value ?? "").split("\n")) {
          const host = raw.trim().replace(/^\*\./, "").toLowerCase();
          if (host === domain || host.endsWith("." + domain)) hostSet.add(host);
        }
      }
    }
    let rdap: Record<string, unknown> | null = null;
    if (rdapResult.status === "fulfilled") {
      const source = rdapResult.value;
      rdap = {
        handle: source.handle ?? null,
        ldhName: source.ldhName ?? domain,
        status: source.status ?? [],
        events: (source.events ?? []).slice(0, 8),
        nameservers: (source.nameservers ?? []).slice(0, 20).map((ns: any) => ns.ldhName).filter(Boolean),
        entities: (source.entities ?? []).slice(0, 10).map((entity: any) => ({ roles: entity.roles ?? [], handle: entity.handle ?? null }))
      };
    }
    return reply({
      ok: true,
      target: domain,
      generated_at: new Date().toISOString(),
      sources: {
        dns,
        certificate_transparency: { subdomains: [...hostSet].sort().slice(0, 250), entries_reviewed: certResult.status === "fulfilled" ? certResult.value.length : 0, available: certResult.status === "fulfilled" },
        rdap: { data: rdap, available: rdapResult.status === "fulfilled" }
      },
      notices: [
        "This is public passive reconnaissance only; no ports were probed and no target was crawled.",
        "Certificate-transparency names and DNS records are observations, not confirmation that a host is live or vulnerable."
      ]
    }, 200, origin);
  } catch (error) {
    console.error("public-recon failure", error);
    return reply({ error: "reconnaissance_failed", message: "One or more public intelligence sources could not be reached. Please retry shortly." }, 502, origin);
  }
});

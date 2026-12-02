import { spawn } from "node:child_process";
import { lookup } from "node:dns/promises";

const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
for (const name of required) if (!process.env[name]) throw new Error(name + " is required");
const base = process.env.SUPABASE_URL.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const pollMs = Number(process.env.POLL_INTERVAL_MS || 5000);
const timeoutMs = Number(process.env.JOB_TIMEOUT_MS || 900000);
const maxOutput = Number(process.env.MAX_OUTPUT_BYTES || 350000);

async function db(path, options = {}) {
  const response = await fetch(base + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer: options.prefer || "return=representation",
      ...(options.headers || {})
    }
  });
  const raw = await response.text();
  if (!response.ok) throw new Error("database_http_" + response.status + ": " + raw.slice(0, 500));
  return raw ? JSON.parse(raw) : null;
}
const eq = (value) => "eq." + encodeURIComponent(value);
const clip = (value) => Buffer.from(value || "").subarray(0, maxOutput).toString("utf8");

function ipv4Number(address) {
  const p = address.split(".").map(Number);
  if (p.length !== 4 || p.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return null;
  return (((p[0] * 256 + p[1]) * 256 + p[2]) * 256 + p[3]) >>> 0;
}
function inCidr(ip, cidr) {
  const [network, prefixText] = cidr.split("/");
  const n = ipv4Number(network), x = ipv4Number(ip), prefix = prefixText === undefined ? 32 : Number(prefixText);
  if (n === null || x === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (n & mask) === (x & mask);
}
function publicIPv4(ip) {
  const blocked = [
    "0.0.0.0/8","10.0.0.0/8","100.64.0.0/10","127.0.0.0/8","169.254.0.0/16",
    "172.16.0.0/12","192.0.0.0/24","192.0.2.0/24","192.168.0.0/16",
    "198.18.0.0/15","198.51.100.0/24","203.0.113.0/24","224.0.0.0/4","240.0.0.0/4"
  ];
  return ipv4Number(ip) !== null && !blocked.some((range) => inCidr(ip, range));
}
function domainName(value) {
  const v = String(value || "").trim().toLowerCase().replace(/\.$/, "");
  if (v.length > 253 || v.includes("/") || v.includes(":") || v.includes("@")) return null;
  const labels = v.split(".");
  if (labels.length < 2 || labels.some((x) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))) return null;
  return v;
}
function hostAllowed(host, root, scope) {
  const h = domainName(host);
  if (!h || !root) return false;
  const allowed = Array.isArray(scope.allowed_hosts) ? scope.allowed_hosts.map(domainName).filter(Boolean) : [];
  if (!allowed.includes(root)) return false;
  return h === root || (scope.include_subdomains === true && h.endsWith("." + root));
}
async function assertPublicHost(host) {
  const records = await lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some((record) => record.family !== 4 || !publicIPv4(record.address))) {
    throw new Error("blocked_non_public_destination:" + host);
  }
  return records.map((r) => r.address);
}
function run(name, args, input = "") {
  return new Promise((resolve, reject) => {
    const child = spawn(name, args, { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, HOME: "/home/scanner" } });
    let stdout = "", stderr = "", bytes = 0, settled = false;
    const timer = setTimeout(() => { child.kill("SIGKILL"); finish(new Error(name + "_timeout")); }, timeoutMs);
    function collect(which, chunk) {
      bytes += chunk.length;
      if (bytes > maxOutput * 2) { child.kill("SIGKILL"); finish(new Error(name + "_output_limit")); return; }
      if (which === "out") stdout += chunk.toString();
      else stderr += chunk.toString();
    }
    function finish(error, code) {
      if (settled) return;
      settled = true; clearTimeout(timer);
      if (error) reject(error);
      else resolve({ engine: name, exit_code: code, stdout: clip(stdout), stderr: clip(stderr) });
    }
    child.stdout.on("data", (chunk) => collect("out", chunk));
    child.stderr.on("data", (chunk) => collect("err", chunk));
    child.on("error", (error) => finish(error));
    child.on("close", (code) => code === 0 ? finish(null, code) : finish(new Error(name + "_exit_" + code + ": " + clip(stderr).slice(0, 300))));
    child.stdin.end(input);
  });
}
function jsonLines(text) {
  return text.split(/\r?\n/).filter(Boolean).flatMap((line) => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}
function hostFromUrl(value) {
  try { return new URL(value).hostname.toLowerCase(); } catch { return null; }
}
async function createRun(request, engine) {
  const rows = await db("scan_runs", { method: "POST", body: JSON.stringify({
    workspace_id: request.workspace_id, assessment_request_id: request.id,
    engine, status: "running", started_at: new Date().toISOString(),
    summary: { worker: "pentrasec-scanner-worker" }
  }) });
  return rows[0];
}
async function finishRun(runRow, status, summary) {
  await db("scan_runs?id=" + eq(runRow.id), { method: "PATCH", body: JSON.stringify({
    status, finished_at: new Date().toISOString(), summary
  }) });
}
async function loadAndValidate(request) {
  const [targets, auths] = await Promise.all([
    db("targets?id=" + eq(request.target_id) + "&select=*"),
    db("target_authorizations?id=" + eq(request.authorization_id) + "&select=*")
  ]);
  const target = targets[0], auth = auths[0];
  if (!target || !auth) throw new Error("target_or_authorization_missing");
  if (target.verification_status !== "verified") throw new Error("target_not_verified");
  if (target.workspace_id !== request.workspace_id || auth.workspace_id !== request.workspace_id || auth.target_id !== target.id) throw new Error("authorization_target_mismatch");
  if (auth.authorized_by !== request.requested_by || auth.revoked_at || Date.parse(auth.expires_at) <= Date.now()) throw new Error("authorization_invalid_or_expired");
  const scope = auth.scope && typeof auth.scope === "object" ? auth.scope : {};
  if (scope.profile && scope.profile !== request.profile) throw new Error("profile_not_in_authorized_scope");
  return { target, auth, scope };
}
async function runWeb(request, target, scope) {
  const root = domainName(target.value);
  if (!root || !hostAllowed(root, root, scope)) throw new Error("root_domain_not_in_explicit_allowed_hosts_scope");
  await assertPublicHost(root);
  const outputs = [];
  const sub = await run("subfinder", ["-silent", "-d", root, "-max-time", "60", "-timeout", "10", "-t", "5"]);
  outputs.push(sub);
  const discovered = [...new Set([root, ...sub.stdout.split(/\r?\n/).map((x) => x.trim()).filter((h) => hostAllowed(h, root, scope))])];
  const safeHosts = [];
  for (const host of discovered) {
    try { await assertPublicHost(host); safeHosts.push(host); }
    catch (error) { console.warn("Host excluded by destination policy", host, String(error)); }
  }
  if (!safeHosts.includes(root)) throw new Error("no_public_in_scope_hosts_resolved");
  const probe = await run("httpx", ["-silent", "-json", "-rl", "2", "-threads", "5", "-timeout", "10", "-retries", "0", "-no-color"], safeHosts.join("\n") + "\n");
  outputs.push(probe);
  const urls = [...new Set(jsonLines(probe.stdout).map((x) => x.url || x.final_url).filter((url) => {
    const host = hostFromUrl(url); return host && hostAllowed(host, root, scope);
  }))];
  const crawl = urls.length ? await run("katana", ["-silent", "-jsonl", "-d", "2", "-c", "2", "-rl", "2", "-timeout", "10", "-dr"], urls.join("\n") + "\n") : { engine: "katana", exit_code: 0, stdout: "", stderr: "No in-scope HTTP URLs returned." };
  outputs.push(crawl);
  const crawlUrls = jsonLines(crawl.stdout).map((x) => x.request?.endpoint || x.endpoint || x.url).filter((url) => {
    const host = hostFromUrl(url); return host && hostAllowed(host, root, scope);
  });
  const nucleiTargets = [...new Set([...urls, ...crawlUrls])].slice(0, 500);
  const nuclei = nucleiTargets.length ? await run("nuclei", ["-silent", "-jsonl", "-rl", "2", "-c", "2", "-bs", "2", "-timeout", "5", "-retries", "0", "-tags", "misconfig,exposure,ssl", "-exclude-tags", "dos,fuzz,intrusive,code", "-disable-update-check", "-no-interactsh"], nucleiTargets.join("\n") + "\n") : { engine: "nuclei", exit_code: 0, stdout: "", stderr: "No in-scope HTTP URLs available." };
  outputs.push(nuclei);
  return { root, discovered_hosts: safeHosts, http_urls: urls, crawled_endpoint_count: crawlUrls.length, tool_outputs: outputs };
}
async function runInfrastructure(request, target, scope) {
  const cidrs = Array.isArray(scope.allowed_cidrs) ? scope.allowed_cidrs : [];
  const value = String(target.value || "");
  if (!["ip", "cidr"].includes(target.kind) || !cidrs.includes(value)) throw new Error("exact_target_cidr_not_in_authorized_allowed_cidrs");
  const [network, prefixText] = value.split("/");
  const prefix = prefixText === undefined ? 32 : Number(prefixText);
  if (!publicIPv4(network) || !Number.isInteger(prefix) || prefix < 24 || prefix > 32) throw new Error("nmap_scope_must_be_public_ipv4_24_or_narrower");
  const nmap = await run("nmap", ["-sT", "-sV", "--top-ports", "100", "-T2", "--max-retries", "1", "-Pn", "-oX", "-", "--host-timeout", "5m", value]);
  const outputs = [nmap];
  const urls = [];
  // Nmap XML is retained as evidence. Nuclei is not run unless an HTTP URL is
  // separately provided through an authorised web profile.
  return { authorised_cidr: value, tool_outputs: outputs, http_urls: urls };
}
async function processRequest(request) {
  const [claimed] = await db("assessment_requests?id=" + eq(request.id) + "&status=eq.requested", {
    method: "PATCH", body: JSON.stringify({ status: "accepted" })
  });
  if (!claimed) return;
  let runs = [], failed = false;
  try {
    const { target, auth, scope } = await loadAndValidate(request);
    await db("assessment_requests?id=" + eq(request.id), { method: "PATCH", body: JSON.stringify({ status: "running" }) });
    const engines = request.profile === "web" ? ["subfinder", "httpx", "katana", "nuclei"] : ["nmap"];
    const parent = request.profile === "web"
      ? await runWeb(request, target, scope)
      : await runInfrastructure(request, target, scope);
    for (const engine of engines) {
      const row = await createRun(request, engine); runs.push(row);
      const output = parent.tool_outputs.find((x) => x.engine === engine) || { engine, stdout: "", stderr: "Not executed for this target profile." };
      await finishRun(row, output.exit_code === 0 ? "completed" : "failed", {
        target: target.value, profile: request.profile, engine_version: "see worker image build log",
        output: output.stdout, stderr: output.stderr, summary: engine === "subfinder" ? { discovered_hosts: parent.discovered_hosts } :
          engine === "httpx" ? { http_urls: parent.http_urls } :
          engine === "katana" ? { crawled_endpoint_count: parent.crawled_endpoint_count } :
          engine === "nuclei" ? { findings_observed: jsonLines(output.stdout).length } :
          { authorised_cidr: parent.authorised_cidr }
      });
    }
    await db("assessment_requests?id=" + eq(request.id), { method: "PATCH", body: JSON.stringify({ status: "completed" }) });
    console.log("Assessment completed", request.id, "authorization", auth.id);
  } catch (error) {
    failed = true;
    console.error("Assessment failed", request.id, String(error));
    for (const row of runs) {
      try { await finishRun(row, "failed", { error: String(error).slice(0, 500) }); } catch {}
    }
    await db("assessment_requests?id=" + eq(request.id), { method: "PATCH", body: JSON.stringify({ status: "failed" }) }).catch((e) => console.error("Unable to mark request failed", String(e)));
  }
  return !failed;
}

async function versions() {
  for (const [name, args] of [["subfinder", ["-version"]], ["httpx", ["-version"]], ["katana", ["-version"]], ["nuclei", ["-version"]], ["nmap", ["--version"]]]) {
    try { const result = await run(name, args); console.log(name, clip(result.stdout || result.stderr).split("\n")[0]); }
    catch (error) { console.error("Engine unavailable", name, String(error)); }
  }
}
async function loop() {
  console.log("PentraSec scanner worker starting; private queue poller enabled.");
  await versions();
  while (true) {
    try {
      const rows = await db("assessment_requests?status=eq.requested&select=*&order=requested_at.asc&limit=1");
      if (rows.length) await processRequest(rows[0]);
      else await new Promise((resolve) => setTimeout(resolve, pollMs));
    } catch (error) {
      console.error("Worker loop error", String(error));
      await new Promise((resolve) => setTimeout(resolve, Math.max(pollMs, 10000)));
    }
  }
}
loop().catch((error) => { console.error(error); process.exit(1); });

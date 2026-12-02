# PentraSec scanner worker

This is the separate Linux runtime for Subfinder, httpx, Katana, Nuclei and Nmap. Supabase Edge Functions remain the authenticated API/control plane; they do not execute these binaries.

## Included engines

- Subfinder 2.17.0
- httpx 1.13.0
- Katana 1.9.0
- Nuclei 3.11.1
- Nmap from the Debian Bookworm package repository (the exact package version is printed during image build and at worker startup).

ProjectDiscovery release archives are checksum-verified during image build. Keep versions pinned and update them deliberately.

## Configure

1. Provision a dedicated Linux host or container platform with outbound network policy.
2. Copy `.env.example` to `.env` on that host. Set the project URL and a private service-role key. Never put these values in the website or GitHub source.
3. Configure the host firewall/egress gateway to block loopback, private, link-local, multicast, reserved and cloud metadata destinations, and to enforce destination scope. Container-level checks are additional safeguards, not a substitute for network egress controls.
4. Build and start with `docker compose up -d --build`.
5. Review logs and verify each engine's reported version before enabling production jobs.

## Authorization scope format

The worker accepts only an active assessment request whose target is verified and whose authorization belongs to the requesting user, matches the target/workspace, is not revoked and has not expired.

For a domain web assessment, the authorization `scope` JSON must include:
```json
{
  "allowed_hosts": ["example.com"],
  "include_subdomains": false,
  "profile": "web",
  "expires_at": "2027-01-01T00:00:00Z"
}
```

Subdomains are included only when `include_subdomains` is true. Only hosts under the verified root domain are ever passed to HTTP probing, crawling or Nuclei. The worker resolves destinations and rejects private/reserved IPv4 answers. The host firewall must also prevent DNS-rebinding and redirect-based scope escapes.

For Nmap, the target must be an IP/CIDR and the exact target CIDR must appear in `scope.allowed_cidrs`. Only public IPv4 CIDRs with a prefix of /24 or narrower are accepted. Nmap uses TCP connect scanning and the top 100 ports; no UDP or exploit scripts are enabled.

## Initial scan profile

Web: Subfinder (passive enumeration), httpx (low-rate HTTP identification), Katana (depth 2, low concurrency, redirects disabled), Nuclei (curated low-impact tags only, low rate, no fuzzing/DoS/code/interactsh).

Infrastructure: Nmap only for an explicitly authorised public CIDR. Nuclei is run only against HTTP URLs discovered inside the authorised host scope.

No credential attacks, exploit execution, destructive checks, fuzzing, denial-of-service tests, or out-of-scope redirects are part of this worker.

## Queue and result persistence

The worker polls `assessment_requests` with status `requested`, atomically claims a row, re-checks the target and authorisation, creates `scan_runs`, and stores bounded raw tool output and summaries in each run's `summary` JSON. It updates the parent request to completed or failed.

The existing RLS policies remain unchanged. The service-role key is used only by this private worker process. The worker does not expose an HTTP endpoint.

## Important deployment limitation

Committing this directory does not install binaries on Supabase or start a worker host. A private container host and its secrets/firewall must be configured before active jobs can execute. Do not switch the dashboard to "running" until a worker heartbeat and a safe test assessment have been verified.

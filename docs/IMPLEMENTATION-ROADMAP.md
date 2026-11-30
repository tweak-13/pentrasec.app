# PentraSec implementation roadmap

## Milestone 0 — foundation
- [x] Select hybrid Supabase + isolated worker architecture.
- [x] Add core relational schema and workspace-level RLS.
- [x] Add authenticated assessment-request function with target and authorisation gates.
- [x] Document scanner trust boundary and non-production status.
- [ ] Create a dedicated PentraSec Supabase project (requires organisation and cost decision).
- [ ] Generate and commit the Deno lockfile, then type-check the Edge Function.
- [ ] Apply migration and run Supabase security advisors.

## Milestone 1 — account and workspace
- Supabase Auth sign-up, sign-in, recovery and session handling.
- Workspace creation and membership invitation/role management.
- Replace static demo workspace identity with real workspace context.
- Add audit event table and account-level security controls.

## Milestone 2 — target ownership and permission
- DNS TXT verification with expiring hashed challenge tokens.
- HTTP well-known-file verification.
- Written-permission upload and review workflow for third-party client assets.
- Exact host/IP/CIDR scope, exclusions, permitted ports, time window and expiry.
- Block requests until target and authorisation are both valid.

## Milestone 3 — scan control plane
- Deploy durable queue and worker API outside Supabase Edge Functions.
- Revalidate authorisation and resolved IP scope at dispatch and before each connection.
- Add cancellation, timeouts, retries, quotas and audit events.
- Use isolated ephemeral workers and enforce network egress controls.

## Milestone 4 — web discovery
- Pin subfinder/httpx/Katana versions.
- Conservative discovery profiles and allowlisted redirect handling.
- Normalize hosts, technologies, URLs and API routes into assets/endpoints.
- Deduplicate observations across scans.

## Milestone 5 — infrastructure discovery
- Approved Nmap profiles for authorised IP/CIDR scope.
- Service inventory and safe service fingerprinting.
- Explicit port and rate limits; no aggressive or destructive scripts by default.

## Milestone 6 — vulnerability intelligence
- Pin Nuclei binary and curated templates.
- Template allowlist, severity gates, request budgets and per-target rate limits.
- Finding fingerprinting, evidence redaction and human validation.
- Never mark scanner output validated solely because a tool reported it.

## Milestone 7 — remediation and reporting
- Finding ownership, status history and remediation notes.
- Retest workflow linked to original finding.
- Exportable reports with scope, timestamps, methodology, limitations and evidence.
- Realtime dashboard updates and retention policies.

## Release gate

No customer-facing live scan launch until target verification, explicit permission, scope enforcement, SSRF/DNS-rebinding protection, isolated workers, cancellation, audit logging, rate limits, retention and independent security testing are complete.

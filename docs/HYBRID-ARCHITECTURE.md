# PentraSec hybrid architecture

## Decision

PentraSec uses Supabase for application identity and data, with a separate scanner control plane and isolated Linux workers.

- Supabase: Auth, PostgreSQL, RLS, later Storage for evidence and Realtime for progress.
- Application API: Supabase Edge Functions for authenticated application operations.
- Scanner control plane: separate service and durable queue; revalidates scope immediately before dispatch.
- Workers: ephemeral isolated containers for discovery and vulnerability tooling.
- Dashboard: existing static HTML/CSS/JavaScript interface, progressively connected to authenticated data APIs.

The current data.js sample records remain demonstration-only. Do not describe sample findings as live results.

## Data flow

1. User signs in through Supabase Auth.
2. User creates a workspace and adds a target.
3. Target ownership is verified using DNS TXT or HTTP challenge (manual review as a controlled fallback).
4. User records explicit permission, exact scope, allowed profile and expiry.
5. User requests a web or infrastructure assessment.
6. API records the request. This foundation deliberately does not start a scan.
7. Future control-plane service revalidates target, authorization, scope and exclusions before queueing work.
8. Isolated workers run approved tools and send normalized results to a private ingestion API.
9. Dashboard reads workspace-scoped records under RLS.

## Scanner profiles

### Web
- Subfinder for in-scope subdomain discovery.
- httpx for HTTP service fingerprinting.
- Katana for URL, route and API discovery.
- Nuclei with curated, pinned templates and conservative rate limits.
- Human validation before findings are promoted to validated.

### Infrastructure
- DNS and service inventory.
- Nmap discovery against explicitly authorised IP/CIDR ranges only.
- Nuclei infrastructure checks using approved templates.
- No exploit modules, credential attacks, destructive checks or denial-of-service testing in the initial release.

## Mandatory worker controls

- Ephemeral non-root containers with CPU, memory and wall-clock limits.
- Enforce outbound network policy at the worker host/firewall, not only in application code.
- Resolve and validate every destination immediately before connection; block loopback, link-local, private, multicast, reserved and cloud metadata ranges by default.
- Re-check DNS resolutions during crawling to mitigate DNS rebinding.
- Restrict redirects to verified target scope; reject out-of-scope redirect destinations.
- Enforce explicit port, protocol, request-rate, concurrency and time budgets.
- Mount no Docker socket, host filesystem, cloud credentials or unrelated secrets into scan containers.
- Keep service-role/database secrets out of browser code and scanner command lines.
- Redact credentials and tokens from evidence; define retention before production.
- Maintain audit events for authorisation, scope changes, scan requests, cancellations and worker actions.
- Provide a kill switch and immediate cancellation path.

## Current implementation boundary

The initial migration creates workspace, membership, target, authorisation, assessment-request, scan-run, asset, endpoint and finding tables with RLS. The request-assessment Edge Function records a request only after authentication, verified target status and an unexpired authorisation record. After applying the migration, explicitly expose only the required public tables through the Supabase Data API settings if the project uses the default restricted exposure model; SQL GRANTs and RLS remain required and are not interchangeable.

It does not verify DNS/HTTP ownership yet, dispatch jobs, run tools, or ingest worker results. Those are later milestones and must not be represented as operational capabilities until deployed and tested.

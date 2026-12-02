# PentraSec security boundaries

PentraSec is intended for assessments of websites and infrastructure that the customer owns or is explicitly authorised to test.

## Non-negotiable rules

1. No assessment without a verified target and current authorisation record.
2. Authorisation must identify target, permitted testing profile, exclusions and expiry.
3. Scanner control plane independently re-checks scope. Browser validation and database RLS are not scanner security controls.
4. DNS answers, redirects, discovered links and host headers are untrusted input.
5. Workers block private, loopback, link-local, multicast, reserved and metadata destinations by default.
6. No credential stuffing, password spraying, destructive tests, exploit execution or denial-of-service testing in the initial product.
7. Scanner results are unverified observations until reviewed.
8. Service-role keys and worker credentials never ship to the browser or appear in logs.

## Current status

The repository now includes a scanner-worker container source and a GHCR build workflow. The worker is not yet deployed to a private host. Assessment requests still require the host, service-role secret, network egress firewall, target proof-of-control workflow, durable queue/heartbeat, cancellation and independent testing before production capability can be enabled.

Do not connect a scanner until the release gates in the implementation roadmap are met.

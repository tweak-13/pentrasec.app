/* ==========================================================
   PentraSec — demonstration data
   Everything here is fictional. Hosts use the reserved
   `.test` TLD and do not represent real systems or findings.
   ========================================================== */
window.PENTRASEC_DATA = {
  assets: [
    { host: "www.example.test",        type: "Web app",     tech: "React / Node",   exposure: "Public",    status: "Mapped" },
    { host: "app.example.test",        type: "Web app",     tech: "Next.js",        exposure: "Public",    status: "Flagged" },
    { host: "api.example.test",        type: "API",         tech: "REST / JSON",    exposure: "Public",    status: "Flagged" },
    { host: "auth.example.test",       type: "Identity",    tech: "OIDC",           exposure: "Public",    status: "Mapped" },
    { host: "staging-02.example.test", type: "Environment", tech: "Unidentified",   exposure: "Forgotten", status: "Flagged" },
    { host: "legacy.example.test",     type: "Web app",     tech: "PHP",            exposure: "Forgotten", status: "In review" },
    { host: "assets.example.test",     type: "Storage",     tech: "Object storage", exposure: "Public",    status: "Flagged" },
    { host: "status.example.test",     type: "Web app",     tech: "Static",         exposure: "Public",    status: "Mapped" },
    { host: "docs.example.test",       type: "Web app",     tech: "Static",         exposure: "Public",    status: "Mapped" },
    { host: "hooks.example.test",      type: "API",         tech: "REST / JSON",    exposure: "Public",    status: "In review" }
  ],

  endpoints: [
    { method: "GET",    path: "/v2/orders/{id}",        auth: "Bearer",  status: "Flagged" },
    { method: "POST",   path: "/v2/orders",             auth: "Bearer",  status: "Reviewed" },
    { method: "GET",    path: "/v2/users/{id}",         auth: "Bearer",  status: "Flagged" },
    { method: "PATCH",  path: "/v2/users/{id}/role",    auth: "Bearer",  status: "Flagged" },
    { method: "POST",   path: "/v2/auth/token",         auth: "None",    status: "Reviewed" },
    { method: "GET",    path: "/v1/export",             auth: "Session", status: "Untested" },
    { method: "DELETE", path: "/v2/invoices/{id}",      auth: "Bearer",  status: "Reviewed" },
    { method: "GET",    path: "/v2/admin/metrics",      auth: "None",    status: "Flagged" },
    { method: "POST",   path: "/v2/webhooks/test",      auth: "Bearer",  status: "In review" },
    { method: "GET",    path: "/v1/users",              auth: "Bearer",  status: "Untested" }
  ],

  findings: [
    {
      id: "F-101", title: "Missing role check on role-change endpoint", category: "Broken Access Control",
      severity: "Critical", validation: "Validated", remediation: "Open", asset: "api.example.test", where: "PATCH /v2/users/{id}/role",
      summary: "The endpoint accepts a role value from any authenticated user and applies it without checking the caller's own privileges.",
      impact: "A standard user could grant themselves administrative access to the tenant.",
      fix: ["Enforce the caller's privilege server-side before applying any role change.", "Reject role values the caller is not permitted to assign.", "Add an automated authorization test for every role transition."]
    },
    {
      id: "F-102", title: "Object-level authorization gap on order lookup", category: "Broken Access Control",
      severity: "High", validation: "Validated", remediation: "In progress", asset: "api.example.test", where: "GET /v2/orders/{id}",
      summary: "Order identifiers are sequential and the response is not scoped to the requesting account.",
      impact: "Order details belonging to other customers could be read by changing the identifier.",
      fix: ["Scope every lookup to the authenticated account in the query itself.", "Use non-guessable identifiers as defence in depth.", "Return a uniform not-found response for foreign objects."]
    },
    {
      id: "F-103", title: "Session remains valid after password reset", category: "Authentication & Session",
      severity: "High", validation: "In validation", remediation: "Open", asset: "app.example.test", where: "Account recovery flow",
      summary: "Existing sessions appear to survive a password change, which is being confirmed across clients.",
      impact: "An attacker holding a stolen session could retain access after the owner recovers the account.",
      fix: ["Invalidate all active sessions and refresh tokens on credential change.", "Bind sessions to a rotating server-side identifier.", "Notify the user when credentials are changed."]
    },
    {
      id: "F-104", title: "Pricing rules bypassed by stacking promotions", category: "Business Logic",
      severity: "Medium", validation: "Validated", remediation: "Retest", asset: "app.example.test", where: "Checkout flow",
      summary: "Promotion codes can be combined in an order the pricing engine does not anticipate.",
      impact: "Orders can be placed below the intended minimum price.",
      fix: ["Validate the final price server-side against a single rule set.", "Define explicit precedence and exclusivity between promotions.", "Add tests for combined-discount edge cases."]
    },
    {
      id: "F-105", title: "Internal metrics endpoint reachable without authentication", category: "Security Misconfiguration",
      severity: "Medium", validation: "Validated", remediation: "Open", asset: "api.example.test", where: "GET /v2/admin/metrics",
      summary: "An operational endpoint responds to unauthenticated requests from the public internet.",
      impact: "Internal service names and usage data are exposed, which aids further targeting.",
      fix: ["Restrict the route to the internal network or require authentication.", "Disable operational endpoints in public-facing deployments.", "Add a routing review to the release checklist."]
    },
    {
      id: "F-106", title: "Forgotten staging environment exposed to the internet", category: "Exposure",
      severity: "Medium", validation: "In validation", remediation: "Open", asset: "staging-02.example.test", where: "Hostname and open services",
      summary: "A non-production environment remains publicly reachable and is not covered by the current asset inventory.",
      impact: "Non-production systems often run older code and weaker controls.",
      fix: ["Decommission the environment or place it behind access controls.", "Add continuous discovery to the asset inventory process.", "Review what data the environment holds."]
    },
    {
      id: "F-107", title: "Verbose error responses reveal stack details", category: "Information Disclosure",
      severity: "Low", validation: "Validated", remediation: "Fixed", asset: "www.example.test", where: "Error handling",
      summary: "Unhandled errors returned framework internals to the client.",
      impact: "Version and path details reduce the effort needed to target known weaknesses.",
      fix: ["Return generic error messages to clients.", "Log full details server-side only."]
    },
    {
      id: "F-108", title: "Possible open redirect in login callback", category: "Authentication & Session",
      severity: "Medium", validation: "False positive", remediation: "Dismissed", asset: "auth.example.test", where: "Login callback",
      summary: "Automated tooling flagged the callback parameter. Manual testing showed the destination is checked against an allow-list.",
      impact: "None. The redirect cannot be pointed at an arbitrary destination.",
      fix: ["No action required. Keep the allow-list check covered by a regression test."]
    }
  ],

  topics: [
    { id: "R-01", title: "Broken Access Control", sum: "Where authorization breaks down between users, roles and tenants.",
      looks: ["Direct object references and missing function-level checks", "Horizontal and vertical privilege escalation paths", "Authorization decided by client-supplied identifiers", "Inconsistent enforcement across UI, API and background jobs"], service: "web-application-security" },
    { id: "R-02", title: "Authentication & Session Security", sum: "How identity is proven, carried and ended.",
      looks: ["Account recovery and reset flows", "Session fixation, invalidation and token lifetime", "Multi-factor enrolment and bypass paths", "Token storage and transport in modern single-page apps"], service: "web-application-security" },
    { id: "R-03", title: "API Attack Surfaces", sum: "Undocumented versions, over-exposed data and trust placed in the client.",
      looks: ["Shadow and deprecated endpoint versions", "Excessive data exposure in responses", "Mass assignment and unexpected parameters", "Rate limiting and resource consumption"], service: "api-security" },
    { id: "R-04", title: "Business Logic Vulnerabilities", sum: "Flaws in what the application allows, not in how it is built.",
      looks: ["Skipped or reordered workflow steps", "Race conditions in transactional flows", "Price, quantity and promotion abuse", "Assumptions about state that attackers can break"], service: "vulnerability-validation" },
    { id: "R-05", title: "Security Misconfigurations", sum: "Defaults and drift that quietly widen exposure.",
      looks: ["Permissive cross-origin policies", "Exposed administrative and debug interfaces", "Cloud storage and service permissions", "Missing or weak security headers"], service: "attack-surface-intelligence" },
    { id: "R-06", title: "Exposure & Information Disclosure", sum: "What the application reveals without being asked.",
      looks: ["Verbose errors and stack traces", "Leaked source maps, backups and repository metadata", "Secrets and keys shipped to the client", "Metadata in public documents and responses"], service: "attack-surface-intelligence" },
    { id: "R-07", title: "Modern Web Application Threats", sum: "Risks introduced by current architectures and integrations.",
      looks: ["Server-side request forgery", "Third-party script and dependency supply chain", "OAuth and OIDC flow weaknesses", "Injection in framework and template layers"], service: "security-research-tooling" }
  ]
};

import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "https://pentrasec.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "authentication_required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY") ?? (() => {\n    const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");\n    if (!keys) return undefined;\n    try { return JSON.parse(keys).default as string | undefined; } catch { return undefined; }\n  })();
  if (!url || !key) return json({ error: "server_configuration_missing" }, 500);

  try {
    const token = authorization.slice(7);
    const supabase = createClient(url, key, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "invalid_session" }, 401);

    const body = await req.json();
    const targetId = typeof body.target_id === "string" ? body.target_id : "";
    const authorizationId = typeof body.authorization_id === "string" ? body.authorization_id : "";
    const profile = body.profile;
    if (!targetId || !authorizationId || !["web", "infrastructure"].includes(profile)) {
      return json({ error: "invalid_request", message: "Provide target_id, authorization_id and a supported profile." }, 400);
    }

    const { data: target, error: targetError } = await supabase.from("targets")
      .select("id,workspace_id,verification_status").eq("id", targetId).maybeSingle();
    if (targetError || !target) return json({ error: "target_not_found_or_not_accessible" }, 404);
    if (target.verification_status !== "verified") {
      return json({ error: "target_not_verified", message: "Verify control of the target before requesting an assessment." }, 409);
    }

    const { data: scopeAuth, error: scopeError } = await supabase.from("target_authorizations")
      .select("id,target_id,workspace_id,expires_at,revoked_at,authorized_by")
      .eq("id", authorizationId).eq("target_id", targetId)
      .eq("workspace_id", target.workspace_id).eq("authorized_by", userData.user.id).maybeSingle();
    if (scopeError || !scopeAuth) return json({ error: "authorisation_record_not_found" }, 403);
    if (scopeAuth.revoked_at || new Date(scopeAuth.expires_at).getTime() <= Date.now()) {
      return json({ error: "authorisation_expired_or_revoked" }, 403);
    }

    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : null;
    const { data: request, error: insertError } = await supabase.from("assessment_requests").insert({
      workspace_id: target.workspace_id, target_id: target.id, authorization_id: scopeAuth.id,
      requested_by: userData.user.id, profile, notes, status: "requested",
    }).select("id,status,requested_at").single();
    if (insertError) return json({ error: "assessment_request_rejected" }, 403);

    // Request recording only. No scanner is invoked until a separately deployed
    // worker, durable queue and network-egress policy have been configured.
    return json({ assessment: request, execution: "not_started",
      message: "Assessment request recorded. Scanner workers are not connected yet." }, 202);
  } catch {
    return json({ error: "invalid_request_body" }, 400);
  }
});

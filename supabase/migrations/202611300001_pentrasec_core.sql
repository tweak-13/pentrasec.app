-- PentraSec hybrid foundation. Scanner workers are separate services.
create extension if not exists pgcrypto;

create table public.workspaces (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 2 and 100),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
create table public.workspace_members (
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null default 'viewer' check (role in ('owner','admin','analyst','viewer')),
 created_at timestamptz not null default now(),
 primary key (workspace_id,user_id)
);
create table public.targets (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 kind text not null check (kind in ('domain','ip','cidr')),
 value text not null check (char_length(value) between 1 and 253),
 verification_status text not null default 'pending' check (verification_status in ('pending','verified','rejected')),
 verification_method text check (verification_method in ('dns_txt','http_file','manual_review')),
 verification_token_hash text,
 verified_at timestamptz,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 unique (workspace_id,kind,value),
 check ((verification_status='verified' and verified_at is not null and verification_method is not null) or verification_status<>'verified')
);
create table public.target_authorizations (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 target_id uuid not null references public.targets(id) on delete cascade,
 authorized_by uuid not null references auth.users(id) on delete restrict,
 authorization_type text not null check (authorization_type in ('owner','written_permission','contract')),
 scope jsonb not null default '{}'::jsonb,
 terms_version text not null,
 confirmed_at timestamptz not null default now(),
 expires_at timestamptz not null,
 revoked_at timestamptz,
 created_at timestamptz not null default now(),
 check (expires_at>confirmed_at)
);
create table public.assessment_requests (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 target_id uuid not null references public.targets(id) on delete restrict,
 authorization_id uuid not null references public.target_authorizations(id) on delete restrict,
 requested_by uuid not null references auth.users(id) on delete restrict,
 profile text not null check (profile in ('web','infrastructure')),
 status text not null default 'requested' check (status in ('requested','cancelled','accepted','running','completed','failed')),
 notes text check (notes is null or char_length(notes)<=1000),
 requested_at timestamptz not null default now()
);
create table public.scan_runs (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 assessment_request_id uuid not null references public.assessment_requests(id) on delete cascade,
 engine text not null,
 engine_version text,
 status text not null default 'pending' check (status in ('pending','running','completed','failed','cancelled')),
 started_at timestamptz,
 finished_at timestamptz,
 summary jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table public.assets (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 target_id uuid not null references public.targets(id) on delete cascade,
 host text not null,
 asset_type text not null default 'host',
 technology jsonb not null default '[]'::jsonb,
 exposure text,
 first_seen timestamptz not null default now(),
 last_seen timestamptz not null default now(),
 unique (target_id,host)
);
create table public.endpoints (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 asset_id uuid not null references public.assets(id) on delete cascade,
 method text not null default 'GET',
 path text not null,
 auth_observation text,
 last_seen timestamptz not null default now(),
 unique (asset_id,method,path)
);
create table public.findings (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 target_id uuid not null references public.targets(id) on delete cascade,
 asset_id uuid references public.assets(id) on delete set null,
 endpoint_id uuid references public.endpoints(id) on delete set null,
 scan_run_id uuid references public.scan_runs(id) on delete set null,
 fingerprint text not null,
 title text not null,
 category text,
 severity text not null check (severity in ('critical','high','medium','low','informational')),
 validation_status text not null default 'unverified' check (validation_status in ('unverified','validated','false_positive','accepted_risk')),
 remediation_status text not null default 'open' check (remediation_status in ('open','in_progress','retest','fixed','dismissed')),
 evidence jsonb not null default '{}'::jsonb,
 remediation_guidance text,
 first_seen timestamptz not null default now(),
 last_seen timestamptz not null default now(),
 unique (target_id,fingerprint)
);

create index idx_workspace_members_user on public.workspace_members(user_id);
create index idx_targets_workspace on public.targets(workspace_id);
create index idx_authorizations_target on public.target_authorizations(target_id,expires_at);
create index idx_assessment_requests_workspace on public.assessment_requests(workspace_id,requested_at desc);
create index idx_scan_runs_request on public.scan_runs(assessment_request_id,created_at desc);
create index idx_assets_workspace on public.assets(workspace_id,target_id);
create index idx_endpoints_asset on public.endpoints(asset_id);
create index idx_findings_workspace on public.findings(workspace_id,severity,remediation_status);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.targets enable row level security;
alter table public.target_authorizations enable row level security;
alter table public.assessment_requests enable row level security;
alter table public.scan_runs enable row level security;
alter table public.assets enable row level security;
alter table public.endpoints enable row level security;
alter table public.findings enable row level security;

-- A user sees only their own membership rows; policies below use that membership.
create policy "read own memberships" on public.workspace_members for select to authenticated
using (user_id=(select auth.uid()));
create policy "create own workspace" on public.workspaces for insert to authenticated
with check (created_by=(select auth.uid()));
create policy "read member workspaces" on public.workspaces for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=(select auth.uid())));
create policy "creator adds self as owner" on public.workspace_members for insert to authenticated
with check (user_id=(select auth.uid()) and role='owner' and exists(
 select 1 from public.workspaces w where w.id=workspace_id and w.created_by=(select auth.uid())
));
create policy "analysts add targets" on public.targets for insert to authenticated
with check (created_by=(select auth.uid()) and exists(
 select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','analyst')
));
create policy "members read targets" on public.targets for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));
create policy "admins update targets" on public.targets for update to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
with check (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
create policy "analysts record authorisation" on public.target_authorizations for insert to authenticated
with check (authorized_by=(select auth.uid()) and exists(
 select 1 from public.targets t join public.workspace_members m on m.workspace_id=t.workspace_id
 where t.id=target_id and t.workspace_id=workspace_id and t.verification_status='verified'
 and m.user_id=(select auth.uid()) and m.role in ('owner','admin','analyst')
));
create policy "members read authorisations" on public.target_authorizations for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));
create policy "members read assessment requests" on public.assessment_requests for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));
create policy "authorised analysts request assessments" on public.assessment_requests for insert to authenticated
with check (
 requested_by=(select auth.uid()) and status='requested'
 and exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','analyst'))
 and exists(select 1 from public.targets t where t.id=target_id and t.workspace_id=workspace_id and t.verification_status='verified')
 and exists(select 1 from public.target_authorizations a where a.id=authorization_id and a.target_id=target_id and a.workspace_id=workspace_id and a.authorized_by=(select auth.uid()) and a.revoked_at is null and a.expires_at>now())
);
-- Browser users can read results but cannot write scanner-owned records.
create policy "members read scan runs" on public.scan_runs for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));
create policy "members read assets" on public.assets for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));
create policy "members read endpoints" on public.endpoints for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));
create policy "members read findings" on public.findings for select to authenticated
using (exists(select 1 from public.workspace_members m where m.workspace_id=workspace_id and m.user_id=(select auth.uid())));

revoke all on public.workspaces,public.workspace_members,public.targets,public.target_authorizations,public.assessment_requests,public.scan_runs,public.assets,public.endpoints,public.findings from anon;
grant select,insert on public.workspaces to authenticated;
grant select,insert on public.workspace_members to authenticated;
grant select,insert,update on public.targets to authenticated;
grant select,insert on public.target_authorizations to authenticated;
grant select,insert on public.assessment_requests to authenticated;
grant select on public.scan_runs,public.assets,public.endpoints,public.findings to authenticated;

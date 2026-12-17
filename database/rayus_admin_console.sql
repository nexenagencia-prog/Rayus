-- Administrative console: only server-side service role may access these objects.
create table if not exists public.rayus_admin_staff (user_id uuid primary key references auth.users(id) on delete cascade,enabled boolean not null default true,granted_by uuid not null,updated_at timestamptz not null default now());
create table if not exists public.rayus_admin_assignments (staff_id uuid not null references public.rayus_admin_staff(user_id) on delete cascade,client_id uuid not null references auth.users(id) on delete cascade,can_note boolean not null default false,granted_by uuid not null,updated_at timestamptz not null default now(),primary key(staff_id,client_id),check(staff_id<>client_id));
create table if not exists public.rayus_admin_audit (id uuid primary key default gen_random_uuid(),actor uuid not null,target uuid,action text not null,detail jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
create index if not exists rayus_admin_audit_recent on public.rayus_admin_audit(created_at desc);
create index if not exists rayus_admin_audit_target on public.rayus_admin_audit(target,created_at desc);
alter table public.rayus_admin_staff enable row level security;
alter table public.rayus_admin_assignments enable row level security;
alter table public.rayus_admin_audit enable row level security;
revoke all on public.rayus_admin_staff,public.rayus_admin_assignments,public.rayus_admin_audit from public,anon,authenticated,service_role;
grant select,insert,update on public.rayus_admin_staff to service_role;
grant select,insert,update,delete on public.rayus_admin_assignments to service_role;
grant select,insert on public.rayus_admin_audit to service_role;
create or replace function public.rayus_admin_metrics(p_client uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$
select case when p_client is null then
 jsonb_build_object('active',(select count(distinct user_id) from public.rayus_billing_orders where state='approved' and active_until>now()),'approvedCents',(select coalesce(sum(amount_cents),0) from public.rayus_billing_orders where state='approved'),'pending',(select count(*) from public.rayus_billing_orders where state in ('creating','pending')),'jobs',(select count(*) from public.rayus_prospect_jobs where created_at>now()-interval '30 days'))
else jsonb_build_object('jobs',(select count(*) from public.rayus_prospect_jobs where user_id=p_client),'failed',(select count(*) from public.rayus_prospect_jobs where user_id=p_client and status='failed'),'lastJob',(select max(updated_at) from public.rayus_prospect_jobs where user_id=p_client),'workspace',(select updated_at from public.rayus_workspaces where user_id=p_client),'name',(select display_name from public.rayus_account_profiles where user_id=p_client)) end;$$;
revoke all on function public.rayus_admin_metrics(uuid) from public,anon,authenticated,service_role;
grant execute on function public.rayus_admin_metrics(uuid) to service_role;
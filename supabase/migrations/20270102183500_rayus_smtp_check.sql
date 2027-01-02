-- Only the database operator may issue a check. No customer data or order is needed.
create table if not exists rayus_mail.smtp_checks (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 taken_at timestamptz,
 result text
);
alter table rayus_mail.smtp_checks enable row level security;
create or replace function public.rayus_order_mail_check(p_lease uuid,p_result text)
returns boolean language sql security definer set search_path='' as $$
 update rayus_mail.smtp_checks set taken_at=coalesce(taken_at,now()),result=p_result
 where id=p_lease and created_at>now()-interval '2 minutes' and result is null
 and ((p_result is null and taken_at is null) or
      (taken_at is not null and p_result in ('sent','auth','failed','unconfigured','invalid','connection','rejected')))
 returning true
$$;
revoke all on function public.rayus_order_mail_check(uuid,text) from public,anon,authenticated;
grant execute on function public.rayus_order_mail_check(uuid,text) to service_role;

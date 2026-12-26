update public.rayus_closer_invites set expires='infinity' where consumed_at is null and expires>now();
create table public.rayus_sale_reports(
 id uuid primary key default gen_random_uuid(),
 seller uuid not null references public.rayus_closers,
 deal_id uuid references public.rayus_deals,
 client text not null, email text not null, plan text not null check(plan in ('start','monthly','business','pro','r0')),
 sold_on date not null, reference text not null default '',
 created_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','approved','returned')),
 order_id uuid unique references public.rayus_billing_orders, reason text,
 reviewed_at timestamptz
);
create unique index rayus_reports_pending on public.rayus_sale_reports(seller,email,plan,sold_on) where status='pending';
alter table public.rayus_sale_reports enable row level security;
revoke all on public.rayus_sale_reports from public,anon,authenticated;
grant select,insert,update on public.rayus_sale_reports to service_role;
create function public.rayus_confirm_report(report uuid, purchase uuid) returns boolean
language plpgsql set search_path='' as $$
declare r public.rayus_sale_reports; o public.rayus_billing_orders; target uuid;
begin
 select * into r from public.rayus_sale_reports where id=report and status='pending' for update;
 if not found then return false; end if;
 select * into o from public.rayus_billing_orders bo where id=purchase and state='approved' and approved_at is not null
 and payment_id is not null and (case when plan='start' and kind<>'annual' then 'monthly' else plan end)=r.plan
 and (r.reference='' or r.reference in (payment_id::text,id::text))
 and (lower(guest_email)=r.email or (guest_email is null and r.reference in (payment_id::text,id::text)
 and exists(select 1 from auth.users u where u.id=bo.user_id and lower(u.email)=r.email))) for update;
 if not found or exists(select 1 from public.rayus_sale_reports where order_id=purchase) then return false; end if;
 target:=coalesce(o.deal_id,r.deal_id);
 if target is not null and not exists(select 1 from public.rayus_deals where id=target and seller=r.seller and plan=r.plan) then return false; end if;
 if o.deal_id is not null and r.deal_id is not null and o.deal_id<>r.deal_id then return false; end if;
 if target is null then
  insert into public.rayus_deals(seller,client,contact,stage,plan) values(r.seller,r.client,r.email,'Proposta',r.plan) returning id into target;
 end if;
 if o.deal_id is null then
  update public.rayus_billing_orders set deal_id=target where id=purchase;
 end if;
 update public.rayus_sale_reports set status='approved',reviewed_at=now(),order_id=purchase,deal_id=target where id=report;
 return true;
end $$;
revoke all on function public.rayus_confirm_report(uuid,uuid) from public,anon,authenticated;
grant execute on function public.rayus_confirm_report(uuid,uuid) to service_role;

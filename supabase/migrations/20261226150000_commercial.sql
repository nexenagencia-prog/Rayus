create table public.rayus_closers (
 id uuid primary key references auth.users(id), name text not null, email text not null,
 enabled boolean not null default true
);
create table public.rayus_deals (
 id uuid primary key default gen_random_uuid(), seller uuid not null references public.rayus_closers,
 client text not null, contact text not null default '', notes text not null default '', followup date,
 stage text not null check(stage in ('Contato','Negociação','Proposta','Perdido')),
 plan text not null check(plan in ('start','pro','business','r0','monthly')),
 created_at timestamptz not null default now()
);
create index rayus_deals_seller on public.rayus_deals(seller);
alter table public.rayus_closers enable row level security;
alter table public.rayus_deals enable row level security;
revoke all on public.rayus_closers,public.rayus_deals from public,anon,authenticated;
grant select,insert,update on public.rayus_closers,public.rayus_deals to service_role;
create function public.rayus_closer_lookup(mail text) returns table(id uuid) language sql security definer stable set search_path='' as $$
 select u.id from auth.users u where lower(u.email)=lower(mail) and email_confirmed_at is not null and deleted_at is null
$$;
revoke all on function public.rayus_closer_lookup(text) from public,anon,authenticated;
grant execute on function public.rayus_closer_lookup(text) to service_role;
alter table public.rayus_billing_orders add column deal_id uuid references public.rayus_deals,
 add column commission_cents integer check(commission_cents = 30000),
 add column commission_paid timestamptz, add column reversed_at timestamptz;
create index rayus_orders_deal on public.rayus_billing_orders(deal_id) where deal_id is not null;
create function public.rayus_deal_guard() returns trigger language plpgsql set search_path='' as $$
declare k text;
begin
 if tg_op='UPDATE' and old.deal_id is not null then
   if new.deal_id is distinct from old.deal_id or new.commission_cents is distinct from old.commission_cents then raise exception 'locked'; end if;
 elsif new.deal_id is not null then
   k:=case when new.plan='start' and new.kind<>'annual' then 'monthly' else new.plan end;
   select 30000 into new.commission_cents from public.rayus_deals d join public.rayus_closers c on c.id=d.seller
    where d.id=new.deal_id and d.plan=k and c.enabled;
   if new.commission_cents is null then raise exception 'invalid deal'; end if;
 end if;
 if new.commission_paid is not null and (tg_op='INSERT' or old.commission_paid is null) then
   if new.deal_id is null or new.approved_at is null or new.approved_at + interval '168 hours' >= now()
    or not (new.state='approved' or (new.state='refunded' and coalesce(new.reversed_at > new.approved_at + interval '168 hours',false)))
    then raise exception 'not payable'; end if;
 end if;
 return new;
end $$;
create trigger rayus_check_deal before insert or update of deal_id,commission_cents,commission_paid on public.rayus_billing_orders
 for each row execute function public.rayus_deal_guard();

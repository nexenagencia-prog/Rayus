-- Queue only new Mercado Pago transitions. No historical mail.
create schema if not exists rayus_mail;
revoke all on schema rayus_mail from public, anon, authenticated;
create table if not exists rayus_mail.outbox (
 order_id uuid references public.rayus_billing_orders(id) on delete cascade,
 status text not null,
 created_at timestamptz not null default now(),
 due timestamptz not null default now(),
 lease uuid unique, claimed boolean not null default false,
 attempts int not null default 0, result text, sent_at timestamptz,
 claim_hash text unique, expires timestamptz,
 primary key(order_id,status)
);
alter table rayus_mail.outbox enable row level security;
create index if not exists rayus_mail_due on rayus_mail.outbox(due) where sent_at is null;
create or replace function rayus_mail.enqueue() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.guest_email is not null and new.payment_id is not null and new.plan <> 'z01'
 and new.state in ('approved','pending','rejected','cancelled','refunded')
 and (new.state is distinct from old.state or old.payment_id is null) then
   insert into rayus_mail.outbox(order_id,status,due)
   values(new.id,new.state,now()+case when new.state='pending' then interval '2 minutes' else interval '0' end)
   on conflict do nothing;
 end if;
 return new;
exception when others then
 raise warning 'rayus mail enqueue failed %',sqlstate;
 return new;
end $$;
create or replace trigger rayus_order_mail after update of payment_id,state on public.rayus_billing_orders
for each row execute function rayus_mail.enqueue();

create or replace function rayus_mail.dispatch() returns void language plpgsql security definer set search_path='' as $$
declare j record;
begin
 for j in
  with batch as (
   select q.order_id,q.status from rayus_mail.outbox q join public.rayus_billing_orders o on o.id=q.order_id
   where q.sent_at is null and q.due<=now() and q.status=o.state and q.created_at>now()-interval '24 hours'
   and (q.status<>'approved' or o.active_until>now()) and q.attempts<12
   order by q.due limit 5 for update of q skip locked
  ) update rayus_mail.outbox q set lease=gen_random_uuid(),claimed=false,due=now()+interval '3 minutes',attempts=attempts+1
    from batch b where q.order_id=b.order_id and q.status=b.status returning q.lease
 loop
  perform net.http_post(url:='https://rayus.space/api/billing?action=order-mail',
    body:=jsonb_build_object('lease',j.lease),timeout_milliseconds:=45000);
 end loop;
end $$;

create or replace function public.rayus_order_mail_take(p_lease uuid,p_hash text) returns jsonb
language sql security definer set search_path='' as $$
 update rayus_mail.outbox q set claimed=true,
 claim_hash=case when q.status='approved' and o.user_id is null then p_hash end,
 expires=least(now()+interval '48 hours',o.active_until)
 from public.rayus_billing_orders o
 where q.lease=p_lease and not q.claimed and q.due>now() and q.sent_at is null
 and o.id=q.order_id and o.state=q.status and o.payment_id is not null
 and (o.state<>'approved' or (o.active_until>now() and o.approved_at is not null))
 returning jsonb_build_object('id',o.id,'email',o.guest_email,'name',o.guest_full_name,
 'state',o.state,'plan',o.plan,'amount',o.amount_cents,'activate',q.claim_hash is not null)
$$;
create or replace function public.rayus_order_mail_finish(p_lease uuid,p_result text) returns void
language sql security definer set search_path='' as $$
 update rayus_mail.outbox set result=p_result,
 sent_at=case when p_result='sent' then now() end,
 due=now()+case when p_result='unconfigured' then interval '30 minutes' else make_interval(mins=>least(120,2^least(attempts,7)::int)::int) end,
 attempts=case when p_result='unconfigured' then greatest(attempts-1,0) else attempts end
 where lease=p_lease and sent_at is null and claimed and p_result in ('sent','unconfigured','failed','auth','invalid')
$$;
create or replace function public.rayus_order_mail_redeem(p_hash text,p_cookie_hash text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare oid uuid; outdata jsonb;
begin
 select order_id into oid from rayus_mail.outbox where claim_hash=p_hash and status='approved' and expires>now();
 if oid is null then return null; end if;
 perform 1 from public.rayus_billing_orders where id=oid for update;
 update rayus_mail.outbox set claim_hash=null where order_id=oid and claim_hash=p_hash and expires>now();
 if not found then return null; end if;
 update public.rayus_billing_orders set guest_claim_hash=p_cookie_hash
 where id=oid and user_id is null and active_until>now() and state='approved' and payment_id is not null
 returning jsonb_build_object('plan',plan,'kind',kind) into outdata;
 return outdata;
end $$;
revoke all on function public.rayus_order_mail_take(uuid,text),public.rayus_order_mail_finish(uuid,text),public.rayus_order_mail_redeem(text,text) from public,anon,authenticated;
grant execute on function public.rayus_order_mail_take(uuid,text),public.rayus_order_mail_finish(uuid,text),public.rayus_order_mail_redeem(text,text) to service_role;
revoke all on all functions in schema rayus_mail from public,anon,authenticated;
select cron.schedule('rayus-order-mail','* * * * *','select rayus_mail.dispatch()');

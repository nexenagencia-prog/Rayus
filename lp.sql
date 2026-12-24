-- Aplicar somente após revisão. Nenhum acesso direto pelo navegador.
begin;
create schema if not exists rayus_funnel;
revoke all on schema rayus_funnel from public,anon,authenticated;
create table rayus_funnel.limits (key text primary key, period timestamptz, hits int);
create table rayus_funnel.waitlist (email text primary key, created timestamptz default now());
create table rayus_funnel.events (id text primary key, event text not null, data jsonb, created timestamptz default now());
create function public.rayus_lp(bucket text, operation text, payload jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare n int; t timestamptz:=date_trunc('minute',now());
begin
 if operation not in ('event','wait','preview') then return false; end if;
 insert into rayus_funnel.limits as l values(bucket||operation,t,1)
 on conflict(key) do update set hits=case when l.period=t then l.hits+1 else 1 end,period=t returning hits into n;
 if n>(case operation when 'event' then 120 when 'wait' then 4 else 8 end) then return false; end if;
 if random()<0.01 then delete from rayus_funnel.limits where period<t-interval '1 hour'; end if;
 if operation='wait' then
  insert into rayus_funnel.waitlist(email) values(payload->>'email') on conflict do nothing;
  if found and jsonb_typeof(payload->'data')='object' then
   insert into rayus_funnel.events values(gen_random_uuid()::text,'waitlist_r2_submit',payload->'data');
  end if;
 elsif operation='event' then
  insert into rayus_funnel.events values(payload->>'id',payload->>'name',payload->'data') on conflict do nothing;
 end if;
 return true;
end $$;
revoke all on function public.rayus_lp(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.rayus_lp(text,text,jsonb) to service_role;
alter table public.rayus_billing_orders add column lp_source jsonb;
create function rayus_funnel.conversion() returns trigger language plpgsql security definer set search_path='' as $$
declare context_data jsonb;
begin
 if new.lp_source is null or new.state is distinct from 'approved' or new.payment_id is null then return new; end if;
 context_data:=new.lp_source||jsonb_build_object('plano',case new.plan when 'start' then 'R1' else 'Empresarial' end,'valor',new.amount_cents/100.0,'moeda','BRL');
 insert into rayus_funnel.events values('pay-'||new.id,'purchase',context_data) on conflict do nothing;
 if new.user_id is not null and exists(select from auth.users where id=new.user_id and email_confirmed_at is not null and created_at>=new.created_at) then
  insert into rayus_funnel.events values('signup-'||new.id,'signup_complete',context_data) on conflict do nothing;
 end if;
 return new;
exception when others then raise warning 'Erro de analytics da LP: %',sqlstate; return new;
end $$;
create trigger rayus_lp_conversion after insert or update of state,user_id,payment_id on public.rayus_billing_orders for each row execute function rayus_funnel.conversion();
commit;

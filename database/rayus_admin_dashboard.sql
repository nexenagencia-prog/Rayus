create or replace function public.rayus_admin_dashboard(p_kind text default 'summary',p_page integer default 1)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare out_data jsonb; off_n integer:= (greatest(1,least(10000,coalesce(p_page,1)))-1)*25;
begin
 if p_kind='summary' then
 return jsonb_build_object('active',(select count(distinct user_id) from public.rayus_billing_orders where state='approved' and active_until>now()),'approvedCents',(select coalesce(sum(amount_cents),0) from public.rayus_billing_orders where state='approved'),'pending',(select count(*) from public.rayus_billing_orders where state='pending' and payment_id is not null),'checkouts',(select count(*) from public.rayus_billing_orders where state in ('creating','pending') and payment_id is null),'jobs',(select count(*) from public.rayus_prospect_jobs where created_at>now()-interval '30 days'));
 elsif p_kind='jobs' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into out_data from (select id,user_id,niche,city,radius,status,created_at from public.rayus_prospect_jobs where created_at>now()-interval '30 days' order by created_at desc,id limit 26 offset off_n) x;
 elsif p_kind='active' then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into out_data from (select distinct on (user_id) id,user_id,guest_email,plan,kind,state,amount_cents,created_at,approved_at,active_until from public.rayus_billing_orders where state='approved' and active_until>now() and user_id is not null order by user_id,active_until desc,id limit 26 offset off_n) x;
 elsif p_kind in ('approved','pending','checkouts') then
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) into out_data from (select id,user_id,guest_email,plan,kind,state,amount_cents,created_at,approved_at,active_until,payment_id is not null as has_payment,preference_id is not null as has_preference from public.rayus_billing_orders where (p_kind='approved' and state='approved') or (p_kind='pending' and state='pending' and payment_id is not null) or (p_kind='checkouts' and state in ('creating','pending') and payment_id is null) order by created_at desc,id limit 26 offset off_n) x;
 else raise exception 'Invalid dashboard category'; end if;
 return out_data;
end;$$;
revoke all on function public.rayus_admin_dashboard(text,integer) from public,anon,authenticated,service_role;
grant execute on function public.rayus_admin_dashboard(text,integer) to service_role;
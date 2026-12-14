-- R0 one-time Pix access, exactly 30 days; R2 annual base R$ 4,788.
begin;
alter table public.rayus_billing_orders drop constraint rayus_billing_orders_plan_check, add constraint rayus_billing_orders_plan_check check (plan in ('start','pro','business','z01','r0'));
alter table public.rayus_billing_orders drop constraint rayus_billing_orders_values_v3, add constraint rayus_billing_orders_values_v4 check (
 (plan='start' and ((kind='intro' and amount_cents in (3990,3999,7990,14900)) or (kind='annual' and amount_cents in (47880,47988,95880,118800,128640))))
 or (plan='pro' and ((kind in ('intro','monthly') and amount_cents in (14900,39900)) or (kind='annual' and amount_cents in (178800,478800))))
 or (plan='business' and ((kind in ('intro','monthly') and amount_cents=29900) or (kind='annual' and amount_cents=358800)))
 or (plan='z01' and kind='intro' and amount_cents=1 and terms_version='monthly-2026-12-v1')
 or (plan='r0' and kind='monthly' and amount_cents=25000 and terms_version='monthly-2026-12-v1')
);
alter table public.rayus_billing_orders drop constraint rayus_guest_order_valid_v3, add constraint rayus_guest_order_valid_v4 check (
 user_id is not null or ((kind='intro' or (kind='annual' and plan in ('start','pro') and terms_version='card-monthly-2026-12-v1') or (plan='r0' and kind='monthly' and terms_version='monthly-2026-12-v1')) and guest_email is not null and guest_claim_hash ~ '^[a-f0-9]{64}$')
);
commit;

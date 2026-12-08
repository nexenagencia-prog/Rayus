-- Staged migration; apply only after reviewing and testing the checkout.
begin;
alter table public.rayus_billing_orders add column if not exists plan text not null default 'start';
alter table public.rayus_billing_orders add constraint rayus_billing_orders_plan_check check (plan in ('start','pro','business'));
alter table public.rayus_billing_orders drop constraint rayus_billing_orders_check;
alter table public.rayus_billing_orders add constraint rayus_billing_orders_check check (
 (plan='start' and ((kind='intro' and amount_cents in (3990,3999,7990)) or (kind='annual' and amount_cents in (47880,47988,95880))))
 or (plan='pro' and ((kind='intro' and amount_cents=14900) or (kind='annual' and amount_cents=178800)))
 or (plan='business' and ((kind='intro' and amount_cents=29900) or (kind='annual' and amount_cents=358800)))
);
commit;

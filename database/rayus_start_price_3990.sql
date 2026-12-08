-- Preserve existing orders; new orders use the new price.
alter table public.rayus_billing_orders drop constraint rayus_billing_orders_check, add constraint rayus_billing_orders_check check ((kind='intro' and amount_cents in (3990,3999)) or (kind='annual' and amount_cents in (47880,47988)));

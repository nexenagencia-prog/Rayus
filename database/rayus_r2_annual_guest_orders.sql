-- Applied to the hosted database before enabling R2; amount validation remains unchanged.
alter table public.rayus_billing_orders add constraint rayus_guest_order_valid_v3 check (user_id is not null or ((kind='intro' or (kind='annual' and plan in ('start','pro') and terms_version='card-monthly-2026-12-v1')) and guest_email is not null and guest_claim_hash ~ '^[a-f0-9]{64}$'));
alter table public.rayus_billing_orders drop constraint rayus_guest_order_valid_v2;

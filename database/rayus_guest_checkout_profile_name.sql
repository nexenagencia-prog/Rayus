-- Applied in Supabase: store the checkout name for the verified purchaser only.
alter table public.rayus_billing_orders add column if not exists guest_full_name text check (guest_full_name is null or char_length(guest_full_name) <= 120);

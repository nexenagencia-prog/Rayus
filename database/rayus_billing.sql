-- Billing ledger: only the server's privileged role may write or read this table.
create table if not exists public.rayus_billing_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 kind text not null check (kind in ('intro','annual')),
 amount_cents integer not null,
 state text not null default 'creating' check(state in ('creating','pending','approved','cancelled','refunded','rejected','expired')),
 payment_id text unique,
 preference_id text unique,
 checkout_url text,
 created_at timestamptz not null default now(),
 approved_at timestamptz,
 active_until timestamptz,
 accepted_at timestamptz not null default now(),
 terms_version text not null default 'start-2026-12-v1',
 check ((kind='intro' and amount_cents in (3990,3999)) or (kind='annual' and amount_cents in (47880,47988)))
);
alter table public.rayus_billing_orders enable row level security;
revoke all on public.rayus_billing_orders from public, anon, authenticated;
grant select,insert,update on public.rayus_billing_orders to service_role;
create index if not exists rayus_billing_user_idx on public.rayus_billing_orders(user_id,kind,created_at desc);
create unique index if not exists rayus_billing_pending_unique on public.rayus_billing_orders(user_id,kind) where state in ('creating','pending');
create unique index if not exists rayus_billing_intro_paid_unique on public.rayus_billing_orders(user_id) where kind='intro' and approved_at is not null;

create table if not exists public.rayus_account_share_data (
 user_id uuid primary key references auth.users(id) on delete cascade,
 items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 200 and octet_length(items::text) <= 262144),
 updated_at timestamptz not null default now()
);
alter table public.rayus_account_share_data enable row level security;
revoke all on public.rayus_account_share_data from public, anon;
grant select, insert, update on public.rayus_account_share_data to authenticated;
create policy "share_data_select_own" on public.rayus_account_share_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "share_data_insert_own" on public.rayus_account_share_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "share_data_update_own" on public.rayus_account_share_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

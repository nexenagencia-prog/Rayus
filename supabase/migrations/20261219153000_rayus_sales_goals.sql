create table if not exists public.rayus_sales_goals (
 user_id uuid references auth.users(id) on delete cascade,
 period date not null,
 revision integer not null check (revision > 0),
 settings jsonb not null check (jsonb_typeof(settings)='object' and octet_length(settings::text)<512),
 sales jsonb not null check (jsonb_typeof(sales)='array' and octet_length(sales::text)<2000000),
 primary key(user_id,period)
);
alter table public.rayus_sales_goals enable row level security;
revoke all on public.rayus_sales_goals from public, anon, authenticated;
grant select,insert,update on public.rayus_sales_goals to authenticated;
do $$ begin
 create policy own_sales_goals on public.rayus_sales_goals for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
exception when duplicate_object then null;
end $$;
notify pgrst, 'reload schema';
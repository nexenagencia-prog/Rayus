create table if not exists public.rayus_workspace_avatars (
 user_id uuid references auth.users(id) on delete cascade,
 handle text not null check(handle ~ '^[a-z0-9_][a-z0-9._]{0,29}$'),
 image text not null check(length(image)<=24000 and (image='' or image like 'data:image/jpeg;base64,%')),
 revision integer not null check(revision>0),
 primary key(user_id,handle)
);
alter table public.rayus_workspace_avatars enable row level security;
revoke all on public.rayus_workspace_avatars from public,anon,authenticated;
grant select,insert,update on public.rayus_workspace_avatars to authenticated;
do $$ begin
 create policy own_workspace_avatars on public.rayus_workspace_avatars for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
exception when duplicate_object then null;
end $$;
notify pgrst, 'reload schema';
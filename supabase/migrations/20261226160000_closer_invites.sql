create table public.rayus_closer_invites(
 id uuid primary key default gen_random_uuid(), email text not null unique,
 name text not null, digest text unique not null, expires timestamptz not null,
 issuer uuid not null, consumed_at timestamptz
);
alter table public.rayus_closer_invites enable row level security;
revoke all on public.rayus_closer_invites from public,anon,authenticated;
grant select,insert,update on public.rayus_closer_invites to service_role;

create function public.rayus_accept_closer(p_user uuid,p_digest text) returns boolean
language plpgsql security definer set search_path='' as $$
declare invitation public.rayus_closer_invites;
begin
 update public.rayus_closer_invites i set consumed_at=now()
 where i.digest=p_digest and i.consumed_at is null and i.expires>now() and i.issuer<>p_user
 and exists(select 1 from auth.users u where u.id=p_user and lower(u.email)=i.email and u.deleted_at is null)
 and not exists(select 1 from public.rayus_admin_staff where user_id=p_user and enabled)
 and not exists(select 1 from public.rayus_closers where id=p_user)
 returning * into invitation;
 if not found then return false; end if;
 insert into public.rayus_closers(id,name,email,rates) values(p_user,invitation.name,invitation.email,'{}');
 return true;
end $$;
revoke all on function public.rayus_accept_closer(uuid,text) from public,anon,authenticated;
grant execute on function public.rayus_accept_closer(uuid,text) to service_role;

create or replace function public.rayus_bind_paid_signup() returns trigger
language plpgsql security definer set search_path='' as $$
declare bound uuid;
begin
 if new.raw_app_meta_data->>'rayus_complimentary_plan' in ('start','pro','business') then
  return new;
 end if;
 if new.raw_user_meta_data ? 'rayus_closer_claim' then
  if not public.rayus_accept_closer(new.id,encode(extensions.digest(new.raw_user_meta_data->>'rayus_closer_claim','sha256'),'hex')) then
   raise exception 'Convite inválido';
  end if;
  update auth.users set raw_user_meta_data=raw_user_meta_data-'rayus_closer_claim' where id=new.id;
  return new;
 end if;
 update public.rayus_billing_orders set user_id=new.id, guest_claim_hash=null
 where user_id is null and guest_email=lower(new.email) and guest_claim_hash=new.raw_user_meta_data->>'rayus_checkout_claim'
 and state='approved' and active_until>now() and payment_id is not null returning id into bound;
 if bound is null then raise exception 'RAYUS: payment approval required'; end if;
 update auth.users set raw_user_meta_data=raw_user_meta_data-'rayus_checkout_claim' where id=new.id;
 return new;
end $$;

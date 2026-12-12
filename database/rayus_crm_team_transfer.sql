-- Private, opt-in CRM team links and atomic lead transfers.
create table if not exists public.rayus_crm_team_links (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 member_id uuid references auth.users(id) on delete cascade,
 invite_code uuid not null unique default gen_random_uuid(),
 status text not null default 'pending' check(status in ('pending','active','revoked')),
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 expires_at timestamptz not null default now()+interval '24 hours',
 check (owner_id is distinct from member_id),
 check (status<>'active' or member_id is not null)
);
alter table public.rayus_crm_team_links enable row level security;
revoke all on public.rayus_crm_team_links from public,anon,authenticated;
grant select,insert,update on public.rayus_crm_team_links to service_role;
create index if not exists rayus_crm_team_owner_idx on public.rayus_crm_team_links(owner_id,status);
create index if not exists rayus_crm_team_member_idx on public.rayus_crm_team_links(member_id,status);

create or replace function public.rayus_crm_team_action(p_actor uuid,p_action text,p_link uuid default null,p_code uuid default null,p_lead text default null,p_revision bigint default null)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
 t public.rayus_crm_team_links%rowtype;
 src public.rayus_workspaces%rowtype;
 dst public.rayus_workspaces%rowtype;
 partner uuid;
 sender_name text;
 partner_name text;
 item jsonb;
 next_item jsonb;
 next_src jsonb;
 next_dst jsonb;
 next_campaigns jsonb;
 history jsonb;
 archive jsonb;
 now_at timestamptz := now();
 out_links jsonb;
 previous_stage text;
 previous_loss text;
begin
 if p_actor is null then return jsonb_build_object('ok',false,'error','Entre na sua conta.'); end if;
 if p_action='list' then
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',l.id,'status',l.status,
    'name',case when l.status='pending' then 'Convite pendente' else coalesce(nullif(btrim(a.display_name),''),'Membro da equipe') end,
    'code',case when l.status='pending' and l.owner_id=p_actor then l.invite_code else null end
  ) order by l.created_at desc),'[]'::jsonb) into out_links
  from public.rayus_crm_team_links l
  left join public.rayus_account_profiles a on a.user_id=case when l.owner_id=p_actor then l.member_id else l.owner_id end
  where (l.owner_id=p_actor or l.member_id=p_actor) and (l.status='active' or (l.status='pending' and l.owner_id=p_actor and l.expires_at>now_at));
  return jsonb_build_object('ok',true,'links',out_links);
 elsif p_action='invite' then
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text,19));
  if (select count(*) from public.rayus_crm_team_links where (owner_id=p_actor or member_id=p_actor) and status='active')>=20
   or (select count(*) from public.rayus_crm_team_links where owner_id=p_actor and status='pending' and expires_at>now_at)>=5
   then return jsonb_build_object('ok',false,'error','Limite de conexões ou convites atingido.'); end if;
  insert into public.rayus_crm_team_links(owner_id) values(p_actor);
  return jsonb_build_object('ok',true);
 elsif p_action='accept' then
  select * into t from public.rayus_crm_team_links where invite_code=p_code and status='pending' and expires_at>now_at and owner_id<>p_actor for update;
  if not found then return jsonb_build_object('ok',false,'error','Convite inválido, vencido ou já utilizado.');end if;
  -- Serialize accepts for the same pair in either direction.
  perform pg_advisory_xact_lock(hashtextextended(least(p_actor,t.owner_id)::text,19));
  perform pg_advisory_xact_lock(hashtextextended(greatest(p_actor,t.owner_id)::text,19));
  if exists(select 1 from public.rayus_crm_team_links where status='active' and ((owner_id=t.owner_id and member_id=p_actor) or (member_id=t.owner_id and owner_id=p_actor))) then
   update public.rayus_crm_team_links set status='revoked' where id=t.id;
   return jsonb_build_object('ok',true);
  end if;
  if (select count(*) from public.rayus_crm_team_links where (owner_id=p_actor or member_id=p_actor) and status='active')>=20 or
     (select count(*) from public.rayus_crm_team_links where (owner_id=t.owner_id or member_id=t.owner_id) and status='active')>=20 then
    return jsonb_build_object('ok',false,'error','Limite de membros atingido.');
  end if;
  update public.rayus_crm_team_links set member_id=p_actor,status='active',accepted_at=now_at where id=t.id;
  return jsonb_build_object('ok',true);
 elsif p_action='revoke' then
  update public.rayus_crm_team_links set status='revoked' where id=p_link and (owner_id=p_actor or member_id=p_actor) and status in ('active','pending');
  if not found then return jsonb_build_object('ok',false,'error','Conexão não encontrada.');end if;
  return jsonb_build_object('ok',true);
 elsif p_action<>'transfer' then
  return jsonb_build_object('ok',false,'error','Operação inválida.');
 end if;
 if p_lead is null or char_length(p_lead)>180 or p_revision is null then
  return jsonb_build_object('ok',false,'error','Dados de transferência inválidos.');
 end if;
 select * into t from public.rayus_crm_team_links where id=p_link and status='active' and (owner_id=p_actor or member_id=p_actor) for update;
 if not found then return jsonb_build_object('ok',false,'error','Conecte um membro autorizado da sua equipe.'); end if;
 partner:=case when t.owner_id=p_actor then t.member_id else t.owner_id end;
 if partner is null or partner=p_actor then return jsonb_build_object('ok',false,'error','Destino inválido.'); end if;
 -- Lock in deterministic order to prevent concurrent transfers from overwriting either workspace.
 perform 1 from public.rayus_workspaces where user_id in (p_actor,partner) order by user_id for update;
 select * into src from public.rayus_workspaces where user_id=p_actor;
 if not found or src.revision<>p_revision then return jsonb_build_object('ok',false,'error','Sincronize seus dados e tente novamente.');end if;
 select * into dst from public.rayus_workspaces where user_id=partner;
 if not found then return jsonb_build_object('ok',false,'error','O membro precisa acessar e sincronizar o CRM antes de receber leads.');end if;
 if jsonb_typeof(src.data->'leads') is distinct from 'array' or jsonb_typeof(dst.data->'leads') is distinct from 'array' then return jsonb_build_object('ok',false,'error','CRM indisponível para transferência.');end if;
 select v into item from jsonb_array_elements(src.data->'leads') as x(v) where v->>'id'=p_lead limit 1;
 if item is null then return jsonb_build_object('ok',false,'error','Lead não encontrado na sua conta.');end if;
 select nullif(btrim(display_name),'') into sender_name from public.rayus_account_profiles where user_id=p_actor;
 select nullif(btrim(display_name),'') into partner_name from public.rayus_account_profiles where user_id=partner;
 sender_name:=coalesce(sender_name,'Membro da equipe');partner_name:=coalesce(partner_name,'Membro da equipe');
 previous_stage:=coalesce(item->>'crmStage','Novo');previous_loss:=coalesce(item->>'crmLossReason','');
 history:=case when jsonb_typeof(item->'crmHistory')='array' then item->'crmHistory' else '[]'::jsonb end;
 history:=history||jsonb_build_array(jsonb_build_object('at',now_at,'message','Transferido por '||sender_name||' · etapa anterior: '||previous_stage||case when previous_loss<>'' then ' · motivo: '||previous_loss else '' end));
 next_item:=(item-'contactListIds'-'flowEntryId'-'crmFollowup'-'crmFollowupTime'-'crmTaskKind'-'crmLossReason')||jsonb_build_object(
 'id',gen_random_uuid()::text,'crmStage','Novo','contactListIds','[]'::jsonb,
 'crmTransferredFrom',sender_name,'crmTransferredAt',now_at,'crmTransferPreviousStage',previous_stage,
 'crmTransferPreviousLoss',previous_loss,'crmHistory',history,
 'consent',case when item->>'consent'='no' then 'no' else 'pending' end
 );
 archive:=case when jsonb_typeof(src.data->'crmTransferredOut')='array' then src.data->'crmTransferredOut' else '[]'::jsonb end;
 archive:=archive||jsonb_build_array(jsonb_build_object('id',p_lead,'name',coalesce(item->>'name','Contato'),'toName',partner_name,'at',now_at,'stage',previous_stage,'lossReason',previous_loss));
 next_src:=jsonb_set(src.data,'{leads}',(select coalesce(jsonb_agg(v order by n),'[]'::jsonb) from jsonb_array_elements(src.data->'leads') with ordinality as x(v,n) where v->>'id' is distinct from p_lead),true);
 next_src:=jsonb_set(next_src,'{crmTransferredOut}',archive,true);
 if jsonb_typeof(next_src->'campaigns')='array' then
  select coalesce(jsonb_agg(case when jsonb_typeof(v->'leadIds')='array' then
    jsonb_set(v,'{leadIds}',(select coalesce(jsonb_agg(z order by zn),'[]'::jsonb) from jsonb_array_elements(v->'leadIds') with ordinality as q(z,zn) where z#>>'{}' is distinct from p_lead),true)
   else v end order by n),'[]'::jsonb) into next_campaigns
   from jsonb_array_elements(next_src->'campaigns') with ordinality as x(v,n);
  next_src:=jsonb_set(next_src,'{campaigns}',next_campaigns,true);
 end if;
 next_dst:=jsonb_set(dst.data,'{leads}',dst.data->'leads'||jsonb_build_array(next_item),true);
 if octet_length(next_src::text)>3400000 or octet_length(next_dst::text)>3400000 then return jsonb_build_object('ok',false,'error','Limite de armazenamento do CRM atingido.');end if;
 update public.rayus_workspaces set data=next_src,revision=src.revision+1,updated_at=now_at where user_id=p_actor;
 update public.rayus_workspaces set data=next_dst,revision=dst.revision+1,updated_at=now_at where user_id=partner;
 return jsonb_build_object('ok',true,'workspace',jsonb_build_object('data',next_src,'revision',src.revision+1));
end;
$$;
revoke all on function public.rayus_crm_team_action(uuid,text,uuid,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.rayus_crm_team_action(uuid,text,uuid,uuid,text,bigint) to service_role;
notify pgrst,'reload schema';

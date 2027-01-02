create or replace function public.rayus_recent_prospect_rows(p_job uuid,p_lease uuid)
returns jsonb language sql stable security invoker set search_path='' set statement_timeout='1800ms' as $$
with active as (
 select j.* from public.rayus_prospect_jobs j where j.id=p_job and j.lease=p_lease and j.status='running'
), prior as (
 select j.id,j.created_at from active a join public.rayus_prospect_jobs j
 on j.user_id=a.user_id and lower(j.niche)=lower(a.niche) and lower(j.city)=lower(a.city) and j.radius=a.radius
 where j.created_at>=now()-interval '21 days' and j.created_at<a.created_at and j.step>0
 order by j.step desc,j.created_at desc limit 3
), pages as (
 select b.body, p.created_at from prior p join public.rayus_prospect_batches b on b.job_id=p.id
 where b.step<=1800 order by p.created_at desc,b.step limit 2400
), unique_rows as (
 select distinct on (x->>'cnpj') x,created_at from pages cross join lateral jsonb_array_elements(body->'results') x
 where x->>'source'='apipj / Receita Federal' and regexp_replace(x->>'cnpj','[./-]','','g') ~ '^[0-9]{14}$'
 and not (x ? 'previousSearchDate') and (coalesce(x->>'phone','')<>'' or coalesce(x->>'email','')<>'')
 order by x->>'cnpj',created_at desc
), chosen as (
 select x||jsonb_build_object('previousSearchDate',to_char(created_at at time zone 'America/Sao_Paulo','DD/MM/YYYY')) row_data
 from unique_rows order by (x->>'phone' ~ '55[1-9][0-9]9[0-9]{8}') desc nulls last,created_at desc,x->>'cnpj'
 limit (select least(500,greatest(50,goal)) from active)
)
select coalesce(jsonb_agg(row_data),'[]'::jsonb) from chosen
$$;
revoke all on function public.rayus_recent_prospect_rows(uuid,uuid) from public,anon,authenticated;
grant execute on function public.rayus_recent_prospect_rows(uuid,uuid) to service_role;
 

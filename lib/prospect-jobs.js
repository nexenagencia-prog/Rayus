'use strict';
function serviceHeaders(){const k=process.env.RAYUS_DB_SERVICE_ROLE_KEY;if(!k)throw Error('Database unavailable');return {apikey:k,...(k.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+k}),'Content-Type':'application/json'};}
function searchHeaders(req,auth){if(req.rayusWorker===true)return serviceHeaders();const token=auth.cookie(req,auth.cookieName);if(!token)return null;return {apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'};}
async function db(path,method='GET',body,timeout=12000){const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/'+path,{method,headers:{...serviceHeaders(),Prefer:'return=representation'},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(timeout)});if(!r.ok)throw Error('Database HTTP '+r.status);return r.status===204?null:r.json();}
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const fields='id,niche,city,radius,goal,status,step,error,created_at,updated_at';
const safeJob=j=>Object.fromEntries(fields.split(',').map(k=>[k,j[k]]));
const rpc=(name,body)=>db('rpc/'+name,'POST',body);
async function handleJob(req,res,user){
 const mode=req.query.job,id=String(req.query.id||''),account='user_id=eq.'+encodeURIComponent(user.id),auth=require('./rayus-auth');
 res.setHeader('Cache-Control','private, no-store');
 if(req.method==='POST'&&!auth.originOK(req))return res.status(403).json({error:'Origem inválida.'});
 try{
 if(mode==='list'&&req.method==='GET'){const jobs=await db('rayus_prospect_jobs?'+account+'&select='+fields+'&order=created_at.desc&limit=50');return res.status(200).json({jobs});}
 if(mode==='start'&&req.method==='POST'){
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{},niche=String(b.niche||'').trim(),city=String(b.city||'').trim(),requestedRadius=String(b.radius||'200'),national=['brasil','todo o brasil','brasil inteiro','todos os estados'].includes(city.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()),radius=national?'500':requestedRadius,goal=Number(b.goal)||50;
  if(!uuid(b.id)||!niche||niche.length>100||!city||city.length>100||!['municipio','5','10','20','50','100','150','200','400','500'].includes(radius)||!Number.isInteger(goal)||goal<1||goal>500)return res.status(400).json({error:'Dados de busca inválidos.'});
  const rows=await rpc('rayus_prospect_start',{p_id:b.id,p_user:user.id,p_niche:niche,p_city:city,p_radius:radius,p_goal:goal});return res.status(200).json({job:safeJob(rows[0])});
 }
 if(mode==='clear'&&req.method==='POST'){await db('rayus_prospect_jobs?'+account+'&status=neq.running','DELETE');return res.status(200).json({ok:true});}
 if(!uuid(id))return res.status(400).json({error:'Busca inválida.'});
 const query='rayus_prospect_jobs?'+account+'&id=eq.'+id;
 if(mode==='stop'&&req.method==='POST'){await db(query+'&status=eq.running','PATCH',{status:'stopped',lease:null,lease_until:null,updated_at:new Date().toISOString()});return res.status(200).json({ok:true});}
 if(mode==='read'&&req.method==='GET'){
  const jobs=await db(query+'&select='+fields+(Number(req.query.after||0)===0?',first_results':''),'GET',undefined,18000),job=jobs[0];if(!job)return res.status(404).json({error:'Busca não encontrada.'});
  const after=Math.max(0,Math.floor(Number(req.query.after)||0));
  const batches=after<job.step?await db('rayus_prospect_batches?job_id=eq.'+id+'&step=gt.'+after+'&step=lte.'+job.step+'&select=step,body&order=step.asc&limit=3','GET',undefined,20000):[];
  const {first_results,...summary}=job;
  return res.status(200).json({job:summary,batches,...(job.step===0&&first_results?{firstResults:first_results}:{})});
 }
 return res.status(405).json({error:'Operação inválida.'});
 }catch(e){console.warn('Prospect jobs',mode,e.message);return res.status(503).json({error:'Busca na nuvem temporariamente indisponível.'});}
}
async function worker(req,res,searchPage,protect){
 if(req.method!=='POST')return res.status(405).json({error:'Método inválido.'});
 const token=String(req.headers['x-rayus-worker']||'');if(!/^[a-f0-9]{64}$/.test(token))return res.status(401).json({error:'Não autorizado.'});
 let j;
 try{
 const rows=await rpc('rayus_prospect_claim',{p_token:token});j=rows[0];if(!j)return res.status(200).json({ok:true,idle:true});
 let status=200,body={},headers={};const capture={setHeader(k,v){headers[String(k).toLowerCase()]=v;},status(n){status=n;return this;},json(b){body=b;return b;}};
 const internal={method:'GET',headers:{},rayusWorker:true,jobGoal:j.goal,
  recentContacts:()=>db('rpc/rayus_recent_prospect_rows','POST',{p_job:j.id,p_lease:j.lease},2200).catch(()=>[]),
  query:{niche:j.niche,city:j.city,radius:j.radius,limit:'50',noSite:'',...(j.cursor?{cursor:j.cursor}:{})}};
 // Publish a small, filtered first view only while this worker owns step zero.
 let timer,publishing;
 if(j.step===0&&j.lease)internal.onFirstResults=rows=>{
  timer=setTimeout(()=>{
   const path='rayus_prospect_jobs?id=eq.'+encodeURIComponent(j.id)+'&user_id=eq.'+encodeURIComponent(j.user_id)+'&lease=eq.'+encodeURIComponent(j.lease)+'&step=eq.0&status=eq.running&select=id';
   publishing=db(path,'PATCH',{first_results:rows},1500).catch(()=>{});
  },80);
 };
 if(await protect(internal,capture,'prospect',{user:j.user_id,step:j.step}))await searchPage(internal,capture);
 clearTimeout(timer);
 if(status!==200||!Array.isArray(body.results)){
  await rpc('rayus_prospect_finish',{p_id:j.id,p_lease:j.lease,p_body:null,p_error:String(body.error||'Fonte temporariamente indisponível.'),p_delay:status===429?Math.max(60,Number(headers['retry-after'])||60):15,p_fatal:status===400||status===404||(status===429&&Number(headers['retry-after'])>=86400)});
 }else{
  if(body.sourceStatus?.registry?.error&&!body.sourceStatus.registry.retrying)body.partialSources=[...new Set([...(body.partialSources||[]),'registry'])];
  await rpc('rayus_prospect_finish',{p_id:j.id,p_lease:j.lease,p_body:body,p_error:null,p_delay:5,p_fatal:false});
 }
 await publishing;
 return res.status(200).json({ok:true});
 }catch(e){console.warn('Prospect worker',e.message);if(j)try{await rpc('rayus_prospect_finish',{p_id:j.id,p_lease:j.lease,p_body:null,p_error:'Fonte temporariamente indisponível.',p_delay:15,p_fatal:false});}catch{}return res.status(503).json({error:'Processamento temporariamente indisponível.'});}
}
module.exports={searchHeaders,handleJob,worker};

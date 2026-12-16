'use strict';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const fields='id,name,niche,city,radius,next_step,next_row,target_step,target_count,contact_count,created_at,updated_at';
async function rest(path,method='GET',body){
 const k=process.env.RAYUS_DB_SERVICE_ROLE_KEY;if(!k)throw Error('Database unavailable');
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/'+path,{method,headers:{apikey:k,...(k.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+k}),'Content-Type':'application/json'},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(12000)});
 const d=await r.json().catch(()=>null);if(!r.ok){const e=Error('Database HTTP '+r.status);e.code=d?.code;throw e;}return d;
}
module.exports=async(req,res,user)=>{
 const mode=String(req.query.crmBulk||''),id=String(req.query.id||''),owner='user_id=eq.'+encodeURIComponent(user.id);
 const page=Number(req.query.page||0);if(!Number.isSafeInteger(page)||page<0||page>1000000)return res.status(400).json({error:'Página inválida.'});
 try{
 if(mode==='list'&&req.method==='GET'){const rows=await rest('rayus_crm_bulk_lists?'+owner+'&select='+fields+'&order=created_at.desc,id.asc&limit=51&offset='+page*50);return res.json({lists:rows.slice(0,50),more:rows.length>50});}
 if(!uuid(id))return res.status(400).json({error:'Lista inválida.'});
 if(mode==='import'&&req.method==='POST'){
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  const target=b.target==null?null:Number(b.target);if(target!==null&&(!Number.isSafeInteger(target)||target<1||target>10000000))return res.status(400).json({error:'Quantidade inválida.'});
  const list=await rest('rpc/rayus_crm_bulk_import_v2','POST',{p_user:user.id,p_job:id,p_extend:b.extend===true,p_target:target});
  return res.json({list});
 }
 if(mode==='info'&&req.method==='GET'){const lists=await rest('rayus_crm_bulk_lists?'+owner+'&id=eq.'+id+'&select='+fields);return res.json({list:lists[0]||null});}
 if(mode==='stage'&&req.method==='POST'){
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  if(typeof b.key!=='string'||!b.key||b.key.length>512||!['Novo','Em contato','Em negociação','Proposta enviada','Venda concluída','Perdido'].includes(b.stage))return res.status(400).json({error:'Etapa inválida.'});
  const stage=await rest('rpc/rayus_crm_bulk_set_stage','POST',{p_user:user.id,p_list:id,p_key:b.key,p_stage:b.stage});
  return res.json({stage});
 }
 if(mode==='read'&&req.method==='GET'){
  const lists=await rest('rayus_crm_bulk_lists?'+owner+'&id=eq.'+id+'&select='+fields);
  if(!lists.length)return res.status(404).json({error:'Lista não encontrada.'});
  const rows=await rest('rayus_crm_bulk_contacts?list_id=eq.'+id+'&select=payload,contact_key,crm_stage&order=priority.desc,contact_key.asc&limit=50&offset='+page*50);
  return res.json({list:lists[0],rows:rows.map(x=>({...x.payload,bulkContactKey:x.contact_key,bulkCrmStage:x.crm_stage}))});
 }
 return res.status(405).json({error:'Operação inválida.'});
 }catch(e){console.warn('CRM bulk',mode,e.message);return res.status(e.code==='P0002'?404:e.code==='22023'?400:503).json({error:e.code==='P0002'?'Busca de origem indisponível. Os contatos já salvos foram mantidos.':e.code==='22023'?'A busca ainda não possui resultados processados.':'Listas temporariamente indisponíveis. Os lotes confirmados foram preservados.'});}
};
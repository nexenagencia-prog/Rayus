'use strict';
const {protect}=require('./rayus-security');
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
const owner=id=>!!process.env.RAYUS_OWNER_ID&&id===process.env.RAYUS_OWNER_ID;
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const eq=v=>'eq.'+encodeURIComponent(v);
async function call(path,method='GET',body,prefer='return=representation'){
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY,base=process.env.RAYUS_AUTH_URL;if(!key||!base)throw Error('Serviço indisponível');
 const r=await fetch(base+path,{method,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',Prefer:prefer},...(body!==undefined?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(7500)});
 if(!r.ok)throw Error('Operação administrativa não concluída');return r.status===204?null:r.json();
}
const db=(table,method='GET',query='',body,prefer)=>call('/rest/v1/'+table+query,method,body,prefer);
const rpc=id=>db('rpc/rayus_admin_metrics','POST','',{p_client:id||null});
const dashboard=(kind,page=1)=>db('rpc/rayus_admin_dashboard','POST','',{p_kind:kind,p_page:page});
const auth=(id='',method='GET',body)=>call('/auth/v1/admin/users'+(id?'/'+id:''),method,body);
const userInfo=u=>({id:u.id,email:u.email||'',name:clean(u.user_metadata?.display_name,100),created:u.created_at,confirmed:!!u.email_confirmed_at,lastSignIn:u.last_sign_in_at,suspended:!!u.banned_until&&Date.parse(u.banned_until)>Date.now(),courtesy:['start','pro','business'].includes(u.app_metadata?.rayus_complimentary_plan)?u.app_metadata.rayus_complimentary_plan:null,owner:owner(u.id),sdr:u.app_metadata?.rayus_sdr===true});
async function role(id){if(owner(id))return 'owner';if(!uuid(id))return null;const rows=await db('rayus_admin_staff','GET','?user_id='+eq(id)+'&enabled=eq.true&select=user_id&limit=1');return rows.length?'support':null}
async function audit(actor,target,action,detail={}){await db('rayus_admin_audit','POST','',{actor,target:target||null,action,detail});}
async function permission(actor,target,kind){if(!uuid(target))return null;if(kind==='owner')return {can_note:true};if(owner(target)||target===actor)return null;const r=await db('rayus_admin_assignments','GET','?staff_id='+eq(actor)+'&client_id='+eq(target)+'&select=client_id,can_note&limit=1');return r[0]||null}
const dashboardKinds=['active','approved','pending','checkouts','jobs'];
async function dashboardResult(category,page,data,known=new Map()){
 if(!Array.isArray(data))throw Error('Invalid dashboard data');
 const rows=data.slice(0,25),ids=[...new Set(rows.map(x=>x.user_id).filter(uuid))],emails=new Map(known);
 await Promise.all(ids.filter(id=>!emails.has(id)).map(id=>auth(id).then(u=>emails.set(id,u.email||'')).catch(()=>{})));
 const safe=rows.map(x=>{const {guest_email,...row}=x;return {...row,email:emails.get(x.user_id)||guest_email||''}});
 return {category,page,rows:safe,next:data.length>25};
}
async function handler(req,res,u){
 res.setHeader('Cache-Control','private, no-store');
 try{
 const kind=await role(u.id);if(!kind)return res.status(403).json({error:'Área administrativa restrita.'});
 if(req.method==='GET')return res.json({role:kind});
 if(req.method!=='POST')return res.status(405).json({error:'Método inválido.'});
 if(!await protect(req,res,'admin_console',{user:u.id}))return;
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{},action=b.action,target=b.target;
 const denied=()=>res.status(403).json({error:'Permissão não concedida pelo administrador.'});
 const invalid=()=>res.status(400).json({error:'Dados administrativos inválidos.'});
 const isOwner=kind==='owner';
 if(action==='list'){
  const page=Math.max(1,Math.min(10000,Number.parseInt(b.page,10)||1));
  if(isOwner){
   const [data,metrics]=await Promise.all([call('/auth/v1/admin/users?page='+page+'&per_page=40'),dashboard('summary'),audit(u.id,null,'list_accounts',{page})]);
   const users=Array.isArray(data?.users)?data.users:[];
   return res.json({role:kind,users:users.map(userInfo),page,next:users.length===40,metrics});
  }
  const rows=await db('rayus_admin_assignments','GET','?staff_id='+eq(u.id)+'&select=client_id,can_note&order=updated_at.desc&limit=40&offset='+((page-1)*40));
  const safe=rows.filter(x=>!owner(x.client_id)&&x.client_id!==u.id);
  const users=(await Promise.all(safe.map(x=>auth(x.client_id).then(v=>({...userInfo(v),canNote:x.can_note})).catch(()=>null)))).filter(Boolean);
  return res.json({role:kind,users,page,next:rows.length===40});
 }
 if(action==='warm_dashboard'){
  if(!isOwner)return denied();
  const [people,...data]=await Promise.all([call('/auth/v1/admin/users?page=1&per_page=100'),...dashboardKinds.map(k=>dashboard(k,1)),audit(u.id,null,'dashboard_prefetch',{categories:dashboardKinds,page:1})]);
  if(!Array.isArray(people?.users))throw Error('Invalid account list');
  const users=people.users.map(userInfo),known=new Map(users.map(x=>[x.id,x.email]));
  const results=await Promise.all(dashboardKinds.map((k,i)=>dashboardResult(k,1,data[i],known)));
  const categories=['courtesies','sdrs'].map(category=>({category,page:1,next:users.length===100,users:users.filter(x=>!x.owner&&(category==='courtesies'?!!x.courtesy:x.sdr))}));
  return res.json({results,categories});
 }
 if(action==='account_category'){
  if(!isOwner)return denied();if(!['courtesies','sdrs'].includes(b.category))return invalid();
  const page=Math.max(1,Math.min(10000,Number.parseInt(b.page,10)||1));
  const [data]=await Promise.all([call('/auth/v1/admin/users?page='+page+'&per_page=100'),audit(u.id,null,'list_account_category',{category:b.category,page})]);
  if(!Array.isArray(data?.users))throw Error('Invalid account list');
  const users=data.users.map(userInfo).filter(x=>!x.owner&&(b.category==='courtesies'?!!x.courtesy:x.sdr));
  return res.json({category:b.category,users,page,next:data.users.length===100});
 }
 if(action==='dashboard'){
  if(!isOwner)return denied();
  const category=b.category,page=Math.max(1,Math.min(10000,Number.parseInt(b.page,10)||1));
  if(!['active','approved','pending','checkouts','jobs'].includes(category))return invalid();
  const [data]=await Promise.all([dashboard(category,page),audit(u.id,null,'dashboard_detail',{category,page})]);
  return res.json(await dashboardResult(category,page,data));
 }
 if(action==='verify_payment'){
  if(!isOwner)return denied();
  if(!uuid(b.order))return invalid();
  const rows=await db('rayus_billing_orders','GET','?id='+eq(b.order)+'&select=id,amount_cents,payment_id,preference_id&limit=1');
  const o=rows[0];if(!o)return res.status(404).json({error:'Pedido não encontrado.'});
  const token=process.env.MP_ACCESS_TOKEN;if(!token||!token.startsWith('APP_USR-'))return res.status(503).json({error:'Mercado Pago indisponível para conferência.'});
  async function mp(path){const r=await fetch('https://api.mercadopago.com'+path,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(6500)});if(!r.ok)throw Error('Falha Mercado Pago');return r.json();}
  const [merchant,search]=await Promise.all([mp('/users/me'),o.payment_id?mp('/v1/payments/'+encodeURIComponent(o.payment_id)).then(p=>({results:[p]})):mp('/v1/payments/search?external_reference='+encodeURIComponent(o.id)+'&limit=20')]);
  const candidates=Array.isArray(search.results)?search.results:[];
  const payments=candidates.filter(p=>String(p.external_reference)===o.id&&String(p.collector_id)===String(merchant.id)&&p.live_mode===true&&p.currency_id==='BRL'&&Math.round(Number(p.transaction_amount)*100)===o.amount_cents).map(p=>({status:String(p.status||''),date:p.date_created,amountCents:o.amount_cents}));
  let checkout=null;
  if(o.preference_id){try{const pref=await mp('/checkout/preferences/'+encodeURIComponent(o.preference_id));if(String(pref.external_reference)===o.id)checkout={expires:pref.expiration_date_to||null,expired:pref.expires===true&&Number.isFinite(Date.parse(pref.expiration_date_to))&&Date.parse(pref.expiration_date_to)<Date.now()};}catch{}}
  await audit(u.id,null,'verify_payment',{order:o.id,matched:payments.length});
  return res.json({payments,checkout,unmatched:candidates.length>payments.length,checkedAt:new Date().toISOString()});
 }
 if(action==='team'||action==='audit'){
  if(!isOwner)return denied();
  if(action==='audit'){const rows=await db('rayus_admin_audit','GET','?select=actor,target,action,detail,created_at&order=created_at.desc&limit=100');return res.json({rows});}
  const [staff,assignments]=await Promise.all([db('rayus_admin_staff','GET','?select=user_id,enabled,updated_at&order=updated_at.desc&limit=200'),db('rayus_admin_assignments','GET','?select=staff_id,client_id,can_note&order=updated_at.desc&limit=1000')]);
  const people=await Promise.all(staff.map(x=>auth(x.user_id).then(v=>({...x,...userInfo(v)})).catch(()=>({...x,id:x.user_id}))));
  return res.json({staff:people,assignments});
 }
 if(!uuid(target))return invalid();
 const allowed=await permission(u.id,target,kind);if(!allowed)return denied();
 if(action==='detail'){
  const [person,metrics,tickets,notes,orders]=await Promise.all([auth(target),rpc(target),db('rayus_support_questions','GET','?user_id='+eq(target)+'&select=id,question,created_at,resolved&order=created_at.desc&limit=50'),db('rayus_admin_audit','GET','?target='+eq(target)+'&action=eq.support_note&select=actor,detail,created_at&order=created_at.desc&limit=50'),isOwner?db('rayus_billing_orders','GET','?user_id='+eq(target)+'&select=id,plan,kind,state,amount_cents,created_at,approved_at,active_until&order=created_at.desc&limit=100'):Promise.resolve([]),audit(u.id,target,'view_account')]);
  return res.json({person:userInfo(person),metrics,tickets,notes,orders,canNote:allowed.can_note});
 }
 if(action==='note'||action==='resolve'){
  if(!allowed.can_note)return denied();
  if(action==='note'){const note=clean(b.note,1000);if(note.length<3)return invalid();await audit(u.id,target,'support_note',{note});}
  else {if(!uuid(b.ticket))return invalid();await audit(u.id,target,'resolve_requested',{ticket:b.ticket});const rows=await db('rayus_support_questions','PATCH','?id='+eq(b.ticket)+'&user_id='+eq(target),{resolved:true});if(!rows.length)return invalid();await audit(u.id,target,'resolve_completed',{ticket:b.ticket});}
  return res.json({ok:true});
 }
 if(!isOwner||owner(target)||target===u.id)return denied();
 const person=await auth(target);if(person.id!==target)return invalid();
 if(action==='sdr'){
  if(typeof b.enabled!=='boolean'||(b.enabled&&!person.email_confirmed_at))return invalid();
  await audit(u.id,target,'sdr_requested',{enabled:b.enabled});
  await auth(target,'PUT',{app_metadata:{rayus_sdr:b.enabled}});
  await audit(u.id,target,'sdr_updated',{enabled:b.enabled});return res.json({ok:true});
 }
 if(action==='staff'){
  if(typeof b.enabled!=='boolean'||(b.enabled&&!person.email_confirmed_at))return invalid();
  await audit(u.id,target,'staff_permission_requested',{enabled:b.enabled});
  await db('rayus_admin_staff','POST','?on_conflict=user_id',{user_id:target,enabled:b.enabled,granted_by:u.id,updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=representation');
  // Revocation removes assignments; reactivation requires fresh authorization.
  if(!b.enabled)await db('rayus_admin_assignments','DELETE','?staff_id='+eq(target));
  await audit(u.id,target,'staff_permission_updated',{enabled:b.enabled});return res.json({ok:true});
 }
 if(action==='assign'||action==='unassign'){
  if(!uuid(b.staff)||b.staff===target||owner(b.staff))return invalid();
  if(action==='assign'&&await role(b.staff)!=='support')return invalid();
  await audit(u.id,target,action+'_requested',{staff:b.staff,canNote:b.canNote===true});
  if(action==='assign')await db('rayus_admin_assignments','POST','?on_conflict=staff_id,client_id',{staff_id:b.staff,client_id:target,can_note:b.canNote===true,granted_by:u.id,updated_at:new Date().toISOString()},'resolution=merge-duplicates,return=representation');
  else await db('rayus_admin_assignments','DELETE','?staff_id='+eq(b.staff)+'&client_id='+eq(target));
  await audit(u.id,target,action+'_completed',{staff:b.staff,canNote:b.canNote===true});return res.json({ok:true});
 }
 if(action==='plan'||action==='suspend'||action==='reactivate'){
  const reason=clean(b.reason,300);if(reason.length<3)return invalid();
  if(action==='plan'&&!['none','start','pro','business'].includes(b.plan))return invalid();
  await audit(u.id,target,action+'_requested',{reason,...(action==='plan'?{plan:b.plan}:{})});
  if(action==='plan')await auth(target,'PUT',{app_metadata:{rayus_complimentary_plan:b.plan==='none'?null:b.plan}});
  else await auth(target,'PUT',{ban_duration:action==='suspend'?'876000h':'none'});
  await audit(u.id,target,action+'_completed',{reason,...(action==='plan'?{plan:b.plan}:{})});return res.json({ok:true});
 }
 return invalid();
 }catch(e){console.warn('Admin console: operation failed');return res.status(503).json({error:'Não foi possível confirmar a operação. Atualize antes de tentar novamente.'});}
}
module.exports={role,handler,db};
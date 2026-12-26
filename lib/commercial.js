'use strict';
const {db}=require('./rayus-admin');
const access=require('./closer-access');
const {getUser}=require('./rayus-auth');
const {protect}=require('./rayus-security');
const id=x=>typeof x==='string'&&/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(x);
const str=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const plans=['start','business','pro','r0','monthly'];
const closers='rayus_closers',deals='rayus_deals',orders='rayus_billing_orders';
async function list(table,q){
 const rows=[];
 for(;;){
  const page=await db(table,'GET',q+'&order=id&limit=500&offset='+rows.length);
  rows.push(...page);
  if(page.length<500)return rows;
 }
}
function summarize(o){
 const due=Date.parse(o.approved_at)+604800000;
 const reversed=o.state==='refunded',unknown=reversed&&!o.reversed_at;
 const valid=o.state==='approved'||(reversed&&Date.parse(o.reversed_at)>due);
 const status=!o.deal_id?'Sem vínculo':o.commission_paid?'Paga':unknown?'Conferir estorno':!valid?'Cancelada':
  !o.commission_cents?'Sem comissão':Date.now()>due?'Liberada':'Em espera';
 return {...o,status,due:new Date(due).toISOString(),commission:(valid||o.commission_paid)?o.commission_cents||0:0};
}
async function handle(req,res,b){
 const user=await getUser(req,{strict:true});
 const fail=(code,msg)=>res.status(code).json({error:msg});
 if(!user)return fail(401,'Entre com sua conta Rayus.');
 if(!await protect(req,res,'admin_console',{user:user.id}))return;
 const owner=user.id===process.env.RAYUS_OWNER_ID;
 const denied=()=>fail(403,'Acesso comercial restrito. Solicite a habilitação ao administrador.');
 const invalid=()=>fail(400,'Confira os dados e atualize o painel.');
 const team=await list(closers,'?select=id,name,email,enabled'+(owner?'':'&enabled=eq.true&id=eq.'+user.id));
 if(!owner&&!team.some(c=>c.enabled&&c.id===user.id))return denied();
 const {op}=b;
 if(op==='read'){
  const [crm,rows,invites]=await Promise.all([
   list(deals,'?select=*'+(owner?'':'&seller=eq.'+user.id)),
   list(orders,'?approved_at=not.is.null&plan=neq.z01&select=id,plan,kind,deal_id,amount_cents,state,approved_at,commission_cents,commission_paid,reversed_at'+
    (owner?',guest_email,payment_id':',rayus_deals!inner(seller)&rayus_deals.seller=eq.'+user.id)),owner?access.pending():[]
  ]);
  const allowed=new Set(crm.map(d=>d.id));
  return res.json({owner,team,crm,invites,sales:rows.filter(o=>owner||allowed.has(o.deal_id)).map(summarize)});
 }
 let out;
 if(op==='deal'){
  const seller=owner?b.seller:user.id;
  if(!team.some(c=>c.enabled&&c.id===seller))return denied();
  const data={client:str(b.client,100),contact:str(b.contact,150),notes:str(b.notes,1500),stage:b.stage,followup:b.followup||null};
  if(!data.client||!['Contato','Negociação','Proposta','Perdido'].includes(data.stage)||(data.followup&&!/^\d{4}-\d\d-\d\d$/.test(data.followup)))return invalid();
  if(b.id){
   if(!id(b.id))return invalid();
   out=await db(deals,'PATCH','?id=eq.'+b.id+'&seller=eq.'+seller,data);
  }else{
   if(!plans.includes(b.plan))return invalid();
   out=await db(deals,'POST','',{...data,seller,plan:b.plan});
  }
 }else{
  if(!owner)return denied();
  if(op==='invite')return access.invite(user,str(b.name,90),str(b.email,254).toLowerCase(),res);
  if(op==='cancel'&&id(b.id)){
   out=await db('rayus_closer_invites','PATCH','?id=eq.'+b.id+'&consumed_at=is.null',{expires:new Date().toISOString()});
  }else if(op==='seller'){
   const name=str(b.name,90),email=str(b.email,254).toLowerCase();
   if(!name||!email)return invalid();
   if(b.id&&id(b.id))out=await db(closers,'PATCH','?id=eq.'+b.id,{name});
   else return invalid();
  }else if(op==='toggle'&&id(b.id)&&typeof b.enabled==='boolean'){
   out=await db(closers,'PATCH','?id=eq.'+b.id,{enabled:b.enabled});
  }else if(op==='assign'&&id(b.id)&&id(b.deal)){
   out=await db(orders,'PATCH','?id=eq.'+b.id+'&deal_id=is.null&state=eq.approved&approved_at=not.is.null',{deal_id:b.deal});
  }else if(op==='paid'&&id(b.id)){
   out=await db(orders,'PATCH','?id=eq.'+b.id+'&commission_paid=is.null&commission_cents=gt.0',{commission_paid:new Date().toISOString()});
  }else return invalid();
 }
 if(!out?.length)return fail(409,'Registro indisponível ou já atualizado.');
 return res.json({ok:true,id:out[0].id});
}
module.exports={handle,summarize};

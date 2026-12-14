const {protect:securityProtect}=require('../lib/rayus-security');
'use strict';
const {requireUser,originOK,complimentaryPlan}=require('../lib/rayus-auth');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const types=['message','question','input','image','video','capture','payment','link','end'];
const txt=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
function url(v,image=false){if(image&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{1,350000}$/.test(v||''))return v;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=2000?u.href:''}catch{return ''}}
function clean(raw,publish=false){
 if(!raw||!Array.isArray(raw.nodes)||raw.nodes.length<1||raw.nodes.length>300)throw Error('Use de 1 a 300 blocos por fluxo.');
 const ids=new Set(),nodes=raw.nodes.map(n=>{
 if(!n||!uuid.test(n.id)||ids.has(n.id)||!types.includes(n.type))throw Error('Bloco inválido.');ids.add(n.id);
 const buttons=Array.isArray(n.buttons)?n.buttons.slice(0,n.type==='input'?1:12).map(b=>({label:txt(b.label,100),target:txt(b.target,36)})):[];
 return {id:n.id,type:n.type,title:txt(n.title,120),text:txt(n.text,6000),url:url(n.url,n.type==='image'),buttons,x:Math.max(0,Math.min(40000,Math.round(Number(n.x)||0))),y:Math.max(0,Math.min(40000,Math.round(Number(n.y)||0)))};
 });
 const d={name:txt(raw.name,120)||'Nova automação',brand:txt(raw.brand,120),color:/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:'#3455d7',logo:url(raw.logo,true),start:txt(raw.start,36),nodes};
 if(Buffer.byteLength(JSON.stringify(d))>1100000)throw Error('Fluxo acima do limite de armazenamento. Reduza as imagens.');
 if(publish){if(!ids.has(d.start))throw Error('Defina um bloco inicial.');for(const n of nodes){
 if(['image','video','payment','link'].includes(n.type)&&!n.url)throw Error('Adicione um link HTTPS válido em '+(n.title||n.type)+'.');
 if(n.type==='end'){n.buttons=[];continue;}
 if(!n.buttons.length||n.buttons.some(b=>!b.label||!ids.has(b.target)))throw Error('Conecte todos os botões do bloco '+(n.title||n.type)+'.');
 }const map=new Map(nodes.map(n=>[n.id,n])),seen=new Set(),todo=[d.start];while(todo.length){const id=todo.pop();if(seen.has(id))continue;seen.add(id);for(const b of map.get(id).buttons)todo.push(b.target)}if(seen.size!==nodes.length)throw Error('Existem blocos fora do caminho inicial.');if(!nodes.some(n=>n.type==='end'))throw Error('Adicione um bloco de encerramento.');
 const canEnd=new Set(nodes.filter(n=>n.type==='end').map(n=>n.id));for(let i=0;i<nodes.length;i++)for(const n of nodes)if(n.buttons.some(b=>canEnd.has(b.target)))canEnd.add(n.id);if(canEnd.size!==nodes.length)throw Error('Todos os blocos precisam ter um caminho até o encerramento.');
 }
 return d;
}
async function db(path,method='GET',body,prefer='return=representation'){
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY,base=process.env.RAYUS_AUTH_URL;if(!key||!base)throw Error('Infraestrutura indisponível.');
 const r=await fetch(base+'/rest/v1/'+path,{method,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',Prefer:prefer},cache:'no-store',signal:AbortSignal.timeout(10000),...(body!==undefined?{body:JSON.stringify(body)}:{})});
 if(!r.ok)throw Error('Não foi possível acessar as automações.');return r.json().catch(()=>null);
}
function query(o){return new URLSearchParams(o).toString()}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 const action=String(req.query.action||'list'),id=String(req.query.id||'');
 try{
 if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Método inválido.'});
 if(req.method==='POST'&&(!originOK(req)||!String(req.headers['content-type']||'').includes('application/json')))return res.status(403).json({error:'Origem inválida.'});
 const b=req.method==='POST'?(typeof req.body==='string'?JSON.parse(req.body):req.body)||{}:{};
 if(action==='public'&&req.method==='GET'){
 if(!await securityProtect(req,res,'flow_public'))return;
 if(!uuid.test(id))return res.status(404).json({error:'Atendimento não encontrado.'});
 const rows=await db('rayus_flows?'+query({id:'eq.'+id,published:'not.is.null',select:'published',limit:'1'}));if(!rows?.[0])return res.status(404).json({error:'Atendimento indisponível.'});
 const d=rows[0].published;return res.json({flow:d});
 }

 if(action==='visit'&&req.method==='POST'){
 if(!await securityProtect(req,res,'flow_write'))return;
  if(!uuid.test(b.submission)||!Number.isInteger(b.seq)||b.seq<1||b.seq>500||!['open','progress','contact','checkout','finish'].includes(b.event)||(!uuid.test(id)&&id!=='demo-start'))return res.status(400).json({error:'Acesso inválido.'});
  if(!Array.isArray(b.answers)||b.answers.length>30)return res.status(400).json({error:'Respostas inválidas.'});
  let owner,flowName,published=null;
  if(id==='demo-start'){owner=process.env.RAYUS_OWNER_ID;flowName='Rayus Start — Qualificação e contratação';if(!uuid.test(owner||''))return res.status(503).json({error:'Demonstração indisponível.'});}
  else{const rows=await db('rayus_flows?'+query({id:'eq.'+id,published:'not.is.null',select:'user_id,published',limit:'1'}));if(!rows?.[0])return res.status(404).json({error:'Atendimento indisponível.'});owner=rows[0].user_id;published=rows[0].published;flowName=txt(published.name,120);}
  const byId=new Map((published?.nodes||[]).map(n=>[n.id,n]));
  const answers=b.answers.flatMap(a=>{if(!a||typeof a!=='object'||!uuid.test(a.node||''))return [];const n=byId.get(a.node),answer=txt(a.answer,180);if(!answer||published&&!n)return [];if(n&&n.type!=='input'&&!n.buttons.some(v=>v.label===answer))return [];return [{node:a.node,question:txt(n?.title||a.question,120),answer}]});
  let name='',email='',phone='',allowed=false;
  if(b.event==='contact'){const d=b.contact||{};if(published&&byId.get(d.node)?.type!=='capture')return res.status(400).json({error:'Formulário inválido.'});name=txt(d.name,120);email=txt(d.email,254).toLowerCase();phone=txt(d.phone,32);allowed=d.allowed===true;if(!name||(!email&&!phone)||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||(phone&&!/^[+\d().\s-]{8,32}$/.test(phone)))return res.status(400).json({error:'Informe nome e contato válidos.'});}
  const ok=await db('rpc/rayus_flow_visit_write','POST',{p_owner:owner,p_flow:id,p_session:b.submission,p_name:flowName,p_seq:b.seq,p_event:b.event,p_answers:answers,p_contact_name:name,p_email:email,p_phone:phone,p_allowed:allowed});
  return ok===true?res.json({ok:true}):res.status(429).json({error:'Não foi possível registrar o acesso.'});
 }

 if(action==='capture'&&req.method==='POST'){
 if(!await securityProtect(req,res,'flow_write'))return;
 if(!uuid.test(id)||!uuid.test(b.submission)||!uuid.test(b.node))return res.status(400).json({error:'Dados inválidos.'});
 const name=txt(b.name,120),email=txt(b.email,254),phone=txt(b.phone,32);
 if(!name||(!email&&!phone)||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))||(phone&&!/^[+\d().\s-]{8,32}$/.test(phone)))return res.status(400).json({error:'Informe seu nome e um contato válido.'});
 const ok=await db('rpc/rayus_flow_capture','POST',{p_flow:id,p_submission:b.submission,p_node:b.node,p_name:name,p_email:email,p_phone:phone,p_requested:b.requested===true});
 return ok===true?res.json({ok:true}):res.status(429).json({error:'Atendimento indisponível ou limite temporário atingido.'});
 }
 const u=await requireUser(req,res);if(!u)return;
 if(u.id!==process.env.RAYUS_OWNER_ID){const grant=complimentaryPlan(u);let plan=grant;if(!grant){const rows=await db('rayus_billing_orders?'+query({user_id:'eq.'+u.id,state:'eq.approved',active_until:'gt.'+new Date().toISOString(),select:'plan',order:'active_until.desc',limit:'1'}));plan=rows?.[0]?.plan;}if(!['start','pro','business','z01','r0'].includes(plan))return res.status(403).json({error:'Entre em uma conta com assinatura ativa para usar Automações.'});}

 if(action==='visits'&&req.method==='GET'){
  if(id&&id!=='demo-start'&&!uuid.test(id))return res.status(400).json({error:'Automação inválida.'});
  const rows=await db('rayus_flow_visits?'+query({owner_id:'eq.'+u.id,...(id?{flow_key:'eq.'+id}:{}),opened_at:'gte.'+new Date(Date.now()-90*86400000).toISOString(),select:'flow_key,flow_name,opened_at,updated_at,answers,contact_name,contact_email,contact_phone,contact_allowed,contact_at,checkout_at,finished_at',order:'updated_at.desc',limit:'250'}));
  return res.json({entries:rows||[]});
 }

 if(action==='list'&&req.method==='GET'){const rows=await db('rayus_flows?'+query({user_id:'eq.'+u.id,select:'id,draft,revision,updated_at,published',order:'updated_at.desc',limit:'100'}));return res.json({flows:rows.map(r=>({id:r.id,name:r.draft.name,blocks:r.draft.nodes.length,active:!!r.published,revision:r.revision,updated_at:r.updated_at}))});}
 if(action==='inbox'&&req.method==='GET'){const after=String(req.query.after||'0');if(!/^\d{1,15}$/.test(after))return res.status(400).json({error:'Cursor inválido.'});const rows=await db('rayus_flow_leads?'+query({user_id:'eq.'+u.id,id:'gt.'+after,select:'id,flow_name,name,email,phone,requested_contact,created_at',order:'id.asc',limit:'100'}));return res.json({entries:rows});}
 if(action==='get'&&req.method==='GET'&&uuid.test(id)){const rows=await db('rayus_flows?'+query({user_id:'eq.'+u.id,id:'eq.'+id,select:'id,draft,revision,published',limit:'1'}));return rows[0]?res.json({id:rows[0].id,draft:rows[0].draft,revision:rows[0].revision,active:!!rows[0].published}):res.status(404).json({error:'Fluxo não encontrado.'});}
 if(['save','publish','unpublish'].includes(action)&&req.method==='POST'){
 if(!await securityProtect(req,res,'flow_edit',{user:u.id}))return;
 let d;try{if(action!=='unpublish')d=clean(b.draft,action==='publish')}catch(e){return res.status(400).json({error:e.message})}
 if(!id&&action!=='unpublish'){const rows=await db('rayus_flows','POST',{user_id:u.id,draft:d,published:action==='publish'?d:null});return res.json({id:rows[0].id,revision:rows[0].revision,active:!!rows[0].published});}
 if(!uuid.test(id)||!Number.isSafeInteger(b.revision)||b.revision<1)return res.status(400).json({error:'Versão inválida.'});
 const patch={revision:b.revision+1,updated_at:new Date().toISOString(),...(d?{draft:d}:{}),...(action==='publish'?{published:d}:action==='unpublish'?{published:null}:{})};
 const rows=await db('rayus_flows?'+query({id:'eq.'+id,user_id:'eq.'+u.id,revision:'eq.'+b.revision}),'PATCH',patch);
 if(!rows?.length)return res.status(409).json({error:'Outra sessão modificou este fluxo. Reabra a automação antes de salvar.'});return res.json({id,revision:rows[0].revision,active:!!rows[0].published});
 }
 return res.status(400).json({error:'Operação inválida.'});
 }catch{return res.status(503).json({error:'Automação indisponível. Tente novamente.'})}
};

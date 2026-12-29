const {protect:securityProtect}=require('../lib/rayus-security');
'use strict';
const {cookie,cookieName,refreshName,request,getUser,setSession,clearSession,originOK,binding,proof,complimentaryPlan}=require('../lib/rayus-auth');
const {createHash}=require('node:crypto');
async function approvedCheckout(req,email,plan){
 if(!['start','pro','business','start-annual','pro-annual','business-annual','z01','r0'].includes(plan))return null;
 const annual=plan==='start-annual'||plan==='pro-annual'||plan==='business-annual',dbPlan=annual?plan.slice(0,-7):plan;
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY;if(!key)return null;
 for(const token of (annual?[cookie(req,'__Host-rayus-purchase-'+dbPlan+'-annual')]:['z01','r0'].includes(plan)?[cookie(req,'__Host-rayus-purchase-'+plan)]:[cookie(req,'__Host-rayus-purchase-'+plan),cookie(req,'__Host-rayus-purchase')])){
 if(!/^[a-f0-9]{64}$/.test(token))continue;
 const hash=createHash('sha256').update(token).digest('hex');
 const q=new URLSearchParams({guest_claim_hash:'eq.'+hash,plan:'eq.'+dbPlan,kind:'eq.'+(annual?'annual':dbPlan==='r0'?'monthly':'intro'),guest_email:'eq.'+email.toLowerCase(),user_id:'is.null',state:'eq.approved',active_until:'gt.'+new Date().toISOString(),select:'id,payment_id,guest_full_name',limit:'1'});
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rayus_billing_orders?'+q,{headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key})},cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Billing unavailable');const rows=await r.json();if(rows[0]?.payment_id)return {hash,name:String(rows[0].guest_full_name||'').trim().slice(0,100)};
 }return null;
}
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(s);
const info=u=>({id:u.id,email:u.email,name:typeof u.user_metadata?.display_name==='string'?u.user_metadata.display_name.slice(0,100):''});
async function profileRequest(u,token,data){
 const key=process.env.RAYUS_AUTH_PUBLIC_KEY, base=process.env.RAYUS_AUTH_URL;
 const url=base+'/rest/v1/rayus_account_profiles?'+(data?'on_conflict=user_id':'user_id=eq.'+encodeURIComponent(u.id)+'&select=display_name,avatar');
 const r=await fetch(url,{method:data?'POST':'GET',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',...(data?{Prefer:'resolution=merge-duplicates,return=representation'}:{})},...(data?{body:JSON.stringify({user_id:u.id,...data})}:{}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Profile unavailable');const rows=await r.json();return rows[0]||{display_name:info(u).name,avatar:''};
}
// A private, account-scoped list of values for quick sharing.
function validateShareItems(items){
 if(!Array.isArray(items)||items.length>200)return null;
 const result=[];
 for(const item of items){
  if(!item||typeof item.label!=='string'||typeof item.value!=='string')return null;
  const label=item.label.trim(),value=item.value.trim();
  if(!label||label.length>80||!value||value.length>2048)return null;
  result.push({label,value});
 }
 return Buffer.byteLength(JSON.stringify(result),'utf8')<=250000?result:null;
}
async function shareDataRequest(u,token,items){
 const key=process.env.RAYUS_AUTH_PUBLIC_KEY,base=process.env.RAYUS_AUTH_URL;
 const saving=items!==undefined;
 const url=base+'/rest/v1/rayus_account_share_data?'+(saving?'on_conflict=user_id':'user_id=eq.'+encodeURIComponent(u.id)+'&select=items');
 const r=await fetch(url,{method:saving?'POST':'GET',headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',...(saving?{Prefer:'resolution=merge-duplicates,return=representation'}:{})},...(saving?{body:JSON.stringify({user_id:u.id,items,updated_at:new Date().toISOString()})}:{}),cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Share data unavailable');
 const rows=await r.json();return rows[0]?.items??[{label:'E-mail',value:u.email}];
}
const validAvatar=x=>typeof x==='string'&&x.length<=90000&&(x===''||/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(x));

async function salesGoals(res,u,token,b){
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
 const period=date.slice(0,7)+'-01';
 const url=process.env.RAYUS_AUTH_URL+'/rest/v1/rayus_sales_goals';
 const headers={apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'};
 const options={headers,cache:'no-store',signal:AbortSignal.timeout(10000)};
 const filter='?user_id=eq.'+encodeURIComponent(u.id);
 const read=await fetch(url+filter+'&period=lte.'+period+'&order=period.desc&limit=1',options);
 if(!read.ok)throw Error('Goals unavailable');
 const [row]=await read.json();
 const current=row?.period===period;
 const revision=current?row.revision:0;
 const sales=current?row.sales:[];
 const empty=!row&&!!complimentaryPlan(u);
 let settings=empty?{goal:0,team:0,daily:0,days:0,price:0,parts:0,months:0}:row?.settings||{team:5,daily:5,days:22,price:12089,parts:12,months:6};
 settings={goal:100000000,commissionBps:0,advanceBps:0,commissionBase:'net',...settings};
 const validFee=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
 const valid=s=>s&&validFee(s.commissionBps)&&validFee(s.advanceBps)&&['gross','net'].includes(s.commissionBase)&&Number.isSafeInteger(s.goal)&&s.goal>0&&s.goal<=999999999999&&['team','daily','days','price','parts','months'].every((k,i)=>Number.isSafeInteger(s[k])&&s[k]>0&&s[k]<=[1000,100,31,10000000,60,24][i]);
 if((!empty&&!valid(settings))||!sales.every(v=>Array.isArray(v)&&Number.isInteger(v[0])&&Number.isSafeInteger(v[1])&&v[1]>0))throw Error('Invalid goals');
 const result=rev=>res.status(200).json({accountId:u.id,date,settings,revision:rev,count:sales.length,today:sales.filter(v=>v[0]===+date.slice(-2)).length,total:sales.reduce((sum,v)=>sum+v[1],0),last:sales.at(-1)});
 const conflict=()=>res.status(409).json({error:'Dados atualizados. Confira as vendas antes de repetir.'});
 if(b.op==='read')return result(revision);
 if(b.date!==date||b.revision!==revision)return conflict();
 if(b.op==='save'&&b.settings&&typeof b.settings==='object'&&!Array.isArray(b.settings)){
  // Older clients can omit newly introduced fields; preserve saved values.
  const next={...settings,...b.settings};if(!valid(next))return res.status(400).json({error:'Confira os valores.'});
  settings=next;
 }
 else if(b.op==='add'&&!empty)sales.push([+date.slice(-2),settings.price*settings.parts]);
 else if(b.op==='undo'&&sales.length)sales.pop();
 else return res.status(400).json({error:'Confira os valores.'});
 const body={settings,sales,revision:revision+1};
 if(!current)Object.assign(body,{user_id:u.id,period});
 const write=await fetch(url+(current?filter+'&period=eq.'+period+'&revision=eq.'+revision:''),{...options,method:current?'PATCH':'POST',body:JSON.stringify(body)});
 if(write.status===409)return conflict();
 if(!write.ok)throw Error('Goals write failed');
 if(!(await write.json()).length)return conflict();
 return result(revision+1);
}

function igPublicProfile(html,handle){
 // The public embed can contain JSON encoded inside another JSON string.
 // Only use a picture from the very same object as the requested username.
 let budget=24000;
 function visit(value,depth){
  if(depth>45||--budget<0||!value)return;
  if(typeof value==='string'){
   if(value.length>1200000||!value.includes('profile_pic_url')||!/^\s*[\[{]/.test(value))return;
   try{return visit(JSON.parse(value),depth+1)}catch{return}
  }
  if(typeof value!=='object')return;
  if(typeof value.username==='string'&&value.username.toLowerCase()===handle&&typeof value.profile_pic_url==='string'){
   return {url:value.profile_pic_url,title:typeof value.full_name==='string'?value.full_name.slice(0,90):''};
  }
  for(const child of Object.values(value)){
   if(budget<=0)break;
   const match=visit(child,depth+1);
   if(match)return match;
  }
 }
 for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
  if(!match[1].includes('profile_pic_url'))continue;
  // The embed wraps contextJSON in a script. Decode the quoted value only.
  const offset=match[1].indexOf('"contextJSON"');
  if(offset>=0){
   const literal=match[1].slice(offset+13).match(/^\s*:\s*("(?:[^"\\]|\\.)*")/);
   if(literal)try{
    const embedded=visit(JSON.parse(literal[1]),0);
    if(embedded)return embedded;
   }catch{}
  }
  const data=visit(match[1],0);
  if(data)return data;
 }
}
function igText(value){
 return value.replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{
  const cp=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);
  return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):'';
 }).replaceAll('&quot;','"').replaceAll('&amp;','&').replace(/\s+/g,' ').trim();
}
async function igCard(handle,embed=false){
 try{
  const r=await fetch('https://www.instagram.com/'+handle+'/'+(embed?'embed/':''),{redirect:'error',signal:AbortSignal.timeout(3500),headers:{Accept:'text/html','Accept-Language':'pt-BR,pt;q=0.9'}});
  if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))return {};
  let html='';
  const decoder=new TextDecoder();
  for await(const chunk of r.body){
   html+=decoder.decode(chunk,{stream:true});
   if(html.length>=1200000||(!embed&&html.includes('</head>')&&html.includes('og:image')&&html.includes('og:url')))break;
  }
  const tags=html.match(/<meta\s[^>]{1,5000}>/gi)||[];
  function attr(tag,key){
   const match=tag.match(new RegExp('\\s'+key+'\\s*=\\s*(["\'])(.*?)\\1','i'));
   return (match?.[2]||'').trim().replace(/&(?:amp|#38|#x26);/gi,'&');
  }
  function meta(key){
   const tag=tags.find(t=>[attr(t,'property'),attr(t,'name')].some(v=>v.toLowerCase()===key));
   return tag?attr(tag,'content'):'';
  }
  const link=html.match(/<link\s[^>]{1,5000}>/gi)?.find(t=>attr(t,'rel').toLowerCase()==='canonical');
  const href=meta('og:url')||attr(link||'','href');
  if(!embed&&href){
   const canonical=new URL(href);
   if(!['www.instagram.com','instagram.com'].includes(canonical.hostname)||canonical.pathname.toLowerCase().replace(/\/$/,'')!=='/'+handle)return {};
   const url=meta('og:image:secure_url')||meta('og:image')||meta('twitter:image');
   if(url)return {url,title:igText(meta('og:title')).split('(@')[0].trim().slice(0,90),bio:igText(meta('og:description')).split(/(?:on Instagram|no Instagram)\s*:\s*/i).slice(1).join(' ').replace(/^"|"$/g,'').slice(0,280),description:igText(meta('og:description')).split(' - ')[0].slice(0,120)};
  }
  return igPublicProfile(html,handle)||{};
 }catch{return {}}
}
async function igThumbnail(url){
 try{
  const image=new URL(url);
  if(image.protocol!=='https:'||image.port||image.username||image.password||!/\.(cdninstagram\.com|fbcdn\.net)$/.test(image.hostname)||image.pathname.includes('/rsrc.php'))return '';
  // Return a bounded inline thumbnail when the CDN disallows cross-origin embedding.
  try{
   const photo=await fetch(image.href,{redirect:'error',signal:AbortSignal.timeout(3200),headers:{Accept:'image/jpeg,image/png,image/webp'}});
   const mime=photo.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
   if(!photo.ok||!['image/jpeg','image/png','image/webp'].includes(mime))return image.href;
   const chunks=[];let size=0;
   for await(const chunk of photo.body){
    size+=chunk.length;
    if(size>350000)return image.href;
    chunks.push(chunk);
   }
   if(size)return 'data:'+mime+';base64,'+Buffer.concat(chunks).toString('base64');
  }catch{}
  return image.href;
 }catch{}
 return '';
}
async function instagramPreview(handle){
 for(const embed of [false,true]){
  const info=await igCard(handle,embed);
  if(!info.url)continue;
  const image=await igThumbnail(info.url);
  if(image)return {image,title:info.title||'',description:info.description||''};
 }
 return {image:''};
}
async function workspaceAvatar(res,u,token,b){
 const handle=String(b.handle||'').toLowerCase();
 if(!/^[a-z0-9_][a-z0-9._]{0,29}$/.test(handle)||handle.includes('..')||handle.endsWith('.'))return res.status(400).json({error:'Perfil inválido.'});
 const url=process.env.RAYUS_AUTH_URL+'/rest/v1/rayus_workspace_avatars';
 const filter='?user_id=eq.'+encodeURIComponent(u.id)+'&handle=eq.'+encodeURIComponent(handle);
 const options={headers:{apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},cache:'no-store',signal:AbortSignal.timeout(8000)};
 const accountId=u.id;
 if(b.op==='read'){
  const r=await fetch(url+filter+'&select=image,revision',options);
  if(!r.ok){
   if(r.status===404)return res.status(200).json({accountId,custom:false,readOnly:true,...await instagramPreview(handle)});
   throw Error('Avatar read failed');
  }
  const [row]=await r.json();
  return res.status(200).json({accountId,revision:row?.revision||0,custom:!!row?.image,...(row?.image?{image:row.image}:await instagramPreview(handle))});
 }
 if(b.op!=='save'||!Number.isSafeInteger(b.revision)||b.revision<0||typeof b.image!=='string'||b.image.length>24000||(b.image!==''&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(b.image)))return res.status(400).json({error:'Foto inválida.'});
 const body={image:b.image,revision:b.revision+1};
 if(!b.revision)Object.assign(body,{user_id:u.id,handle});
 const write=await fetch(url+(b.revision?filter+'&revision=eq.'+b.revision:''),{...options,method:b.revision?'PATCH':'POST',body:JSON.stringify(body)});
 if(write.status===409||(write.ok&&!(await write.json()).length))return res.status(409).json({error:'Foto alterada. Reabra a tarefa.'});
 if(!write.ok)throw Error('Avatar write failed');
 return res.status(200).json({accountId,...body,custom:!!body.image});
}

module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const action=String(req.query.action||'session'),signup=false;
 try{
  if(req.method==='GET'&&action==='session'){const u=await getUser(req,{strict:true});// The owner's entitlement is the same server-side rule as billing/status.
   // Only emit it after the strict, browser-bound session check succeeds.
   const startupAccess=u&&process.env.RAYUS_OWNER_ID===u.id?{accountId:u.id,available:true,active:true,owner:true,plan:'business'}:null;
   return res.status(200).json({user:u?info(u):null,signup,startupAccess});}
  if(req.method!=='POST'||!originOK(req)||!String(req.headers['content-type']||'').includes('application/json'))return res.status(405).json({error:'Solicitação inválida.'});
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  const securityAction=['login','signup','recover','confirm'].includes(action)?action:action==='resend'?'recover':action==='complete-link'?'confirm':['account-password','account-email','password','reset'].includes(action)?'account':null;
  if(securityAction&&!await securityProtect(req,res,securityAction,{email:b.email}))return;
  if(action==='closer-link'){
   if(!await securityProtect(req,res,'flow_public'))return;
   return res.json({used:await require('../lib/closer-access').used(b.token)});
  }
  if(action==='commercial')return await require('../lib/commercial').handle(req,res,b);
  if(action==='login'){
   if(!proof(req))return res.status(400).json({error:'Atualize a página para iniciar uma sessão segura.'});
   if(!validEmail(b.email)||typeof b.password!=='string'||!b.password||b.password.length>128)return res.status(400).json({error:'Informe e-mail e senha válidos.'});
   const r=await request('token?grant_type=password','POST',{email:b.email.trim().toLowerCase(),password:b.password});
   if(!r.ok||!r.data.user?.email_confirmed_at)return res.status(r.status===429?429:401).json({error:r.status===429?'Muitas tentativas. Aguarde alguns instantes.':r.data?.code==='email_not_confirmed' || r.data?.error_code==='email_not_confirmed'?'Confirme seu e-mail antes de entrar. Use Reenviar confirmação se não recebeu o link.':'E-mail ou senha inválidos, ou conta não confirmada. Se acabou de contratar, confirme o e-mail ou solicite a recuperação.'});
   if(String(r.data.user.email||'').toLowerCase()!==b.email.trim().toLowerCase())return res.status(401).json({error:'Identidade da conta não corresponde ao login.'});if(action==='login'&&b.closerToken&&!await require('../lib/closer-access').accept(r.data.user,b.closerToken))return res.status(403).json({error:'Convite inválido, já utilizado ou destinado a outra conta. Se já aceitou, entre pelo login normal.'});
   setSession(req,res,r.data);return res.status(200).json({user:info(r.data.user)});
  }
  if(action==='refresh'){const bind=binding(req,'refresh'),refresh=cookie(req,refreshName);if(!bind||!refresh)return res.status(401).json({error:'Entre novamente neste navegador.'});const r=await request('token?grant_type=refresh_token','POST',{refresh_token:refresh});if(r.status===429||r.status>=500||(r.ok&&!r.data.user?.id))return res.status(503).json({error:'A conexão da RAYUS está temporariamente indisponível. Tente novamente.'});if(!r.ok||!r.data.user?.email_confirmed_at||r.data.user.id!==bind.id)return res.status(401).json({error:'Sessão encerrada. Entre novamente.'});setSession(req,res,r.data);return res.status(200).json({user:info(r.data.user)});}
  if(action==='logout'){const token=cookie(req,cookieName);if(token&&binding(req,'access'))await request('logout?scope=local','POST',{},token).catch(()=>{});clearSession(res);return res.status(200).json({ok:true});}
  if(action==='resend'){
   if(!validEmail(b.email))return res.status(400).json({error:'Informe um e-mail válido.'});
   const r=await request('resend?redirect_to='+encodeURIComponent('https://rayus.space/'),'POST',{type:'signup',email:b.email.trim().toLowerCase()});
   if(r.status===429)return res.status(429).json({error:'Aguarde antes de solicitar outro e-mail.'});
   if(r.status>=500)return res.status(503).json({error:'O serviço de e-mail está temporariamente indisponível.'});
   return res.status(200).json({ok:true,message:'Se houver uma conta pendente, você receberá um link de confirmação. Confira também Spam e Lixo eletrônico.'});
  }
  if(action==='complete-link'){
   if(typeof b.access_token!=='string'||b.access_token.length>8192||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(b.access_token)||typeof b.refresh_token!=='string'||b.refresh_token.length<8||b.refresh_token.length>1024)return res.status(400).json({error:'Link inválido ou expirado.'});
   const u=await request('user','GET',null,b.access_token);
   if(!u.ok||!u.data.id||!u.data.email_confirmed_at)return res.status(401).json({error:'Link inválido ou expirado. Solicite outro.'});
   return res.status(200).json({ok:true,email:u.data.email,confirmed:true});
  }
  if(action==='signup'||action==='recover'||action==='confirm'){
   // New accounts are authorized only by an approved checkout and the database trigger.
   if(action==='confirm'){
    if(typeof b.token_hash!=='string'||!/^[a-zA-Z0-9_-]{16,256}$/.test(b.token_hash)||!['email','recovery'].includes(b.type))return res.status(400).json({error:'Link inválido.'});
    const r=await request('verify','POST',{token_hash:b.token_hash,type:b.type});if(!r.ok||!r.data.user?.email_confirmed_at)return res.status(400).json({error:'Link inválido ou expirado.'});return res.status(200).json(b.type==='recovery'?{ok:true,recovery:true,recoveryToken:r.data.access_token}:{ok:true,email:r.data.user.email,confirmed:true});
   }
   if(!validEmail(b.email))return res.status(400).json({error:'Informe um e-mail válido.'});
   if(action==='signup'&&(typeof b.password!=='string'||b.password.length<10||b.password.length>128))return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});
   if(action==='signup'&&b.closerToken){
    const email=b.email.trim().toLowerCase();
    if(!await require('../lib/closer-access').check(b.closerToken,email))return res.status(403).json({error:'Convite expirado, utilizado ou destinado a outro e-mail.'});
    const r=await request('signup?redirect_to='+encodeURIComponent('https://rayus.space/'),'POST',{email,password:b.password,data:{rayus_closer_claim:b.closerToken}});
    if(!r.ok)return res.status(400).json({error:'Não foi possível criar o acesso. Confira o convite e tente novamente.'});
    return res.json({ok:true,message:'Confirme o e-mail da Rayus e entre com a senha escolhida. Se já confirmou, faça login.'});
   }
   const claim=action==='signup'?await approvedCheckout(req,b.email.trim(),b.plan===undefined?'start':b.plan):null;if(action==='signup'&&!claim)return res.status(402).json({error:'Confirme o pagamento do seu plano antes de criar sua conta.'});
   const url='https://rayus.space/';
   const path=(action==='signup'?'signup':'recover')+'?redirect_to='+encodeURIComponent(url);
   const r=await request(path,'POST',{email:b.email.trim().toLowerCase(),...(action==='signup'?{password:b.password,data:{rayus_checkout_claim:claim.hash,...(claim.name?{display_name:claim.name}:{})}}:{})});
   if(!r.ok)return res.status(r.status===429?429:400).json({error:'Não foi possível concluir. Confira os dados e tente novamente mais tarde.'});
   return res.status(200).json({ok:true,message:'Se o e-mail estiver apto, você receberá um link da RAYUS.'});
  }
  if(action==='recovery-password'){
   if(typeof b.access_token!=='string'||b.access_token.length>8192||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(b.access_token))return res.status(401).json({error:'Link inválido ou expirado. Solicite outro link.'});
   if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});
   const u=await request('user','GET',null,b.access_token);if(!u.ok||!u.data.id||!u.data.email_confirmed_at)return res.status(401).json({error:'Link inválido ou expirado. Solicite outro link.'});
   const r=await request('user','PUT',{password:b.password},b.access_token);if(!r.ok)return res.status(400).json({error:'Não foi possível atualizar a senha. Escolha uma senha diferente ou solicite outro link.'});
   return res.status(200).json({ok:true,email:u.data.email});
  }
  if(['share-data-read','share-data-save','sales-goals','workspace-avatar','expert-profile'].includes(action)){
   const u=await getUser(req),token=cookie(req,cookieName);
   if(!u)return res.status(401).json({error:'Entre novamente.'});
   if(b.accountId!==u.id)return res.status(409).json({error:'A conta ativa mudou. Atualize a página.'});
   if(action==='expert-profile'){
    if(!process.env.RAYUS_OWNER_ID||u.id!==process.env.RAYUS_OWNER_ID)return res.status(403).json({error:'Acesso restrito.'});
    return res.status(200).json(await expertProfile(b));
   }
   if(action==='workspace-avatar')return await workspaceAvatar(res,u,token,b);
   if(action==='sales-goals')return await salesGoals(res,u,token,b);
   if(action==='share-data-read')return res.status(200).json({accountId:u.id,items:await shareDataRequest(u,token)});
   const items=validateShareItems(b.items);
   if(items===null)return res.status(400).json({error:'Confira os campos. Use até 200 informações, com até 2.048 caracteres por valor.'});
   return res.status(200).json({accountId:u.id,items:await shareDataRequest(u,token,items)});
  }
  if(['profile-read','profile-save','account-password','account-email'].includes(action)){
   const u=await getUser(req),token=cookie(req,cookieName);
   if(!u)return res.status(401).json({error:'Entre novamente.'});
   if(b.accountId!==u.id)return res.status(409).json({error:'A conta ativa mudou. Atualize a página antes de editar ou consultar o perfil.'});
   if(action==='profile-read')return res.status(200).json({profile:await profileRequest(u,token),user:info(u)});
   if(action==='profile-save'){
    if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>100||!validAvatar(b.avatar))return res.status(400).json({error:'Informe um nome válido e uma foto de até 90 KB.'});
    return res.status(200).json({profile:await profileRequest(u,token,{display_name:b.name.trim(),avatar:b.avatar}),user:info(u)});
   }
   if(typeof b.currentPassword!=='string'||!b.currentPassword||b.currentPassword.length>128)return res.status(400).json({error:'Informe sua senha atual.'});
   if(action==='account-password'&&(typeof b.password!=='string'||b.password.length<10||b.password.length>128||b.password===b.currentPassword))return res.status(400).json({error:'Escolha uma nova senha diferente, com 10 a 128 caracteres.'});
   if(action==='account-email'&&(!validEmail(b.email)||b.email.trim().toLowerCase()===u.email.toLowerCase()))return res.status(400).json({error:'Informe um novo e-mail válido.'});
   const verified=await request('token?grant_type=password','POST',{email:u.email,password:b.currentPassword});
   if(!verified.ok||verified.data.user?.id!==u.id)return res.status(verified.status===429?429:403).json({error:verified.status===429?'Muitas tentativas. Tente mais tarde.':'Senha atual incorreta.'});
   const updated=await request('user','PUT',action==='account-email'?{email:b.email.trim().toLowerCase()}:{password:b.password},verified.data.access_token);
   if(!updated.ok){await request('logout?scope=local','POST',{},verified.data.access_token).catch(()=>{});return res.status(400).json({error:action==='account-email'?'Não foi possível solicitar a troca de e-mail. Confira o endereço e tente mais tarde.':'Não foi possível alterar a senha. Escolha outra senha e tente novamente.'});}
   if(action==='account-password'){
    const fresh=await request('token?grant_type=password','POST',{email:u.email,password:b.password}).catch(()=>null);
    if(fresh?.ok&&fresh.data.user?.id===u.id){setSession(req,res,fresh.data);return res.status(200).json({ok:true});}
    return res.status(200).json({ok:true,reauth:true});
   }
   await request('logout?scope=local','POST',{},verified.data.access_token).catch(()=>{});
   return res.status(200).json({ok:true,message:'Solicitação enviada. Confirme a alteração pelos links recebidos nos e-mails atual e novo. O endereço atual continua válido até a confirmação.'});
  }
  if(action==='password'){const u=await getUser(req);if(!u)return res.status(401).json({error:'Entre novamente.'});if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});const r=await request('user','PUT',{password:b.password},cookie(req,cookieName));return res.status(r.ok?200:400).json(r.ok?{ok:true}:{error:'Não foi possível atualizar a senha.'});}
  return res.status(404).json({error:'Operação não encontrada.'});
 }catch{return res.status(503).json({error:'A conexão da RAYUS está temporariamente indisponível. Tente novamente.'});}
};
async function expertProfile(b){
 let handle=String(b.handle||'').toLowerCase();
 if(!handle&&b.website){
  // Only read the public HTTPS homepage. Pin a public IPv4 address, without redirects or cookies.
  try{
   const u=new URL(b.website);
   if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||!/^[a-z0-9.-]+\.[a-z]{2,24}$/.test(u.hostname))return {};
   const {address}=await require('node:dns').promises.lookup(u.hostname,{family:4});
   const [a,c]=address.split('.').map(Number);
   if([0,10,127].includes(a)||a>=224||a===100&&c>=64&&c<=127||a===169&&c===254||a===172&&c>=16&&c<=31||a===192&&[0,88,168].includes(c)||a===198&&[18,19,51].includes(c)||a===203&&c===0)return {};
   const html=await new Promise((resolve,reject)=>{
    const req=require('node:https').get({hostname:u.hostname,path:'/',family:4,agent:false,lookup:(_,opts,cb)=>cb(null,address,4),signal:AbortSignal.timeout(4200),headers:{Accept:'text/html'}},r=>{
     if(r.statusCode!==200||!r.headers['content-type']?.includes('text/html')){resolve('');r.destroy();return}
     let s='';r.setEncoding('utf8');r.on('error',reject);r.on('end',()=>resolve(s));
     r.on('data',part=>{s+=part;if(s.length>650000){resolve(s);r.destroy()}});
    });req.on('error',reject);
   });
   for(const m of html.matchAll(/\bhref\s*=\s*["'](?:https?:)?\/\/(?:www\.|m\.)?instagram\.com\/([a-z0-9_.]{1,30})\/?(?=["'?#])/gi)){
    if(!/^(p|reels?|stories|direct|accounts|explore|tv|share|about)$/i.test(m[1])){handle=m[1].toLowerCase();break}
   }
  }catch{return {}}
 }
 if(!/^[a-z0-9_][a-z0-9._]{0,29}$/.test(handle)||handle.includes('..')||handle.endsWith('.'))return {};
 const card=await igCard(handle);
 return {handle,title:card.title||'',bio:card.bio||''};
}


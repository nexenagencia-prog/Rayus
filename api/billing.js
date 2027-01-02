const {protect:securityProtect}=require('../lib/rayus-security');
'use strict';
// Billing is fail-closed until the operator configures credentials and completes sandbox validation.
const {getUser,originOK,cookie,complimentaryPlan}=require('../lib/rayus-auth');
const {PLANS,getPlan,isEnabled,orderPlan,annualPrice}=require('../lib/rayus-plans');
const cardVersion='card-monthly-2026-12-v1';
const directCard=o=>o.terms_version===cardVersion;
const pixIntro=o=>!directCard(o)&&(o.kind==='intro'||(o.plan==='r0'&&o.kind==='monthly'))&&!o.preference_id&&(introPixPlan(orderPlan(o).id)||(!o.guest_email&&!!o.payment_id));
const {createHmac,timingSafeEqual,createHash,randomBytes}=require('node:crypto');
const courtesyAllowed=req=>typeof req.query.invite==='string'&&req.query.invite.length<=100&&createHash('sha256').update(req.query.invite).digest('hex')==='29c465dff6a804b8d7a4c1b5f345358c80a34def03f9b3fce1142268c78ddec9';
const introPixPlan=id=>id==='start'||id==='z01'||id==='r0';
const entitlement=id=>['z01','r0'].includes(id)?'start':id;
const env=process.env,base='https://rayus.space',notification=base+'/api/billing?action=webhook';
const ready=()=>env.RAYUS_BILLING_ACTIVE==='1'&&!!env.MP_ACCESS_TOKEN&&!!env.MP_WEBHOOK_SECRET&&!!env.RAYUS_DB_SERVICE_ROLE_KEY&&!!env.RAYUS_AUTH_URL&&env.MP_ACCESS_TOKEN.startsWith('APP_USR-');
const annualAllowed=id=>['start','pro','business'].includes(id);



const cardReady=()=>ready()&&env.RAYUS_CARD_ACTIVE==='1'&&/^APP_USR-[a-zA-Z0-9-]{20,100}$/.test(env.MP_PUBLIC_KEY||'');
const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s||'');
const pid=s=>/^\d{1,30}$/.test(String(s||''));
async function jsonFetch(url,headers,method='GET',body){const r=await fetch(url,{method,headers:{...headers,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000),...(body!==undefined?{body:JSON.stringify(body)}:{})});const v=await r.json().catch(()=>null);if(!r.ok){const e=Error('Serviço de pagamento indisponível.');e.status=r.status;throw e;}return v;}
async function db(query='',method='GET',body){const key=env.RAYUS_DB_SERVICE_ROLE_KEY;return jsonFetch(env.RAYUS_AUTH_URL+'/rest/v1/rayus_billing_orders'+query,{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),Prefer:'return=representation'},method,body);}
async function mp(path,method='GET',body,key){return jsonFetch('https://api.mercadopago.com'+path,{Authorization:'Bearer '+env.MP_ACCESS_TOKEN,...(key?{'X-Idempotency-Key':key}:{})},method,body);}
let sellerCache=null;async function sellerId(){if(sellerCache&&sellerCache.until>Date.now())return sellerCache.id;const u=await jsonFetch('https://api.mercadopago.com/users/me',{Authorization:'Bearer '+env.MP_ACCESS_TOKEN});const id=String(u?.id||'');if(!pid(id)||u.site_id!=='MLB'||(env.MP_COLLECTOR_ID&&id!==env.MP_COLLECTOR_ID)||u.tags?.includes('test_user'))throw Error('Conta recebedora inválida.');sellerCache={id,until:Date.now()+300000};return id;}
const byId=async id=>(await db('?id=eq.'+id))[0];
const orders=async id=>db('?user_id=eq.'+id+'&order=created_at.desc');
const update=async(id,data,guard='')=>(await db('?id=eq.'+id+guard,'PATCH',data))[0];
const now=()=>Date.now();
const active=o=>o.state==='approved'&&Date.parse(o.active_until)>now();
const endDate=(start,days)=>new Date(start+days*86400000).toISOString();
function nextMonth(at){const d=new Date(at),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString();}
const accessEnd=(o,at)=>o.plan==='r0'?endDate(at,30):o.kind==='annual'?endDate(at,365):o.kind==='monthly'||(!introPixPlan(o.plan)&&['monthly-2026-12-v1',cardVersion].includes(o.terms_version))?nextMonth(at):endDate(at,30);
async function validPayment(p,o){
 return p&&pid(p.id)&&String(p.external_reference)===o.id&&String(p.collector_id)===await sellerId()&&p.currency_id==='BRL'&&Math.round(Number(p.transaction_amount)*100)===o.amount_cents&&p.live_mode===true&&(!pixIntro(o)||p.payment_method_id==='pix')&&(!directCard(o)||p.payment_type_id==='credit_card');
}
async function reconcile(p){
 if(!uuid(p?.external_reference))return null;const o=await byId(p.external_reference);if(!o||!await validPayment(p,o))return null;
 if(o.payment_id&&String(p.id)!==o.payment_id)return o;
 const refunded=Number(p.transaction_amount_refunded||0)>0||['refunded','charged_back'].includes(p.status);
 if(refunded&&o.payment_id){
  const dates=(Array.isArray(p.refunds)?p.refunds:[]).filter(x=>x.status==='approved').map(x=>Date.parse(x.date_created)).filter(Number.isFinite);
  const at=dates.length?Math.min(...dates):NaN;
  return await update(o.id,{state:'refunded',...(Number.isFinite(at)&&(!o.reversed_at||at<Date.parse(o.reversed_at))?{reversed_at:new Date(at).toISOString()}:{})})||o;
 }
 if(['refunded','approved'].includes(o.state))return o;
 if(p.status==='approved'&&!refunded){const at=Date.parse(p.date_approved);if(!Number.isFinite(at)||at>now()+60000)throw Error('Confirmação de pagamento inválida.');
  return await update(o.id,{state:'approved',payment_id:String(p.id),approved_at:new Date(at).toISOString(),active_until:accessEnd(o,at)},'&approved_at=is.null&state=in.(creating,pending,rejected)')||await byId(o.id);
 }
 if(pixIntro(o)||directCard(o)){const state=p.status==='cancelled'?'cancelled':p.status==='rejected'?'rejected':'pending';return await update(o.id,{state,payment_id:String(p.id)},'&approved_at=is.null')||o;}
 return o;
}
function signed(req){const id=String(req.query['data.id']||''),rid=String(req.headers['x-request-id']||'');if(!pid(id)||!rid||rid.length>200)return false;const pairs=Object.fromEntries(String(req.headers['x-signature']||'').split(',').map(x=>x.trim().split('=')));if(!/^\d+$/.test(pairs.ts||'')||!/^[a-f0-9]{64}$/i.test(pairs.v1||''))return false;const h=createHmac('sha256',env.MP_WEBHOOK_SECRET).update('id:'+id+';request-id:'+rid+';ts:'+pairs.ts+';').digest();return timingSafeEqual(h,Buffer.from(pairs.v1,'hex'));}
function safeCheckout(s){try{const u=new URL(s);return u.protocol==='https:'&&['www.mercadopago.com.br','mercadopago.com.br','www.mercadopago.com'].includes(u.hostname)?u.href:null}catch{return null}}
async function view(o,p){const out={id:o.id,deal:o.deal_id||null,kind:o.kind,plan:orderPlan(o).id,state:o.state,activeUntil:o.active_until||null,amountCents:o.amount_cents};if(!pixIntro(o)&&o.state==='pending'&&orderPlan(o).id!=='start')out.checkoutUrl=safeCheckout(o.checkout_url);if(orderPlan(o).id==='start'&&o.preference_id&&o.state==='pending')out.legacyCheckout=true;if(directCard(o)&&o.state==='pending'&&p&&await validPayment(p,o)&&p.status_detail==='pending_challenge'&&typeof p.three_ds_info?.external_resource_url==='string'&&p.three_ds_info.external_resource_url.startsWith('https://')&&typeof p.three_ds_info?.creq==='string'){out.challenge={paymentId:String(p.id),externalResourceURL:p.three_ds_info.external_resource_url,creq:p.three_ds_info.creq};}if(pixIntro(o)&&o.state==='pending'&&p&&await validPayment(p,o)){const tx=p.point_of_interaction?.transaction_data||{};if(typeof tx.qr_code==='string'&&tx.qr_code.length<2000)out.pix=tx.qr_code;if(typeof tx.qr_code_base64==='string'&&tx.qr_code_base64.length<500000&&/^[A-Za-z0-9+/=]+$/.test(tx.qr_code_base64))out.qr=tx.qr_code_base64;out.expires=p.date_of_expiration||null;}return out;}
async function refreshOrder(o){if(o.payment_id){const p=await mp('/v1/payments/'+o.payment_id);return {o:await reconcile(p)||o,p};}if(['creating','pending'].includes(o.state)){const s=await mp('/v1/payments/search?external_reference='+encodeURIComponent(o.id)+'&sort=date_created&criteria=desc&limit=20');for(const item of s.results||[]){if(pid(item.id)&&(pixIntro(o)||directCard(o)||item.status==='approved')){const p=await mp('/v1/payments/'+item.id);const r=await reconcile(p);if(r&&(pixIntro(o)||directCard(o)||r.state==='approved'))return{o:r,p};}}}return{o,p:null};}
const guestCookie='__Host-rayus-purchase';
const planCookie=(plan,kind='intro')=>guestCookie+'-'+plan+(kind==='annual'?'-annual':'');
const validToken=t=>/^[a-f0-9]{64}$/.test(t||'');
const hashToken=t=>createHash('sha256').update(t).digest('hex');
const freshToken=()=>randomBytes(32).toString('hex');
function setPlanCookie(res,plan,token,kind='intro'){res.setHeader('Set-Cookie',planCookie(plan,kind)+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');}
async function guestOrder(req,plan,kind='intro'){
 const scoped=cookie(req,planCookie(plan,kind));
 const tokens=kind==='annual'||plan==='z01'||plan==='r0'||(plan==='start'&&validToken(scoped))?[scoped]:[scoped,cookie(req,guestCookie)];
 for(const token of tokens){
  if(!validToken(token))continue;
  const h=hashToken(token);
  const o=(await db('?guest_claim_hash=eq.'+h+'&plan=eq.'+plan+'&kind=eq.'+kind+'&user_id=is.null&limit=1'))[0];
  if(o&&orderPlan(o).id===plan)return o;
 }
 return null;
}
async function expiredLegacyStart(o){
 if(!o||orderPlan(o).id!=='start'||o.kind!=='intro'||o.state!=='pending'||!o.preference_id||o.payment_id||o.approved_at)return false;
 if(!/^[a-zA-Z0-9_-]{1,180}$/.test(String(o.preference_id)))return false;
 const pref=await mp('/checkout/preferences/'+encodeURIComponent(o.preference_id));
 const expiry=Date.parse(pref.expiration_date_to);
 if(pref.expires!==true||String(pref.external_reference)!==o.id||!Number.isFinite(expiry)||expiry>=now())return false;
 const payments=await mp('/v1/payments/search?external_reference='+encodeURIComponent(o.id)+'&limit=20');
 return Array.isArray(payments.results)&&payments.results.length===0&&Number(payments.paging?.total)===0;
}
async function retryableGuestStart(o){
 if(!o||!(introPixPlan(orderPlan(o).id)||(['pro','business'].includes(o.plan)&&['intro','annual'].includes(o.kind)))||!(['intro','annual'].includes(o.kind)||(o.plan==='r0'&&o.kind==='monthly'))||o.approved_at||o.state==='approved'||o.state==='refunded')return false;
 if(await expiredLegacyStart(o))return true;
 if(!o.payment_id||(!pixIntro(o)&&!directCard(o)))return false;
 const p=await mp('/v1/payments/'+o.payment_id);
 if(!await validPayment(p,o)||String(p.id)!==String(o.payment_id)||!['cancelled','rejected'].includes(p.status)||p.date_approved||Number(p.transaction_amount_refunded||0)>0)return false;
 const next=await reconcile(p);
 return !!next&&!next.approved_at&&['cancelled','rejected'].includes(next.state);
}
async function guestView(o){if(!o)return {available:true};const r=await refreshOrder(o);return {available:true,order:await view(r.o,r.p),email:r.o.guest_email,approved:active(r.o)};}
function validCPF(number){if(!/^\d{11}$/.test(number)||/^(\d)\1{10}$/.test(number))return false;for(let length=9;length<=10;length++){let sum=0;for(let i=0;i<length;i++)sum+=Number(number[i])*(length+1-i);const digit=(sum*10)%11;if(Number(number[length])!==(digit===10?0:digit))return false;}return true;}
function guestBuyer(data){const fullName=typeof data.fullName==='string'?data.fullName.trim().replace(/\s+/g,' '):'',phone=typeof data.whatsapp==='string'?data.whatsapp.replace(/\D/g,''):'';const parts=fullName.split(' ');if(fullName.length>120||parts.length<2||!parts.every(p=>/[\p{L}]/u.test(p))||/[\p{Cc}<>]/u.test(fullName)||!(/^[1-9]\d9\d{8}$/.test(phone)))return null;return {first_name:parts[0],last_name:parts.slice(1).join(' '),phone:{area_code:phone.slice(0,2),number:phone.slice(2)}};}
async function makeGuestPix(o,number,buyer){const p=await mp('/v1/payments','POST',{transaction_amount:o.amount_cents/100,description:'RAYUS '+orderPlan(o).name+' - 30 dias',payment_method_id:'pix',external_reference:o.id,notification_url:notification,payer:{email:o.guest_email,first_name:buyer.first_name,last_name:buyer.last_name,identification:{type:'CPF',number}},additional_info:{payer:buyer},date_of_expiration:endDate(Date.parse(o.created_at),1)},o.id);const next=await reconcile(p);if(!next)throw Error('Não foi possível validar a cobrança.');return next;}
async function validateCard(data,max){if(!data||typeof data!=='object')return null;const token=String(data.token||''),method=String(data.payment_method_id||''),issuer=String(data.issuer_id||''),installments=Number(data.installments),type=String(data.payer?.identification?.type||''),number=String(data.payer?.identification?.number||'').replace(/\D/g,'');
 if(!/^[a-zA-Z0-9_-]{16,256}$/.test(token)||!/^[a-zA-Z0-9_-]{1,40}$/.test(method)||!Number.isInteger(installments)||installments<1||installments>max||!['CPF','CNPJ'].includes(type)||number.length!==(type==='CPF'?11:14)||issuer&&!/^\d{1,20}$/.test(issuer))return null;
 const methods=await mp('/v1/payment_methods');if(!Array.isArray(methods)||!methods.some(m=>m.id===method&&m.payment_type_id==='credit_card'&&m.status==='active'))return null;
 return {token,payment_method_id:method,installments,...(issuer?{issuer_id:Number(issuer)}:{}),identification:{type,number}};}
async function makeCardPayment(o,card,email){const {identification,...payment}=card;const p=await mp('/v1/payments','POST',{...payment,transaction_amount:o.amount_cents/100,description:'RAYUS '+(orderPlan(o).name+(o.kind==='annual'?' - assinatura anual':' - mensalidade')),statement_descriptor:'RAYUS',external_reference:o.id,notification_url:notification,payer:{email,identification},three_d_secure_mode:'optional'},o.id);
 const next=await reconcile(p);if(!next)throw Error('Pagamento não conciliado.');return {o:next,p};}
async function makeGuestPreference(o){const p=await mp('/checkout/preferences','POST',{items:[{id:'rayus-'+orderPlan(o).id+'-intro',title:'RAYUS '+orderPlan(o).name+(o.plan==='start'?' - 30 dias':' - mensalidade'),currency_id:'BRL',quantity:1,unit_price:o.amount_cents/100}],payer:{email:o.guest_email},external_reference:o.id,notification_url:notification,back_urls:{success:base+'/purchase.html?plan='+orderPlan(o).id+'&return=success',pending:base+'/purchase.html?plan='+orderPlan(o).id+'&return=pending',failure:base+'/purchase.html?plan='+orderPlan(o).id+'&return=failure'},auto_return:'approved',payment_methods:{installments:1,excluded_payment_types:[{id:'ticket'},{id:'debit_card'},{id:'prepaid_card'}]},expires:true,expiration_date_from:new Date().toISOString(),expiration_date_to:endDate(now(),1)});const url=safeCheckout(p.init_point);if(!url||!p.id)throw Error('Checkout indisponível.');return await update(o.id,{state:'pending',preference_id:String(p.id),checkout_url:url},'&state=eq.creating')||await byId(o.id);}

module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private,no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const action=String(req.query.action||'status');
 try{
  if(action==='order-mail'){
   if(req.method!=='POST'||!uuid(req.body?.lease))return res.status(400).end();
   await require('../lib/order-mail').deliver(req.body.lease,req.body.check===true);
   return res.status(204).end();
  }
  if(action==='redeem-order'){
   if(!ready()||req.method!=='POST'||!originOK(req)||!String(req.headers['content-type']||'').includes('application/json')||typeof req.body?.token!=='string'||!validToken(req.body.token))return res.status(400).end();
   if(!await securityProtect(req,res,'billing_create'))return;
   const token=freshToken();
   const order=await require('../lib/order-mail').rpc('redeem',{p_hash:hashToken(req.body.token),p_cookie_hash:hashToken(token)});
   if(!order)return res.status(410).end();
   setPlanCookie(res,order.plan,token,order.kind);
   return res.status(200).json(order);
  }
  if(action==='health'&&req.method==='GET'){if(!await securityProtect(req,res,'billing_health'))return;const configured=!!env.MP_ACCESS_TOKEN&&!!env.MP_WEBHOOK_SECRET&&!!env.RAYUS_DB_SERVICE_ROLE_KEY&&!!env.RAYUS_AUTH_URL;let database=false,merchant=false;if(configured){await Promise.all([db('?select=id&limit=0').then(()=>{database=true}).catch(()=>{}),sellerId().then(()=>{merchant=true}).catch(()=>{})]);}return res.status(database&&merchant?200:503).json({configured,database,merchant,active:ready(),enforced:env.RAYUS_BILLING_ENFORCE==='1'});}
  if(action==='webhook'){if(req.method!=='POST'||!ready())return res.status(503).end();if(!signed(req))return res.status(401).end();if(req.body?.type&&req.body.type!=='payment')return res.status(200).end();const p=await mp('/v1/payments/'+String(req.query['data.id']));await reconcile(p);return res.status(200).end();}
  if(action==='card-config'&&req.method==='GET')return res.status(200).json({enabled:cardReady(),...(cardReady()?{publicKey:env.MP_PUBLIC_KEY}:{})});
  if(action==='plans'&&req.method==='GET')return res.status(200).json({plans:Object.values(PLANS).filter(p=>p.id!=='z01'||(req.query.plan==='z01'&&courtesyAllowed(req))).map(p=>({...p,annual:annualAllowed(p.id)?p.annual:null,enabled:ready()&&(isEnabled(p.id)||p.id==='z01'),annualEnabled:annualAllowed(p.id)&&cardReady()}))});
  if(action==='voucher-quote'&&req.method==='POST'&&originOK(req)&&String(req.headers['content-type']||'').includes('application/json')){
   if(!await securityProtect(req,res,'billing_voucher'))return;
   if(!cardReady())return res.status(503).json({error:'Validação temporariamente indisponível.'});
   const data=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
   return res.status(200).json({valid:false});
  }
  if(action==='guest-status'&&req.method==='GET'){
   if(!ready())return res.status(503).json({error:'Checkout temporariamente indisponível.'});
   const plan=getPlan(req.query.plan===undefined?'start':req.query.plan);
   const kind=req.query.period==='annual'?'annual':plan?.id==='r0'?'monthly':'intro';
   if(!plan||(plan.id==='z01'&&!courtesyAllowed(req))||(kind==='annual'&&!['start','pro','business'].includes(plan.id)))return res.status(400).json({error:'Plano inválido.'});
   const scoped=cookie(req,planCookie(plan.id,kind));
   if(plan.id==='start'&&req.query.entry==='1'){
    const legacy=kind==='intro'?cookie(req,guestCookie):null;
    if(!validToken(scoped))setPlanCookie(res,plan.id,validToken(legacy)?legacy:freshToken(),kind);
    return res.status(200).json({available:true});
   }
   const o=await guestOrder(req,plan.id,kind);
   if(plan.id==='start'&&await expiredLegacyStart(o)){setPlanCookie(res,plan.id,freshToken(),kind);return res.status(200).json({available:true});}
   if(plan.id==='r0'&&o&&o.state==='approved'&&!active(o)){setPlanCookie(res,plan.id,freshToken(),kind);return res.status(200).json({available:true});}
   if(!o&&!validToken(scoped))setPlanCookie(res,plan.id,freshToken(),kind);
   return res.status(200).json(await guestView(o));
  }
  if(action==='guest-create'&&req.method==='POST'&&originOK(req)&&String(req.headers['content-type']||'').includes('application/json')){
   if(!await securityProtect(req,res,'billing_create'))return;
   if(!ready())return res.status(503).json({error:'Checkout temporariamente indisponível.'});
   const data=typeof req.body==='string'?JSON.parse(req.body):req.body||{},email=String(data.email||'').trim().toLowerCase();
   if(email.length>254||!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email)||data.accepted!==true)return res.status(400).json({error:'Informe seu e-mail e aceite as condições.'});
   const chosen=getPlan(data.plan===undefined?'start':data.plan),number=String(data.document||'').replace(/\D/g,'');const kind=data.period==='annual'?'annual':chosen?.id==='r0'?'monthly':'intro',annual=kind==='annual';
   if(!chosen||!(annual?annualAllowed(chosen.id):isEnabled(chosen.id)||(chosen.id==='z01'&&courtesyAllowed(req))))return res.status(400).json({error:'Plano ainda não disponível para contratação.'});

   if(data.voucher)return res.status(400).json({error:'Os preços já são finais. Atualize a página.'});
   const payable=(annual?chosen.annual:chosen.monthly);
   if((data.voucher&&data.expectedAmountCents!==payable)||(data.expectedAmountCents!==undefined&&data.expectedAmountCents!==payable))return res.status(409).json({error:'O preço mudou. Atualize a página antes de pagar.'});
   const wantsCard=data.card!==undefined;
   if(annual&&(!cardReady()||!wantsCard))return res.status(400).json({error:'Cartão integrado temporariamente indisponível para este plano.'});
   if(wantsCard&&(!cardReady()||(introPixPlan(chosen.id)&&!annual)))return res.status(400).json({error:'Pagamento integrado indisponível para este plano.'});
   const purchaseBuyer=guestBuyer(data);if(introPixPlan(chosen.id)&&!annual&&!validCPF(number))return res.status(400).json({error:'Informe um CPF válido para gerar o Pix.'});if((annual||introPixPlan(chosen.id))&&!purchaseBuyer)return res.status(400).json({error:'Informe seu nome completo e WhatsApp com DDD.'});
   const buyer=await getUser(req);if(buyer&&String(buyer.email||'').toLowerCase()===email){if(complimentaryPlan(buyer))return res.status(409).json({error:'Esta conta possui acesso cortesia ativo.'});const current=await orders(buyer.id);if(current.some(active))return res.status(409).json({error:'Já existe um plano pago ativo neste e-mail. Para evitar cobrança duplicada, aguarde o vencimento ou solicite uma mudança de plano ao suporte.'});if(!annual&&chosen.id!=='r0'&&introPixPlan(chosen.id)&&current.some(v=>v.kind==='intro'&&v.approved_at))return res.status(409).json({error:'O acesso inicial R-1 já foi utilizado nesta conta. Consulte a renovação na sua conta ou escolha o R-2.'});}
   let o=await guestOrder(req,chosen.id,kind);
   let token=cookie(req,planCookie(chosen.id,kind));
   if(o&&await retryableGuestStart(o)){
    const previous=validToken(token)?token:chosen.id==='start'&&kind==='intro'?cookie(req,guestCookie):null;
    if(!validToken(previous))return res.status(409).json({error:'Atualize esta página antes de iniciar o pagamento.'});
    token=createHmac('sha256',env.MP_WEBHOOK_SECRET).update('guest-'+chosen.id+'-retry:'+o.id+':'+previous).digest('hex');
    setPlanCookie(res,chosen.id,token,kind);
    o=(await db('?guest_claim_hash=eq.'+hashToken(token)+'&plan=eq.'+chosen.id+'&kind=eq.'+kind+'&user_id=is.null&limit=1'))[0]||null;
   }
   if(data.deal&&(!uuid(data.deal)||typeof data.deal!=='string'||(o&&o.deal_id!==data.deal)))return res.status(409).json({error:'Indicação inválida ou pedido anterior. Confira o link e abra em janela privativa.'});
   if(o){if(o.guest_email!==email)return res.status(409).json({error:'Já existe uma contratação em andamento neste navegador. Para contratar com outro e-mail, abra o link em uma janela privativa.'});return res.status(200).json(await guestView(o));}
   if(!validToken(token))return res.status(409).json({error:'Atualize esta página antes de iniciar o pagamento.'});
   const card=wantsCard?await validateCard(data.card,annual?12:1):null;if(wantsCard&&!card)return res.status(400).json({error:'Confira os dados do cartão e tente novamente.'});
   await sellerId();if(chosen.id==='z01'){const methods=await mp('/v1/payment_methods');const method=Array.isArray(methods)?methods.find(m=>m.id==='pix'):null;if(!method||method.status!=='active'||(Number.isFinite(Number(method.min_allowed_amount))&&Number(method.min_allowed_amount)>0.01))return res.status(409).json({error:'O Mercado Pago não disponibilizou Pix de R$ 0,01 para esta conta. Nenhuma cobrança foi criada.'});}const hash=hashToken(token);
   try{o=(await db('','POST',{kind,plan:chosen.id,amount_cents:payable,terms_version:wantsCard?cardVersion:'monthly-2026-12-v1',guest_email:email,guest_full_name:purchaseBuyer?[purchaseBuyer.first_name,purchaseBuyer.last_name].join(' ').slice(0,120):null,guest_claim_hash:hash,...(data.deal?{deal_id:data.deal}:{})}))[0];}catch(e){if(e.status===409){o=(await db('?guest_claim_hash=eq.'+hash+'&plan=eq.'+chosen.id+'&kind=eq.'+kind+'&user_id=is.null&limit=1'))[0];if(o&&o.guest_email===email&&(!data.deal||o.deal_id===data.deal))return res.status(200).json(await guestView(o));return res.status(409).json({error:'Já existe um pedido em processamento. Verifique novamente.'});}throw e;}
   if(!o||!uuid(o.id))throw Error('Pedido inválido.');
   if(card){const r=await makeCardPayment(o,card,email);return res.status(200).json({available:true,order:await view(r.o,r.p),email,approved:active(r.o)});}
   o=pixIntro(o)?await makeGuestPix(o,number,purchaseBuyer):await makeGuestPreference(o);return res.status(200).json(await guestView(o));
  }
  const user=await getUser(req);if(!user)return res.status(401).json({error:'Entre na sua conta RAYUS.'});
  if(action==='status'&&req.method==='GET'){
   if(env.RAYUS_OWNER_ID===user.id)return res.status(200).json({available:true,active:true,owner:true,plan:'business',activeUntil:null});
   const adminRole=await require('../lib/rayus-admin').role(user.id).catch(()=>null);if(adminRole==='support')return res.status(200).json({available:true,active:true,owner:false,plan:'support',activeUntil:null});
   const closer=await require('../lib/closer-access').enabled(user).catch(()=>null);
   if(closer){
    const paid=(await orders(user.id)).filter(active).sort((a,b)=>Date.parse(b.active_until)-Date.parse(a.active_until))[0];
    return res.status(200).json({available:true,active:true,owner:false,closer:true,plan:complimentaryPlan(user)||(paid?entitlement(orderPlan(paid).id):'start'),activeUntil:paid?.active_until||null,canRenew:false,current:null});
   }
   const grant=complimentaryPlan(user);if(grant)return res.status(200).json({available:true,active:true,activeUntil:null,plan:grant,complimentary:true,annualAmountCents:null,next:null,canRenew:false,current:null,owner:false});
   if(!ready())return res.status(200).json({available:false,active:false});
   const existing=await orders(user.id);if(!existing.some(active)){const prior=existing.some(o=>o.kind==='intro'&&o.approved_at),candidates=[];for(const plan of Object.keys(PLANS)){if(prior&&plan==='start')continue;const guest=await guestOrder(req,plan,plan==='r0'?'monthly':'intro');if(guest&&guest.guest_email===user.email.toLowerCase()){const r=await refreshOrder(guest);if(active(r.o))candidates.push(r.o);}}for(const plan of ['start','pro','business']){const annualGuest=await guestOrder(req,plan,'annual');if(annualGuest&&annualGuest.guest_email===user.email.toLowerCase()){const r=await refreshOrder(annualGuest);if(active(r.o))candidates.push(r.o);}}if(candidates.length===1)await update(candidates[0].id,{user_id:user.id,guest_claim_hash:null,...(prior&&candidates[0].kind==='intro'?{kind:'monthly'}:{})},'&user_id=is.null');}
   let rows=await orders(user.id);const pending=rows.find(o=>['creating','pending'].includes(o.state));let current=null;if(pending){const r=await refreshOrder(pending);current=await view(r.o,r.p);rows=rows.map(o=>o.id===r.o.id?r.o:o);}
   const paid=rows.filter(active).sort((a,b)=>Date.parse(b.active_until)-Date.parse(a.active_until))[0],intro=rows.find(o=>o.kind==='intro'&&o.approved_at),last=rows.filter(o=>o.state==='approved'&&o.approved_at).sort((a,b)=>Date.parse(b.approved_at)-Date.parse(a.approved_at))[0],plan=entitlement(orderPlan(paid||last||intro).id);
   if(!paid&&closer===null)return res.status(503).json({available:false});
   return res.status(200).json({available:true,active:!!paid,activeUntil:paid?.active_until||null,plan,annualAmountCents:plan==='start'?(intro&&intro.plan!=='z01'?annualPrice(intro):PLANS.start.annual):null,next:current?.kind||(plan!=='start'?'monthly':intro?'annual':'intro'),canRenew:plan==='start'&&!!intro&&!paid&&intro.state==='approved',current,owner:env.RAYUS_OWNER_ID===user.id});
  }
  if(action!=='create'||req.method!=='POST'||!originOK(req)||!String(req.headers['content-type']||'').includes('application/json'))return res.status(405).json({error:'Solicitação inválida.'});
  if(!await securityProtect(req,res,'billing_create'))return;
  if(complimentaryPlan(user))return res.status(409).json({error:'Esta conta possui acesso cortesia ativo.'});
  if(!ready())return res.status(503).json({error:'Checkout em configuração. Nenhuma cobrança foi criada.'});
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{},kind=b.kind;if(!['intro','annual','monthly'].includes(kind)||b.accepted!==true)return res.status(400).json({error:'Revise e aceite as condições de contratação.'});
  await sellerId();const rows=await orders(user.id),intro=rows.find(o=>o.kind==='intro'&&o.approved_at);
  if(rows.some(active)||kind==='intro'&&intro||kind==='annual'&&(!intro||!introPixPlan(intro.plan)||intro.state!=='approved'||Date.parse(intro.active_until)>now()))return res.status(409).json({error:'Esta contratação não está disponível para sua conta neste momento.'});
  const chosen=kind==='annual'?(intro?.plan==='z01'?PLANS.start:orderPlan(intro)):getPlan(b.plan===undefined?'start':b.plan);if(!chosen||chosen.id==='r0'||!isEnabled(chosen.id)||(kind==='monthly'&&chosen.id==='start')||(kind==='intro'&&chosen.id!=='start'))return res.status(400).json({error:'Plano ainda não disponível para contratação.'});
  const previous=rows.find(o=>['creating','pending'].includes(o.state));if(previous){if(orderPlan(previous).id!==chosen.id||previous.kind!==kind)return res.status(409).json({error:'Existe um pedido pendente de outro plano. Confira a contratação na sua conta.'});const r=await refreshOrder(previous);return res.status(200).json(await view(r.o,r.p));}
  const number=String(b.document||'').replace(/\D/g,'');if(kind==='intro'&&chosen.id==='start'&&![11,14].includes(number.length))return res.status(400).json({error:'Informe CPF ou CNPJ válido para o Pix.'});
  const wantsCard=b.card!==undefined;if(wantsCard&&(!cardReady()||(kind==='intro'&&chosen.id==='start')))return res.status(400).json({error:'Pagamento integrado indisponível para este plano.'});const card=wantsCard?await validateCard(b.card,kind==='annual'?12:1):null;if(wantsCard&&!card)return res.status(400).json({error:'Confira os dados do cartão e tente novamente.'});
  if(b.voucher)return res.status(400).json({error:'Voucher inválido.'});const cents=kind==='annual'?(intro?.plan==='z01'?PLANS.start.annual:annualPrice(intro)):(chosen.monthly);if(b.expectedAmountCents!==undefined&&b.expectedAmountCents!==cents)return res.status(409).json({error:'O preço mudou. Confira o valor antes de pagar.'});if(chosen.id==='pro'&&b.expectedAmountCents!==cents)return res.status(409).json({error:'Confirme o valor atualizado antes de pagar.'});let o;
  try{o=(await db('','POST',{user_id:user.id,kind,plan:chosen.id,amount_cents:cents,terms_version:wantsCard?cardVersion:'monthly-2026-12-v1'}))[0];}catch(e){if(e.status===409)return res.status(409).json({error:'Já existe uma cobrança em processamento. Atualize a página.'});throw e;}
  if(!o||!uuid(o.id))throw Error('Pedido inválido.');
  if(card){const r=await makeCardPayment(o,card,user.email);return res.status(200).json(await view(r.o,r.p));}
  if(kind==='intro'&&chosen.id==='start'){
   const p=await mp('/v1/payments','POST',{transaction_amount:o.amount_cents/100,description:'RAYUS '+orderPlan(o).name+' - 30 dias',payment_method_id:'pix',external_reference:o.id,notification_url:notification,payer:{email:user.email,identification:{type:number.length===11?'CPF':'CNPJ',number}},date_of_expiration:endDate(now(),1)},o.id);
   const next=await reconcile(p);if(!next)throw Error('Não foi possível validar a cobrança.');return res.status(200).json(await view(next,p));
  }
  const p=await mp('/checkout/preferences','POST',{items:[{id:'rayus-'+orderPlan(o).id+'-'+kind,title:'RAYUS '+orderPlan(o).name+(kind==='annual'?' - 12 meses de acesso':kind==='monthly'?' - mensalidade':' - 30 dias'),currency_id:'BRL',quantity:1,unit_price:o.amount_cents/100}],payer:{email:user.email},external_reference:o.id,notification_url:notification,back_urls:{success:base+'/checkout.html?plan='+chosen.id+'&return=success',pending:base+'/checkout.html?plan='+chosen.id+'&return=pending',failure:base+'/checkout.html?plan='+chosen.id+'&return=failure'},auto_return:'approved',payment_methods:{installments:kind==='annual'?12:1,excluded_payment_types:[{id:'ticket'},{id:'bank_transfer'},{id:'debit_card'},{id:'prepaid_card'}]},expires:true,expiration_date_from:new Date().toISOString(),expiration_date_to:endDate(now(),1)});
  const url=safeCheckout(p.init_point);if(!url||!p.id)throw Error('Checkout indisponível.');o=await update(o.id,{state:'pending',preference_id:String(p.id),checkout_url:url},'&state=eq.creating')||await byId(o.id);return res.status(200).json(await view(o));
 }catch{return res.status(503).json({error:'Não foi possível concluir. Se já iniciou uma cobrança, consulte o status antes de tentar novamente.'});}
};

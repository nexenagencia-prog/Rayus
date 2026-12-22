'use strict';
const {createHmac}=require('node:crypto');
const {PLANS}=require('./rayus-plans');
const labels=['lp_view','hero_cta_click','demo_play','guide_start','guide_complete','guide_suggestion_click','preview_search','signup_start','plan_click','checkout_start','faq_open','support_click'];
const safe=v=>typeof v==='string'&&/^[\p{L} ,.'’_?/-]{1,85}$/u.test(v)&&!v.includes('://');
function clean(data={}){
 const result={};
 if(typeof data?.visita==='string'&&/^[a-f0-9-]{36}$/.test(data.visita))result.visita=data.visita;
 for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','origem','posicao','tipo','profissao','segmento','cidade','nicho','plano','pergunta','canal']){
  const v=data?.[k];
  if(typeof v==='string'&&(safe(v)||(['plano','pergunta'].includes(k)&&/^[\p{L} 12,?]{1,85}$/u.test(String(v||'')))||
    (k.startsWith('utm_')&&typeof v==='string'&&/^[\w.-]{1,60}$/.test(v)&&!/[0-9]{6}/.test(v))))result[k]=v;
 }
 for(const k of ['resultados','quantidade','valor'])if(Number.isSafeInteger(data?.[k])&&data[k]>=0)result[k]=data[k];
 return result;
}
async function rpc(args){
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY;
 const r=await fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/rpc/rayus_lp',{
  method:'POST',headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json'},
  body:JSON.stringify(args),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('Storage');
 return r.json();
}
async function landing(req,res,search){
 res.setHeader('Cache-Control','no-store');
 const origin=req.headers.origin;
 if(!['https://lp.rayus.space','https://rayus.space',process.env.RAYUS_LP_PREVIEW_ORIGIN].filter(Boolean).includes(origin))return res.status(403).end();
 res.setHeader('Access-Control-Allow-Origin',origin);
 res.setHeader('Vary','Origin');
 const fail=status=>res.status(status).json({ok:false});
 if(req.method!=='POST')return fail(405);
 if(Number(req.headers['content-length'])>4096)return fail(413);
 try{
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!b||JSON.stringify(b).length>4096)return fail(400);
  const mode=b.mode;
  if(mode==='plans')return res.status(200).json(['start','business'].map(id=>PLANS[id]));
  if(!['preview','wait','event'].includes(mode))return fail(400);
  const ip=req.headers['x-vercel-forwarded-for']||req.socket.remoteAddress;
  const hash=createHmac('sha256',process.env.RAYUS_DB_SERVICE_ROLE_KEY).update(String(ip)).digest('hex');
  const args={bucket:hash,operation:mode,payload:{}};
  if(mode==='event'){
   if(!labels.includes(b.name)||typeof b.id!=='string'||!/^([0-9a-f-]{36})$/.test(b.id))return fail(400);
   args.payload={id:b.id,name:b.name,data:clean(b.data)};
  }else if(mode==='wait'){
   if(b.accept!==true||typeof b.email!=='string'||b.email.length>254||!/^([^\s@<>]+)@[^\s@<>]+\.[^\s@<>]+$/.test(b.email))return fail(400);
   args.payload={email:b.email.toLowerCase(),data:b.analytics===true?clean(b.data):null};
  }else if(!safe(b.city)||!safe(b.niche)||!b.city.trim()||!b.niche.trim()||!['municipio','5','10','20','50','100','200','400','500'].includes(b.radius)||!Number.isInteger(b.goal)||b.goal<1||b.goal>50)return fail(400);
  if(!await rpc(args))return fail(429);
  if(mode!=='preview')return res.status(200).json({ok:true});
  const max=Number(process.env.RAYUS_LP_PREVIEW_LIMIT);
  if(!Number.isInteger(max)||max<1||max>10)return fail(503);
  let status=200,body;
  await search({method:'GET',headers:{},rayusWorker:true,query:{city:b.city,niche:b.niche,radius:b.radius,limit:'50',noSite:''}},
   {setHeader(){},status(n){status=n;return this},json(v){body=v}});
  if(status!==200||!Array.isArray(body?.results))return fail(status===400?400:503);
  let hits=0;
  const rows=[];
  for(const x of body.results){
   const whatsapp=Array.isArray(x.whatsappNumbers)&&x.whatsappNumbers.length>0;
   rows.push({city:safe(x.city)?x.city:b.city,whatsapp});
   if(whatsapp)hits++;
   if(rows.length>=max||hits>=b.goal)break;
  }
  return res.status(200).json({rows,partial:!!body.partialSources?.length});
 }catch{return fail(503)}
}
module.exports={landing,clean};

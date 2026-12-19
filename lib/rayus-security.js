'use strict';
const {createHmac}=require('node:crypto');
const {isIP}=require('node:net');
const plans={
 login:[['ip',35,600],['email',20,600]],
 signup:[['ip',15,600],['email',8,600]],
 recover:[['ip',15,600],['email',5,3600]],
 confirm:[['ip',40,600]],
 account:[['ip',35,600]],
 prospect:[['user',120,60],['user',1800,86400],['global',600,60],['global',30000,86400]],
 diagnose:[['user',20,60],['user',200,86400]],
 tenders:[['user',60,60],['user',600,86400]],
 guide:[['user',8,60],['user',80,86400],['global',800,86400]],
 flow_public:[['ip',180,60]],
 flow_write:[['ip',150,60]],
 flow_edit:[['user',90,60]],
 crm_bulk:[['user',120,60],['user',3000,86400],['global',600,60]],
 crm_team:[['user',40,60],['user',300,86400]],
 admin_console:[['user',50,60],['user',600,86400]],
 support_write:[['user',12,60],['user',60,86400]],
 billing_create:[['ip',30,600]],
 billing_voucher:[['ip',60,60]],
 billing_health:[['ip',20,60]]
};
function sourceIP(req){const raw=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'').split(',')[0].trim();return isIP(raw)?raw:'unknown'}
function headers(res){res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','private, no-store');}
function identity(req,scope,options){if(scope==='user')return options.user||null;if(scope==='email')return typeof options.email==='string'&&options.email.length<=254?options.email.trim().toLowerCase():null;if(scope==='ip')return sourceIP(req);return 'all'}
async function protect(req,res,route,options={}){
 const limits=plans[route];if(!limits)throw Error('Unknown security scope');
 headers(res);
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY,base=process.env.RAYUS_AUTH_URL;
 if(!key||!base){res.status(503).json({error:'Proteção temporariamente indisponível. Tente novamente.'});return false}
 try{
  for(const [scope,limit,seconds] of limits){
   const id=identity(req,scope,options);if(id===null)continue;
   const digest=createHmac('sha256',key).update(scope+':'+id).digest('hex');
   // Preserve capacity for fresh searches without increasing the account or global cap.
   const dailyUser=route==='prospect'&&scope==='user'&&seconds===86400;
   const step=req.rayusWorker===true?Number(options.step)||0:0;
   const ceiling=dailyUser&&step>0?limit-(step>=5?300:50):limit;
   const r=await fetch(base+'/rest/v1/rpc/rayus_consume_security_limit',{method:'POST',headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json'},body:JSON.stringify({p_bucket:route+':'+scope+':'+seconds+':'+digest,p_limit:ceiling,p_seconds:seconds}),signal:AbortSignal.timeout(4500),cache:'no-store'});
   if(!r.ok)throw Error('Quota unavailable');
   const allowed=await r.json();if(allowed!==true){res.setHeader('Retry-After',String(seconds));res.status(429).json({error:ceiling<limit?'Busca parcial. A paginação automática parou para reservar capacidade para novas buscas. Os resultados obtidos foram mantidos.':seconds===86400?'Limite diário de consultas atingido. O acesso será renovado automaticamente em até 24 horas.':'Limite temporário de segurança atingido. Tente novamente mais tarde.',retryAfter:seconds});return false}
  }
  return true;
 }catch{res.status(503).json({error:'Proteção temporariamente indisponível. Tente novamente.'});return false}
}
module.exports={protect,headers};

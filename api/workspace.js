'use strict';
const {cookie,cookieName,getUser,originOK}=require('../lib/rayus-auth');
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const u=await getUser(req);if(!u)return res.status(401).json({error:'Entre na sua conta.'});
 if(req.method!=='GET'&&(req.method!=='POST'||!originOK(req)||!String(req.headers['content-type']||'').includes('application/json')))return res.status(405).json({error:'Solicitação inválida.'});
 const base=process.env.RAYUS_AUTH_URL+'/rest/v1/rayus_workspaces',headers={apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+cookie(req,cookieName),'Content-Type':'application/json',Prefer:'return=representation'};
 const rest=async(method,query,body)=>{const r=await fetch(base+query,{method,headers,cache:'no-store',signal:AbortSignal.timeout(8000),...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,ok:r.ok,rows:await r.json().catch(()=>null)};};
 try{
 const filter='?user_id=eq.'+encodeURIComponent(u.id);
 if(req.method==='GET'){const r=await rest('GET',filter+'&select=data,revision,updated_at');if(!r.ok)throw Error();return res.json({workspace:r.rows[0]||null});}
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};const revision=b.revision;
 if(!Number.isSafeInteger(revision)||revision<0||!b.data||typeof b.data!=='object'||Array.isArray(b.data)||Buffer.byteLength(JSON.stringify(b.data))>3400000)return res.status(400).json({error:'Dados inválidos ou acima do limite de sincronização.'});
 const payload={data:b.data,revision:revision+1,updated_at:new Date().toISOString()};
 const r=revision===0?await rest('POST','',{user_id:u.id,...payload}):await rest('PATCH',filter+'&revision=eq.'+revision,payload);
 if(r.status===409||r.ok&&Array.isArray(r.rows)&&!r.rows.length)return res.status(409).json({error:'Outra sessão alterou seus dados. Preserve a cópia local e revise antes de sincronizar.'});
 if(!r.ok||!r.rows?.[0])throw Error();
 return res.json({revision:r.rows[0].revision,updated_at:r.rows[0].updated_at});
 }catch{return res.status(503).json({error:'Sincronização indisponível. Seus dados locais foram preservados.'});}
};

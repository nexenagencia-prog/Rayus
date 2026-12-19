'use strict';
const {getUser,originOK}=require('../lib/rayus-auth');
const {createHmac}=require('node:crypto');
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');
 const fail=n=>res.status(n).json({ok:false});
 try{
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY;
 const db=(path,body)=>fetch(process.env.RAYUS_AUTH_URL+'/rest/v1/'+path,{method:body?'POST':'GET',headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json'},body:body&&JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(7000)});
 if(req.method==='GET'){
 const user=await getUser(req,{strict:true});
 if(!user?.id||user.id!==process.env.RAYUS_OWNER_ID)return fail(403);
 const offset=Number(req.query.offset||0);
 if(!Number.isSafeInteger(offset)||offset<0)return fail(400);
 const r=await db('rayus_applications_v1?select=created_at,answers&order=created_at.desc,id.asc&limit=10&offset='+offset);
 return r.ok?res.json(await r.json()):fail(503);
 }
 if(req.method!=='POST'||!originOK(req)||!/^application\/json\b/i.test(req.headers['content-type']||''))return fail(403);
 const {id,answers:a,consent}=req.body||{};
 if(consent!==true||typeof id!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)||!Array.isArray(a)||a.length!==30||a.some((x,i)=>typeof x!=='string'||!x.trim()||x.length>(i<2?150:1000)))return fail(400);
 const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0];
 const quota=await db('rpc/rayus_consume_security_limit',{p_bucket:'apply:ip:3600:'+createHmac('sha256',key).update(ip).digest('hex'),p_limit:20,p_seconds:3600});
 if(!quota.ok)return fail(503);
 if(await quota.json()!==true)return fail(429);
 const r=await db('rayus_applications_v1',{id,answers:a});
 if(r.status===409){
 const check=await db('rayus_applications_v1?id=eq.'+id+'&select=answers');
 if(!check.ok||JSON.stringify((await check.json())[0]?.answers)!==JSON.stringify(a))return fail(409);
 }else if(!r.ok)return fail(503);
 return res.status(201).json({ok:true});
 }catch{return fail(503)}
};
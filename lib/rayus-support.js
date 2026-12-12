'use strict';
const {getUser,originOK}=require('./rayus-auth');
const {protect}=require('./rayus-security');
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v);
function validLink(v){if(!v)return null;try{const url=new URL(v);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null}catch{return null}}
async function db(table,method,query='',body){
 const key=process.env.RAYUS_DB_SERVICE_ROLE_KEY,base=process.env.RAYUS_AUTH_URL;if(!key||!base)throw Error();
 const r=await fetch(base+'/rest/v1/'+table+query,{method,headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8500),cache:'no-store'});
 if(!r.ok)throw Error();return r.json();
}
async function support(req,res){
 const admin=req.query?.admin==='1';
 try{
 if(req.method==='GET'&&!admin){
  const rows=await db('rayus_support_faq','GET','?active=eq.true&select=id,category,question,answer,link&order=created_at.asc&limit=200');
  res.setHeader('Cache-Control','public, max-age=30, s-maxage=60');return res.json({faq:rows});
 }
 if(req.method!=='GET'&&(req.method!=='POST'||!originOK(req)||!String(req.headers['content-type']||'').includes('application/json')))return res.status(405).json({error:'Solicitação inválida.'});
 const u=await getUser(req);if(!u)return res.status(401).json({error:'Entre na Rayus para enviar sua dúvida.'});
 const owner=!!process.env.RAYUS_OWNER_ID&&u.id===process.env.RAYUS_OWNER_ID;
 if(req.method==='GET'){
  if(!owner)return res.status(403).json({error:'Área restrita.'});
  const [faq,questions]=await Promise.all([db('rayus_support_faq','GET','?select=id,category,question,answer,link,active&order=created_at.desc&limit=200'),db('rayus_support_questions','GET','?resolved=eq.false&select=id,question,created_at&order=created_at.desc&limit=200')]);
  return res.json({faq,questions});
 }
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
 if(!await protect(req,res,'support_write',{user:u.id}))return;
 if(b.action==='question'){
  const q=clean(b.question,1500);if(q.length<3)return res.status(400).json({error:'Descreva sua dúvida.'});
  await db('rayus_support_questions','POST','',{user_id:u.id,question:q});return res.json({ok:true});
 }
 if(!owner)return res.status(403).json({error:'Área restrita.'});
 if(b.action==='save'){
  const category=clean(b.category,80),question=clean(b.question,220),answer=clean(b.answer,5000),raw=clean(b.link,500),link=validLink(raw);
  if(!category||!question||!answer||(raw&&!link)||(b.id&&!uuid(b.id)))return res.status(400).json({error:'Preencha os campos e use apenas links HTTPS.'});
  const row={category,question,answer,link,active:b.active!==false,updated_at:new Date().toISOString()};
  const rows=await db('rayus_support_faq',b.id?'PATCH':'POST',b.id?'?id=eq.'+b.id:'',row);
  if(!rows.length)return res.status(404).json({error:'Pergunta não encontrada.'});return res.json({ok:true});
 }
 if(b.action==='resolve'&&uuid(b.id)){await db('rayus_support_questions','PATCH','?id=eq.'+b.id,{resolved:true});return res.json({ok:true})}
 return res.status(400).json({error:'Operação inválida.'});
 }catch{return res.status(503).json({error:'Central temporariamente indisponível.'})}
}
module.exports={support,validLink};

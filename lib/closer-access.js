'use strict';
const {createHash,randomBytes}=require('node:crypto');
const {db,role}=require('./rayus-admin');
const table='rayus_closer_invites';
const hash=token=>createHash('sha256').update(token).digest('hex');
const valid=token=>typeof token==='string'&&/^[a-f0-9]{64}$/.test(token);
async function enabled(user){
 const rows=await db('rayus_closers','GET','?id=eq.'+user.id+'&enabled=eq.true&select=id&limit=1');
 return rows[0]?.id===user.id;
}
async function pending(){
 return db(table,'GET','?select=id,name,email,expires&consumed_at=is.null&expires=gt.now&order=expires.desc');
}
async function invite(user,name,email,res){
 const fail=error=>res.status(400).json({error});
 if(!name||!/^([^\s<>@,;]+)@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email)||email===user.email.toLowerCase())return fail('Informe o nome e o e-mail do closer.');
 const [account]=await db('rpc/rayus_closer_lookup','POST','',{mail:email});
 if(account){
  if(await role(account.id))return fail('Use uma conta sem permissões administrativas ou de suporte.');
  const [seller]=await db('rayus_closers','GET','?select=id&id=eq.'+account.id);
  if(seller)return fail('Closer já cadastrado. Consulte a equipe para gerenciar o acesso.');
 }
 const token=randomBytes(32).toString('hex'),expires='infinity';
 await db(table,'POST','?on_conflict=email',{email,name,digest:hash(token),expires,issuer:user.id,consumed_at:null},'resolution=merge-duplicates,return=representation');
 return res.json({link:'https://rayus.space/#convite='+(account?'login':'novo')+'-'+token,expires,email});
}
async function check(token,email){
 if(!valid(token))return false;
 const [row]=await db(table,'GET','?select=email&consumed_at=is.null&expires=gt.now&digest=eq.'+hash(token));
 return !!row&&row.email===email.toLowerCase();
}
async function accept(user,token){
 if(!valid(token)||!user.email_confirmed_at||await role(user.id))return false;
 return await db('rpc/rayus_accept_closer','POST','',{p_user:user.id,p_digest:hash(token)})===true;
}
async function used(token){
 if(!valid(token))return false;
 const [row]=await db(table,'GET','?select=id&consumed_at=not.is.null&digest=eq.'+hash(token));
 return !!row;
}
module.exports={used,enabled,pending,invite,check,accept};

'use strict';
const {cookie,cookieName,refreshName,request,getUser,setSession,clearSession,originOK}=require('../lib/rayus-auth');
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(s);
const info=u=>({id:u.id,email:u.email,name:String(u.user_metadata?.full_name||u.user_metadata?.name||'').slice(0,100)});
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const action=String(req.query.action||'session'),signup=process.env.RAYUS_BRANDED_SIGNUP==='1';
 try{
  if(req.method==='GET'&&action==='session'){const u=await getUser(req);return res.status(200).json({user:u?info(u):null,signup});}
  if(req.method!=='POST'||!originOK(req)||!String(req.headers['content-type']||'').includes('application/json'))return res.status(405).json({error:'Solicitação inválida.'});
  const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
  if(action==='login'){
   if(!validEmail(b.email)||typeof b.password!=='string'||!b.password||b.password.length>128)return res.status(400).json({error:'Informe e-mail e senha válidos.'});
   const r=await request('token?grant_type=password','POST',{email:b.email.trim().toLowerCase(),password:b.password});
   if(!r.ok||!r.data.user?.email_confirmed_at)return res.status(r.status===429?429:401).json({error:r.status===429?'Muitas tentativas. Aguarde alguns instantes.':'E-mail ou senha inválidos, ou conta não confirmada.'});
   setSession(res,r.data);return res.status(200).json({user:info(r.data.user)});
  }
  if(action==='refresh'){const refresh=cookie(req,refreshName);if(!refresh)return res.status(401).json({error:'Entre novamente.'});const r=await request('token?grant_type=refresh_token','POST',{refresh_token:refresh});if(!r.ok||!r.data.user?.email_confirmed_at){clearSession(res);return res.status(401).json({error:'Sessão encerrada. Entre novamente.'});}setSession(res,r.data);return res.status(200).json({user:info(r.data.user)});}
  if(action==='logout'){const token=cookie(req,cookieName);if(token)await request('logout?scope=local','POST',{},token).catch(()=>{});clearSession(res);return res.status(200).json({ok:true});}
  if(action==='signup'||action==='recover'||action==='confirm'){
   if(!signup&&(action==='signup'||(action==='confirm'&&b.type!=='recovery')))return res.status(503).json({error:'Novos cadastros serão liberados em breve.'});
   if(action==='confirm'){
    if(typeof b.token_hash!=='string'||!/^[a-zA-Z0-9_-]{16,256}$/.test(b.token_hash)||!['email','recovery'].includes(b.type))return res.status(400).json({error:'Link inválido.'});
    const r=await request('verify','POST',{token_hash:b.token_hash,type:b.type});if(!r.ok||!r.data.user?.email_confirmed_at)return res.status(400).json({error:'Link inválido ou expirado.'});setSession(res,r.data);return res.status(200).json({user:info(r.data.user),recovery:b.type==='recovery'});
   }
   if(!validEmail(b.email))return res.status(400).json({error:'Informe um e-mail válido.'});
   if(action==='signup'&&(typeof b.password!=='string'||b.password.length<10||b.password.length>128))return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});
   const url='https://rayus-mu.vercel.app/';
   const path=(action==='signup'?'signup':'recover')+'?redirect_to='+encodeURIComponent(url);
   const r=await request(path,'POST',{email:b.email.trim().toLowerCase(),...(action==='signup'?{password:b.password}:{})});
   if(!r.ok)return res.status(r.status===429?429:400).json({error:'Não foi possível concluir. Confira os dados e tente novamente mais tarde.'});
   return res.status(200).json({ok:true,message:'Se o e-mail estiver apto, você receberá um link da RAYUS.'});
  }
  if(action==='recovery-password'){
   if(typeof b.access_token!=='string'||b.access_token.length>8192||!/^[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+\.[-_a-zA-Z0-9]+$/.test(b.access_token))return res.status(401).json({error:'Link inválido ou expirado. Solicite outro link.'});
   if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});
   const u=await request('user','GET',null,b.access_token);if(!u.ok||!u.data.id||!u.data.email_confirmed_at)return res.status(401).json({error:'Link inválido ou expirado. Solicite outro link.'});
   const r=await request('user','PUT',{password:b.password},b.access_token);if(!r.ok)return res.status(400).json({error:'Não foi possível atualizar a senha. Escolha uma senha diferente ou solicite outro link.'});
   clearSession(res);return res.status(200).json({ok:true,email:u.data.email});
  }
  if(action==='profile'||action==='profile-save'||action==='email'||action==='account-password'){
   const u=await getUser(req);if(!u)return res.status(401).json({error:'Entre novamente.'});
   const token=cookie(req,cookieName);
   if(action==='email'||action==='account-password'){
    if(typeof b.current_password!=='string'||!b.current_password||b.current_password.length>128)return res.status(400).json({error:'Informe sua senha atual.'});
    const check=await request('token?grant_type=password','POST',{email:u.email,password:b.current_password});
    if(!check.ok||check.data.user?.id!==u.id)return res.status(401).json({error:'Senha atual incorreta ou solicitação limitada.'});
    if(action==='email'&&!validEmail(b.email))return res.status(400).json({error:'Informe um e-mail válido.'});
    if(action==='account-password'&&(typeof b.password!=='string'||b.password.length<10||b.password.length>128))return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});
    const change=await request('user','PUT',action==='email'?{email:b.email.trim().toLowerCase()}:{password:b.password},token);
    if(!change.ok)return res.status(400).json({error:'Não foi possível atualizar. Verifique os dados e tente novamente.'});
    return res.status(200).json({ok:true,message:action==='email'?'Confira as mensagens de confirmação nos seus endereços de e-mail.':'Senha atualizada.'});
   }
   const base=process.env.RAYUS_AUTH_URL+'/rest/v1/rayus_account_profiles';
   const headers={apikey:process.env.RAYUS_AUTH_PUBLIC_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'};
   if(action==='profile-save'){
    if(typeof b.name!=='string'||!b.name.trim()||b.name.trim().length>100||typeof b.avatar!=='string'||b.avatar.length>90000||(b.avatar&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(b.avatar)))return res.status(400).json({error:'Nome ou foto inválidos.'});
    const r=await fetch(base+'?on_conflict=user_id',{method:'POST',headers:{...headers,Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({user_id:u.id,display_name:b.name.trim(),avatar:b.avatar}),signal:AbortSignal.timeout(10000)});
    if(!r.ok)return res.status(400).json({error:'Não foi possível salvar o perfil.'});
    return res.status(200).json({ok:true});
   }
   const r=await fetch(base+'?select=display_name,avatar&user_id=eq.'+encodeURIComponent(u.id),{headers,cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(!r.ok)return res.status(503).json({error:'Perfil indisponível.'});
   const rows=await r.json();return res.status(200).json({name:rows[0]?.display_name||info(u).name,avatar:rows[0]?.avatar||'',email:u.email});
  }
  if(action==='password'){const u=await getUser(req);if(!u)return res.status(401).json({error:'Entre novamente.'});if(typeof b.password!=='string'||b.password.length<10||b.password.length>128)return res.status(400).json({error:'Escolha uma senha de 10 a 128 caracteres.'});const r=await request('user','PUT',{password:b.password},cookie(req,cookieName));return res.status(r.ok?200:400).json(r.ok?{ok:true}:{error:'Não foi possível atualizar a senha.'});}
  return res.status(404).json({error:'Operação não encontrada.'});
 }catch{return res.status(503).json({error:'A conexão da RAYUS está temporariamente indisponível. Tente novamente.'});}
};